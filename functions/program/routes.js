"use strict";

const { randomBytes } = require("crypto");
const express = require("express");
const { FieldValue } = require("firebase-admin/firestore");
const logic = require("./logic");

const { ProgramError, MAX_FILE_BYTES, normalizeTribe, signupBlockers } = logic;

function view(id, data) {
  const { createdAt: _c, updatedAt: _u, ...rest } = data;
  return { id, ...rest };
}
const all = (snap) => snap.docs.map((d) => view(d.id, d.data()));

/**
 * @param getLearner  uid -> { roleId, displayName, collegeId, mobile }
 * @param getCampusLink  () -> the campus WhatsApp invite, sent only to admitted students
 * @param getInviters  uids -> Map of uid to who invited them, for admins
 * @param getCareers  roleId -> [{ id, title }]
 * @param getBucket   () -> Cloud Storage bucket for goal files
 */
function createProgramRouter({
  db,
  requireAdmin,
  requireStudent,
  getLearner,
  getCareers,
  getBucket,
  getCampusLink,
  getInviters = async () => new Map(),
  today = logic.todayIST,
}) {
  const router = express.Router();
  const programs = db.collection("programs");
  const tribes = db.collection("tribes");
  const enrollments = db.collection("enrollments");
  const enrollmentRef = (tribeId, uid) => enrollments.doc(`${tribeId}_${uid}`);
  const touched = (data) => ({ ...data, updatedAt: FieldValue.serverTimestamp() });
  const newCertificateId = () => randomBytes(8).toString("hex");

  const handle = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof ProgramError) return res.status(err.status).json({ ok: false, error: err.message });
      console.error("program request failed", err?.message);
      return res.status(500).json({ ok: false, error: "Something went wrong. Nothing was saved." });
    }
  };

  // ——— Admin: programs and tribes ———

  /** Writes a tribe after checking it may be open to students. `existing` is the stored tribe, if any. */
  async function writeTribe(tx, ref, input, existing, alreadyApproved = 0) {
    const tribe = normalizeTribe(input, existing, alreadyApproved);
    if (tribe.signupOpen) {
      const blockers = signupBlockers(tribe);
      if (blockers.length) {
        throw new ProgramError(400, `This tribe can’t open to students yet, so nothing was saved. ${blockers.join(" ")}`);
      }
    }
    tx.set(ref, touched({ ...tribe, createdAt: existing?.createdAt || FieldValue.serverTimestamp() }));
    return view(ref.id, tribe);
  }

  const newestFirst = (a, b) => b.startDate.localeCompare(a.startDate);

  /**
   * Programs with their tribes. `loose` holds tribes made before programs existed.
   * `waiting` (per program) and `toReview` (per tribe) are what the admin still has to act on.
   */
  router.get("/admin/programs", requireAdmin, handle(async (_req, res) => {
    // ponytail: reads every enrollment; keep counters on the documents once that gets slow.
    const [programSnap, tribeSnap, enrollmentSnap] = await Promise.all([programs.get(), tribes.get(), enrollments.get()]);
    const rows = all(enrollmentSnap);
    const unreviewed = (e) =>
      e.status === "approved" ? Object.values(e.goals || {}).filter((g) => g.status === "pending").length : 0;
    const every = all(tribeSnap)
      .sort(newestFirst)
      .map((t) => ({ ...t, toReview: rows.filter((e) => e.tribeId === t.id).reduce((n, e) => n + unreviewed(e), 0) }));
    res.json({
      ok: true,
      programs: all(programSnap)
        .sort(newestFirst)
        .map((p) => {
          const inside = every.filter((t) => t.programId === p.id);
          const waiting = rows.filter(
            (e) => e.status === "applied" && (e.programId === p.id || inside.some((t) => t.id === e.tribeId))
          ).length;
          return { ...p, tribes: inside, waiting };
        }),
      loose: every.filter((t) => !t.programId),
    });
  }));

  router.post("/admin/programs", requireAdmin, handle(async (req, res) => {
    const program = logic.normalizeProgram(req.body || {});
    const id = await db.runTransaction(async (tx) => {
      const ref = programs.doc();
      tx.set(ref, touched({ ...program, createdAt: FieldValue.serverTimestamp() }));
      return ref.id;
    });
    res.json({ ok: true, program: { id, ...program, tribes: [] } });
  }));

  /** Public: the newest program's wording for the site. Empty when no program has any. */
  router.get("/mentorship", handle(async (_req, res) => {
    const [latest] = all(await programs.get()).sort(newestFirst);
    res.set("Cache-Control", "public, max-age=60, s-maxage=300");
    res.json({ ok: true, ...logic.normalizeWording(latest) });
  }));

  /** A new title or new dates apply to every tribe in the program. */
  router.put("/admin/programs/:id", requireAdmin, handle(async (req, res) => {
    const id = String(req.params.id);
    const program = logic.normalizeProgram(req.body || {});
    await db.runTransaction(async (tx) => {
      const ref = programs.doc(id);
      if (!(await tx.get(ref)).exists) throw new ProgramError(404, "Program not found.");
      const inside = all(await tx.get(tribes.where("programId", "==", id)));
      tx.update(ref, touched(program));
      for (const tribe of inside) {
        tx.update(tribes.doc(tribe.id), touched(logic.programFields(id, program, tribe)));
      }
    });
    res.json({ ok: true, program: { id, ...program } });
  }));

  /** Adds a tribe for one role, or moves a tribe made before programs existed (`adopt`) into this one. */
  router.post("/admin/programs/:id/tribes", requireAdmin, handle(async (req, res) => {
    const programId = String(req.params.id);
    const adopt = String(req.body?.adopt || "");
    const tribe = await db.runTransaction(async (tx) => {
      const programSnap = await tx.get(programs.doc(programId));
      if (!programSnap.exists) throw new ProgramError(404, "Program not found.");
      const program = programSnap.data();
      const inside = all(await tx.get(tribes.where("programId", "==", programId)));
      let moving = null;
      if (adopt) {
        const snap = await tx.get(tribes.doc(adopt));
        if (!snap.exists || snap.data().programId) throw new ProgramError(404, "That tribe can’t be moved.");
        moving = snap.data();
      }
      const roleId = moving ? moving.roleId : String(req.body?.roleId || "");
      if (!logic.ROLE_IDS.includes(roleId)) throw new ProgramError(400, "Choose a role.");
      if (inside.some((t) => t.roleId === roleId)) {
        throw new ProgramError(400, "This program already has a tribe for that role.");
      }
      // Students who applied before the tribe existed are waiting under this id.
      const key = logic.tribeKey(programId, roleId);
      const waiting = all(await tx.get(enrollments.where("tribeId", "==", key)));
      const ref = tribes.doc(moving ? adopt : key);
      if (moving) {
        if (waiting.length) {
          throw new ProgramError(400, "Students have already applied for this role here. Add a new tribe instead of moving one in.");
        }
        const patch = logic.programFields(programId, program, moving);
        tx.update(ref, touched(patch));
        return view(ref.id, { ...moving, ...patch });
      }
      const approved = waiting.filter((e) => e.status === "approved").length;
      return writeTribe(tx, ref, { ...req.body, ...logic.programFields(programId, program) }, null, approved);
    });
    res.json({ ok: true, tribe });
  }));

  router.put("/admin/tribes/:id", requireAdmin, handle(async (req, res) => {
    const tribe = await db.runTransaction(async (tx) => {
      const ref = tribes.doc(String(req.params.id));
      const snap = await tx.get(ref);
      if (!snap.exists) throw new ProgramError(404, "Tribe not found.");
      const existing = snap.data();
      // Dates and the program come from the stored tribe; only the program screen changes them.
      const { programId, programTitle, startDate, endDate } = existing;
      return writeTribe(tx, ref, { ...req.body, programId, programTitle, startDate, endDate }, existing);
    });
    res.json({ ok: true, tribe });
  }));

  // ——— Admin: applications ———

  /** Everyone who applied to a program, whether or not their role has a tribe yet. */
  router.get("/admin/programs/:id/applications", requireAdmin, handle(async (req, res) => {
    const id = String(req.params.id);
    if (!(await programs.doc(id).get()).exists) throw new ProgramError(404, "Program not found.");
    // ponytail: reads every enrollment; query by programId once that gets slow.
    const [tribeSnap, enrollmentSnap] = await Promise.all([tribes.get(), enrollments.get()]);
    const inside = new Map(all(tribeSnap).filter((t) => t.programId === id).map((t) => [t.id, t]));
    const applications = all(enrollmentSnap)
      .filter((e) => e.programId === id || inside.has(e.tribeId))
      .sort((a, b) => String(a.appliedOn).localeCompare(String(b.appliedOn)))
      .map(({ uid, tribeId, roleId, name, email, collegeId, pathTitle, why, answers, status, appliedOn }) => ({
        uid, tribeId, roleId: inside.get(tribeId)?.roleId || roleId, name, email, collegeId, pathTitle, why, answers: answers || {}, status, appliedOn,
      }));
    const inviters = await getInviters(applications.map((a) => a.uid));
    res.json({ ok: true, applications: applications.map((a) => ({ ...a, invitedBy: inviters.get(a.uid) || "" })) });
  }));

  /** Whether the student holds an active application or place outside this tribe. */
  async function busyElsewhere(tx, uid, tribeId) {
    const mine = all(await tx.get(enrollments.where("uid", "==", uid))).filter((e) => e.tribeId !== tribeId);
    const every = all(await tx.get(tribes));
    const list = all(await tx.get(programs));
    const day = today();
    return logic.memberships(mine, every, list).some((m) => logic.isActive(m.enrollment, m.period, day));
  }

  /** Storage paths stay on the server. */
  const publicGoals = (goals = {}) =>
    Object.fromEntries(Object.entries(goals).map(([n, { filePath: _p, ...goal }]) => [n, goal]));

  /** One list drives the Applications, Review and Shortlist screens. */
  async function roster(tribeId) {
    const [tribeSnap, mine] = await Promise.all([
      tribes.doc(tribeId).get(),
      enrollments.where("tribeId", "==", tribeId).get(),
    ]);
    if (!tribeSnap.exists) throw new ProgramError(404, "Tribe not found.");
    const tribe = tribeSnap.data();
    const rows = all(mine).sort((a, b) => String(a.appliedOn).localeCompare(String(b.appliedOn)));
    const day = today();
    // Admins message approved students, so only they need a phone number.
    const [mobiles, inviters] = await Promise.all([
      Promise.all(
        rows.filter((r) => r.status === "approved").map(async (r) => [r.uid, (await getLearner(r.uid)).mobile || ""])
      ).then((pairs) => new Map(pairs)),
      getInviters(rows.map((r) => r.uid)),
    ]);
    return {
      ok: true,
      today: day,
      tribe: view(tribeId, tribe),
      blockers: logic.shortlistBlockers(tribe, rows, day),
      applications: rows.map((row) => ({
        ...row,
        mentorEmail: logic.mentorOf(tribe, row),
        mobile: mobiles.get(row.uid) || "",
        invitedBy: inviters.get(row.uid) || "",
        qualifies: logic.qualifies(row),
        completed: logic.isComplete(row),
        goals: publicGoals(row.goals),
      })),
    };
  }

  router.get("/admin/tribes/:id/applications", requireAdmin, handle(async (req, res) => {
    res.json(await roster(String(req.params.id)));
  }));

  router.post("/admin/tribes/:id/applications/:uid", requireAdmin, handle(async (req, res) => {
    const decision = req.body?.decision;
    if (decision !== "approved" && decision !== "declined") throw new ProgramError(400, "Choose approve or decline.");
    const tribeId = String(req.params.id);
    const uid = String(req.params.uid);
    const result = await db.runTransaction(async (tx) => {
      const tribeRef = tribes.doc(tribeId);
      const ref = enrollmentRef(tribeId, uid);
      const tribeSnap = await tx.get(tribeRef);
      const snap = await tx.get(ref);
      if (!snap.exists) throw new ProgramError(404, "Application not found.");
      // The tribe may not exist yet: students can be approved first, and it counts them when added.
      const tribe = tribeSnap.exists ? tribeSnap.data() : null;
      const enrollment = snap.data();
      let approvedCount = tribe?.approvedCount || 0;
      if (enrollment.status === decision) return { status: decision, approvedCount };

      if (decision === "approved") {
        if (tribe?.shortlistedAt) throw new ProgramError(400, "The shortlist is confirmed. This tribe takes no new students.");
        if (tribe && approvedCount >= tribe.seats) throw new ProgramError(400, "All seats are filled.");
        if (await busyElsewhere(tx, uid, tribeId)) {
          throw new ProgramError(400, "This student is already active in another tribe.");
        }
        approvedCount += 1;
      } else if (enrollment.status === "approved") {
        approvedCount -= 1;
      }
      const reset = decision === "declined" ? { track: null, mentorEmail: null } : {};
      tx.set(ref, touched({ ...enrollment, ...reset, status: decision, decidedOn: today() }));
      if (tribe) tx.set(tribeRef, touched({ ...tribe, approvedCount }));
      return { status: decision, approvedCount };
    });
    res.json({ ok: true, ...result });
  }));

  // ——— Admin: review and shortlist ———

  const goalRoute = "/admin/tribes/:id/applications/:uid/goals/:week";

  function saveReview(tribeId, uid, week, input, reviewer, check = () => {}) {
    return db.runTransaction(async (tx) => {
      const ref = enrollmentRef(tribeId, uid);
      const tribeSnap = await tx.get(tribes.doc(tribeId));
      const snap = await tx.get(ref);
      if (!tribeSnap.exists || !snap.exists) throw new ProgramError(404, "Student not found.");
      const enrollment = snap.data();
      check(tribeSnap.data(), enrollment);
      const goal = logic.review(enrollment, week, input, reviewer, today());
      tx.set(ref, touched({ ...enrollment, goals: { ...enrollment.goals, [week]: goal } }));
    });
  }

  async function sendFile(res, goal) {
    if (!goal?.filePath) throw new ProgramError(404, "No file was sent for this goal.");
    let bytes;
    try {
      [bytes] = await getBucket().file(goal.filePath).download();
    } catch (err) {
      console.error("goal file download failed", err?.message);
      throw new ProgramError(502, "The file couldn’t be fetched. Try again.");
    }
    // Always a download, never rendered on our own origin.
    res.set({
      "Content-Type": logic.fileType(bytes).type,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(goal.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    });
    res.send(bytes);
  }

  router.post(goalRoute, requireAdmin, handle(async (req, res) => {
    const tribeId = String(req.params.id);
    await saveReview(tribeId, String(req.params.uid), Number(req.params.week), req.body, req.admin?.email || "");
    res.json(await roster(tribeId));
  }));

  router.get(`${goalRoute}/file`, requireAdmin, handle(async (req, res) => {
    const snap = await enrollmentRef(String(req.params.id), String(req.params.uid)).get();
    await sendFile(res, snap.exists ? snap.data().goals?.[Number(req.params.week)] : null);
  }));

  /** Reads everything a shortlist change depends on, inside a transaction. */
  async function tribeRoster(tx, tribeId) {
    const ref = tribes.doc(tribeId);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ProgramError(404, "Tribe not found.");
    const rows = all(await tx.get(enrollments.where("tribeId", "==", tribeId)));
    return { ref, tribe: snap.data(), rows };
  }
  /** Changes only the given fields: rows here have their timestamps stripped. */
  const patchRow = (tx, row, patch) => tx.update(enrollmentRef(row.tribeId, row.uid), touched(patch));

  /** Confirm: qualifiers get the mentor weeks, others continue self-paced, signup closes. */
  router.post("/admin/tribes/:id/shortlist", requireAdmin, handle(async (req, res) => {
    const tribeId = String(req.params.id);
    await db.runTransaction(async (tx) => {
      const { ref, tribe, rows } = await tribeRoster(tx, tribeId);
      const day = today();
      const blockers = logic.shortlistBlockers(tribe, rows, day);
      if (blockers.length) throw new ProgramError(400, blockers.join(" "));
      for (const row of rows) {
        if (row.status === "approved") patchRow(tx, row, { track: logic.qualifies(row) ? "mentored" : "selfpaced" });
        else if (row.status === "applied") patchRow(tx, row, { status: "declined", decidedOn: day });
      }
      tx.set(ref, touched({ ...tribe, signupOpen: false, shortlistedAt: day }));
    });
    res.json(await roster(tribeId));
  }));

  /** Add one student after the shortlist, for late work. */
  router.post("/admin/tribes/:id/shortlist/:uid", requireAdmin, handle(async (req, res) => {
    const tribeId = String(req.params.id);
    const uid = String(req.params.uid);
    await db.runTransaction(async (tx) => {
      const { tribe, rows } = await tribeRoster(tx, tribeId);
      if (!tribe.shortlistedAt) throw new ProgramError(400, "Confirm the shortlist first.");
      const row = rows.find((r) => r.uid === uid && r.status === "approved");
      if (!row) throw new ProgramError(404, "Student not found.");
      if (row.track === "mentored") return;
      if (await busyElsewhere(tx, uid, tribeId)) throw new ProgramError(400, "This student is already active in another tribe.");
      patchRow(tx, row, { track: "mentored" });
    });
    res.json(await roster(tribeId));
  }));

  // ——— Admin: mentor assignment ———

  /** Give every unassigned mentored student a mentor. */
  router.post("/admin/tribes/:id/assign", requireAdmin, handle(async (req, res) => {
    const tribeId = String(req.params.id);
    await db.runTransaction(async (tx) => {
      const { tribe, rows } = await tribeRoster(tx, tribeId);
      if (!tribe.shortlistedAt) throw new ProgramError(400, "Confirm the shortlist first.");
      for (const { uid, mentorEmail } of logic.autoAssign(tribe, rows)) {
        patchRow(tx, rows.find((r) => r.uid === uid), { mentorEmail });
      }
    });
    res.json(await roster(tribeId));
  }));

  /** Set or clear one student's mentor. */
  router.post("/admin/tribes/:id/applications/:uid/mentor", requireAdmin, handle(async (req, res) => {
    const tribeId = String(req.params.id);
    const mentorEmail = String(req.body?.mentorEmail || "").trim().toLowerCase() || null;
    await db.runTransaction(async (tx) => {
      const { tribe, rows } = await tribeRoster(tx, tribeId);
      if (!tribe.shortlistedAt) throw new ProgramError(400, "Confirm the shortlist first.");
      const row = rows.find((r) => r.uid === String(req.params.uid) && logic.isMentored(r));
      if (!row) throw new ProgramError(404, "This student is not in the mentor weeks.");
      if (mentorEmail && !tribe.mentorEmails.includes(mentorEmail)) {
        throw new ProgramError(400, "That mentor is not part of this tribe. Save them in Setup first.");
      }
      patchRow(tx, row, { mentorEmail });
    });
    res.json(await roster(tribeId));
  }));

  // ——— Completion and recognition ———

  router.post("/admin/tribes/:id/applications/:uid/recognition", requireAdmin, handle(async (req, res) => {
    const tribeId = String(req.params.id);
    await db.runTransaction(async (tx) => {
      const { rows } = await tribeRoster(tx, tribeId);
      const row = rows.find((r) => r.uid === String(req.params.uid));
      if (!row) throw new ProgramError(404, "Student not found.");
      patchRow(tx, row, logic.recognise(row, req.body, today(), newCertificateId));
    });
    res.json(await roster(tribeId));
  }));

  /** Public: anyone holding the link can check a certificate. Nothing else about the student is returned. */
  router.get("/certificates/:id", handle(async (req, res) => {
    const id = String(req.params.id);
    const found = /^[a-f0-9]{16}$/.test(id) ? all(await enrollments.where("certificate.id", "==", id).get())[0] : null;
    if (!found) throw new ProgramError(404, "No certificate has this ID.");
    if (!logic.certificateValid(found)) return res.json({ ok: true, certificate: { id, valid: false } });
    const tribe = (await tribes.doc(found.tribeId).get()).data();
    return res.json({
      ok: true,
      certificate: {
        id,
        valid: true,
        name: found.certificate.name,
        programTitle: tribe.programTitle || "",
        roleId: tribe.roleId,
        pathTitle: found.pathTitle || "",
        startDate: tribe.startDate,
        issuedOn: found.certificate.issuedOn,
      },
    });
  }));

  // ——— Mentor ———

  /** Mentors are whoever an admin listed on a tribe, proven by a verified sign-in email. */
  function requireMentor(req, res, next) {
    if (req.student.email && req.student.emailVerified === true) return next();
    return res.status(403).json({ ok: false, error: "Sign in with Google to open the mentor page." });
  }
  const mentor = [requireStudent, requireMentor];

  async function mentorHome(email) {
    const mine = all(await tribes.where("mentorEmails", "array-contains", email).get())
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
    const list = await Promise.all(mine.map(async (tribe) => {
      const rows = all(await enrollments.where("tribeId", "==", tribe.id).get());
      return {
        id: tribe.id,
        title: tribe.programTitle || "",
        roleId: tribe.roleId,
        startDate: tribe.startDate,
        weeks: tribe.weeks.map(({ goal, passCriteria }) => ({ goal, passCriteria })),
        // Only this mentor's students, and no phone numbers.
        students: rows
          .filter((r) => logic.mentorOf(tribe, r) === email)
          .map((r) => ({ uid: r.uid, name: r.name, email: r.email, pathTitle: r.pathTitle, goals: publicGoals(r.goals) })),
      };
    }));
    return { ok: true, tribes: list };
  }

  /** Refuses anyone but the assigned mentor, without saying whether the student exists. */
  function ownStudent(email) {
    return (tribe, enrollment) => {
      if (logic.mentorOf(tribe, enrollment) !== email) throw new ProgramError(404, "Student not found.");
    };
  }

  router.get("/me/mentor", mentor, handle(async (req, res) => {
    res.json(await mentorHome(req.student.email));
  }));

  const mentorGoal = "/me/mentor/:tribeId/:uid/goals/:week";

  router.post(mentorGoal, mentor, handle(async (req, res) => {
    const { email } = req.student;
    const week = Number(req.params.week);
    const check = ownStudent(email);
    await saveReview(String(req.params.tribeId), String(req.params.uid), week, req.body, email, (tribe, enrollment) => {
      check(tribe, enrollment);
      // Weeks 1 and 2 decide the shortlist, so they stay with the admin.
      if (week < 3) throw new ProgramError(403, "Mentors review weeks 3 and 4.");
    });
    res.json(await mentorHome(email));
  }));

  router.get(`${mentorGoal}/file`, mentor, handle(async (req, res) => {
    const tribeId = String(req.params.tribeId);
    const [tribeSnap, snap] = await Promise.all([
      tribes.doc(tribeId).get(),
      enrollmentRef(tribeId, String(req.params.uid)).get(),
    ]);
    if (!tribeSnap.exists || !snap.exists) throw new ProgramError(404, "Student not found.");
    ownStudent(req.student.email)(tribeSnap.data(), snap.data());
    await sendFile(res, snap.data().goals?.[Number(req.params.week)]);
  }));

  // ——— Student ———

  /** Everything the student screens are built from. */
  async function studentData(uid) {
    const [programSnap, tribeSnap, mineSnap, learner] = await Promise.all([
      programs.get(),
      tribes.get(),
      enrollments.where("uid", "==", uid).get(),
      getLearner(uid),
    ]);
    const list = all(programSnap);
    const tribeList = all(tribeSnap);
    const mine = all(mineSnap);
    const day = today();
    // Certificates and campus admission stay with the student after they join another tribe.
    const certificates = mine.filter(logic.certificateValid).map((e) => ({
      id: e.certificate.id,
      roleId: tribeList.find((t) => t.id === e.tribeId)?.roleId || e.roleId || "",
    }));
    const admitted = mine.some((e) => e.status === "approved" && e.admittedAt);
    const link = admitted ? await getCampusLink() : "";
    return {
      roleId: learner.roleId,
      programs: list,
      tribes: tribeList,
      every: logic.memberships(mine, tribeList, list),
      shared: {
        ok: true,
        today: day,
        certificates,
        campus: admitted ? { link: /^https:\/\//.test(link) ? link : "" } : null,
      },
    };
  }

  /** One program as this student may see it. */
  async function studentView(uid, programId) {
    const data = await studentData(uid);
    const found = logic.studentState({ ...data, programId, today: data.shared.today });
    const { state, program, tribe, enrollment, roleId, elsewhere } = found;
    if (!program && !tribe) throw new ProgramError(404, "Program not found.");
    const enrolled = state === "enrolled";
    return {
      ...data.shared,
      state,
      roleId,
      elsewhere,
      // Before the student is in, only the program is shown; the tribe's content stays on the server.
      intake: !enrolled && program ? logic.programSummary(program) : null,
      tribe: enrolled ? logic.tribeSummary(tribe) : null,
      application: enrollment && { appliedOn: enrollment.appliedOn, pathTitle: enrollment.pathTitle },
      program: enrolled ? logic.programView(tribe, enrollment, data.shared.today) : null,
    };
  }

  /** The student's program list, and the program that holds them to a role right now. */
  router.get("/me/programs", requireStudent, handle(async (req, res) => {
    const data = await studentData(req.student.uid);
    const day = data.shared.today;
    res.json({
      ...data.shared,
      programs: logic.programList({ ...data, today: day }),
      lock: logic.activeHold(data.every, day),
    });
  }));

  router.get("/me/program", requireStudent, handle(async (req, res) => {
    res.json(await studentView(req.student.uid, String(req.query.id || "")));
  }));

  /** Choose or change the starting role. Fixed while an application or place is active. */
  router.post("/me/role", requireStudent, handle(async (req, res) => {
    const { uid } = req.student;
    const roleId = String(req.body?.roleId || "");
    const index = logic.ROLE_IDS.indexOf(roleId);
    if (index < 0) throw new ProgramError(400, "Choose a role.");
    const userRef = db.collection("users").doc(uid);
    const selectedRole = await db.runTransaction(async (tx) => {
      const user = (await tx.get(userRef)).data();
      if (!user?.collegeId) throw new ProgramError(400, "Complete your profile first.");
      const mine = all(await tx.get(enrollments.where("uid", "==", uid)));
      const every = logic.memberships(mine, all(await tx.get(tribes)), all(await tx.get(programs)));
      const held = logic.activeHold(every, today());
      if (held && held.roleId !== roleId) {
        throw new ProgramError(409, "You can’t switch roles while you’re in a program.");
      }
      const next = {
        id: roleId,
        name: roleId.charAt(0).toUpperCase() + roleId.slice(1),
        // The role ids are listed in RIASEC order.
        key: "RIASEC"[index],
        score: Number(user.roles?.find((r) => r.id === roleId)?.score) || 0,
        animal: String(req.body?.animal || "").trim().slice(0, 40),
      };
      tx.update(userRef, touched({ selectedRole: next }));
      return next;
    });
    res.json({ ok: true, selectedRole });
  }));

  router.post("/me/program/apply", requireStudent, handle(async (req, res) => {
    const { uid, email, name } = req.student;
    const programId = String(req.body?.programId || "");
    if (!programId) throw new ProgramError(400, "Choose a program.");
    const learner = await getLearner(uid);
    const { roleId } = learner;
    if (!logic.ROLE_IDS.includes(roleId)) throw new ProgramError(400, "Choose your role first.");
    const careers = await getCareers(roleId);
    await db.runTransaction(async (tx) => {
      const list = all(await tx.get(programs));
      const every = all(await tx.get(tribes));
      const mine = logic.memberships(all(await tx.get(enrollments.where("uid", "==", uid))), every, list);
      const program = list.find((p) => p.id === programId);
      const day = today();
      if (!program || !logic.takesApplications(program, day)) {
        throw new ProgramError(400, "Applications for this program are closed.");
      }
      if (mine.some((m) => m.program?.id === programId && m.roleId === roleId)) {
        throw new ProgramError(400, "You have already applied to this program.");
      }
      if (mine.some((m) => logic.isActive(m.enrollment, m.period, day))) {
        throw new ProgramError(400, "You already have an active tribe or application.");
      }
      const tribe = every.find((t) => t.programId === programId && t.roleId === roleId);
      const tribeId = tribe?.id || logic.tribeKey(programId, roleId);
      tx.set(enrollmentRef(tribeId, uid), touched({
        uid,
        tribeId,
        programId,
        roleId,
        name: learner.displayName || name || "",
        email: email || "",
        collegeId: learner.collegeId || "",
        ...logic.normalizeApplication(req.body, careers),
        answers: logic.normalizeAnswers(program.questions, req.body?.answers),
        status: "applied",
        track: null,
        mentorEmail: null,
        goals: {},
        appliedOn: day,
        createdAt: FieldValue.serverTimestamp(),
      }));
    });
    res.json(await studentView(uid, programId));
  }));

  /** Reads the tribe and the student's own enrollment inside a transaction. */
  async function own(tx, tribeId, uid) {
    const tribeSnap = await tx.get(tribes.doc(tribeId));
    const snap = await tx.get(enrollmentRef(tribeId, uid));
    if (!tribeSnap.exists || !snap.exists) throw new ProgramError(404, "You are not in this tribe.");
    return { tribe: tribeSnap.data(), enrollment: snap.data() };
  }

  /** Both return the id the student's program screen is opened with. */
  function saveGoal(uid, tribeId, week, proof) {
    return db.runTransaction(async (tx) => {
      const { tribe, enrollment } = await own(tx, tribeId, uid);
      const goal = logic.submission(tribe, enrollment, week, proof, today());
      tx.set(enrollmentRef(tribeId, uid), touched({ ...enrollment, goals: { ...enrollment.goals, [week]: goal } }));
      return tribe.programId || tribeId;
    });
  }

  router.post("/me/program/:tribeId/certificate", requireStudent, handle(async (req, res) => {
    const { uid } = req.student;
    const tribeId = String(req.params.tribeId);
    const programId = await db.runTransaction(async (tx) => {
      const { tribe, enrollment } = await own(tx, tribeId, uid);
      const patch = logic.claim(enrollment, req.body, today(), newCertificateId);
      tx.set(enrollmentRef(tribeId, uid), touched({ ...enrollment, ...patch }));
      return tribe.programId || tribeId;
    });
    res.json(await studentView(uid, programId));
  }));

  router.post("/me/program/:tribeId/goals/:week", requireStudent, handle(async (req, res) => {
    const { tribeId, week } = req.params;
    const programId = await saveGoal(req.student.uid, String(tribeId), Number(week), { link: req.body?.link });
    res.json(await studentView(req.student.uid, programId));
  }));

  router.post(
    "/me/program/:tribeId/goals/:week/file",
    requireStudent,
    express.raw({ type: () => true, limit: MAX_FILE_BYTES }),
    handle(async (req, res) => {
      const { uid } = req.student;
      const tribeId = String(req.params.tribeId);
      const week = Number(req.params.week);
      // Cloud Functions reads the body before Express does and leaves it on rawBody.
      const bytes = req.rawBody || req.body;
      const { ext, type } = logic.fileType(bytes);

      // Check the goal is open before storing anything.
      const revision = await db.runTransaction(async (tx) => {
        const { tribe, enrollment } = await own(tx, tribeId, uid);
        return logic.submission(tribe, enrollment, week, { filePath: "pending", fileName: "" }, today()).revision;
      });
      const filePath = `submissions/${uid}/${tribeId}-week${week}-r${revision}.${ext}`;
      const fileName = String(req.query.name || `week-${week}.${ext}`).slice(0, 120);
      try {
        await getBucket().file(filePath).save(bytes, { contentType: type, resumable: false });
      } catch (err) {
        console.error("goal file upload failed", err?.message);
        throw new ProgramError(502, "The file didn’t upload. Try again, or send a link instead.");
      }
      const programId = await saveGoal(uid, tribeId, week, { filePath, fileName });
      res.json(await studentView(uid, programId));
    }),
    (err, _req, res, next) => {
      if (err?.type !== "entity.too.large") return next(err);
      return res.status(413).json({ ok: false, error: "Files can be up to 10 MB." });
    }
  );

  return router;
}

module.exports = { createProgramRouter };
