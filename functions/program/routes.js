"use strict";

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
 * @param getLearner  uid -> { roleId, displayName, collegeId }
 * @param getCareers  roleId -> [{ id, title }]
 * @param getBucket   () -> Cloud Storage bucket for goal files
 */
function createProgramRouter({ db, requireAdmin, requireStudent, getLearner, getCareers, getBucket, today = logic.todayIST }) {
  const router = express.Router();
  const tribes = db.collection("tribes");
  const enrollments = db.collection("enrollments");
  const enrollmentRef = (tribeId, uid) => enrollments.doc(`${tribeId}_${uid}`);
  const touched = (data) => ({ ...data, updatedAt: FieldValue.serverTimestamp() });

  const handle = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof ProgramError) return res.status(err.status).json({ ok: false, error: err.message });
      console.error("program request failed", err?.message);
      return res.status(500).json({ ok: false, error: "Something went wrong. Nothing was saved." });
    }
  };

  // ——— Admin: tribes ———

  /** Create when `id` is empty, otherwise update. */
  function save(id, body) {
    return db.runTransaction(async (tx) => {
      const ref = id ? tribes.doc(id) : tribes.doc();
      let existing = null;
      if (id) {
        const snap = await tx.get(ref);
        if (!snap.exists) throw new ProgramError(404, "Tribe not found.");
        existing = snap.data();
      }
      const tribe = normalizeTribe(body, existing);
      if (tribe.signupOpen) {
        const sameRole = await tx.get(tribes.where("roleId", "==", tribe.roleId));
        const others = sameRole.docs.filter((d) => d.id !== ref.id).map((d) => d.data());
        const blockers = signupBlockers(tribe, others);
        if (blockers.length) throw new ProgramError(400, `Signup can’t open yet, so nothing was saved. ${blockers.join(" ")}`);
      }
      tx.set(ref, touched({ ...tribe, createdAt: existing?.createdAt || FieldValue.serverTimestamp() }));
      return view(ref.id, tribe);
    });
  }

  router.get("/admin/tribes", requireAdmin, handle(async (_req, res) => {
    const list = all(await tribes.get()).sort((a, b) => b.startDate.localeCompare(a.startDate));
    res.json({ ok: true, tribes: list });
  }));

  router.post("/admin/tribes", requireAdmin, handle(async (req, res) => {
    res.json({ ok: true, tribe: await save("", req.body || {}) });
  }));

  router.put("/admin/tribes/:id", requireAdmin, handle(async (req, res) => {
    res.json({ ok: true, tribe: await save(String(req.params.id), req.body || {}) });
  }));

  // ——— Admin: applications ———

  router.get("/admin/tribes/:id/applications", requireAdmin, handle(async (req, res) => {
    const list = all(await enrollments.where("tribeId", "==", String(req.params.id)).get())
      .map(({ goals: _g, ...e }) => e)
      .sort((a, b) => String(a.appliedOn).localeCompare(String(b.appliedOn)));
    res.json({ ok: true, applications: list });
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
      if (!tribeSnap.exists || !snap.exists) throw new ProgramError(404, "Application not found.");
      const tribe = tribeSnap.data();
      const enrollment = snap.data();
      let approvedCount = tribe.approvedCount || 0;
      if (enrollment.status === decision) return { status: decision, approvedCount };

      if (decision === "approved") {
        if (approvedCount >= tribe.seats) throw new ProgramError(400, "All seats are filled.");
        const mine = all(await tx.get(enrollments.where("uid", "==", uid))).filter((e) => e.tribeId !== tribeId);
        const every = all(await tx.get(tribes));
        const day = today();
        const busy = mine.some((e) => {
          const other = every.find((t) => t.id === e.tribeId);
          return other && logic.isActive(e, other, day);
        });
        if (busy) throw new ProgramError(400, "This student is already active in another tribe.");
        approvedCount += 1;
      } else if (enrollment.status === "approved") {
        approvedCount -= 1;
      }
      tx.set(ref, touched({ ...enrollment, status: decision, decidedOn: today() }));
      tx.set(tribeRef, touched({ ...tribe, approvedCount }));
      return { status: decision, approvedCount };
    });
    res.json({ ok: true, ...result });
  }));

  // ——— Student ———

  async function studentView(uid) {
    const [tribeSnap, mineSnap, learner] = await Promise.all([
      tribes.get(),
      enrollments.where("uid", "==", uid).get(),
      getLearner(uid),
    ]);
    const list = all(tribeSnap);
    if (!list.some((t) => t.openedAt)) return { ok: true, live: false };
    const day = today();
    const found = logic.studentState({ roleId: learner.roleId, tribes: list, enrollments: all(mineSnap), today: day });
    const { state, tribe, enrollment, next } = found;
    return {
      ok: true,
      live: true,
      today: day,
      state,
      tribe: tribe && logic.tribeSummary(tribe),
      next: next && logic.tribeSummary(next),
      application: enrollment && { appliedOn: enrollment.appliedOn, pathTitle: enrollment.pathTitle },
      program: state === "enrolled" ? logic.programView(tribe, enrollment, day) : null,
    };
  }

  router.get("/me/program", requireStudent, handle(async (req, res) => {
    res.json(await studentView(req.student.uid));
  }));

  router.post("/me/program/apply", requireStudent, handle(async (req, res) => {
    const { uid, email, name } = req.student;
    const tribeId = String(req.body?.tribeId || "");
    if (!tribeId) throw new ProgramError(400, "Choose a tribe.");
    const learner = await getLearner(uid);
    const careers = await getCareers(learner.roleId);
    await db.runTransaction(async (tx) => {
      const every = all(await tx.get(tribes));
      const mine = all(await tx.get(enrollments.where("uid", "==", uid)));
      const tribe = every.find((t) => t.id === tribeId);
      const day = today();
      if (!tribe || !tribe.signupOpen) throw new ProgramError(400, "Signup for this tribe is closed.");
      if (tribe.roleId !== learner.roleId) throw new ProgramError(400, "This tribe is for a different role.");
      if (mine.some((e) => e.tribeId === tribeId)) throw new ProgramError(400, "You have already applied to this tribe.");
      const busy = mine.some((e) => {
        const other = every.find((t) => t.id === e.tribeId);
        return other && logic.isActive(e, other, day);
      });
      if (busy) throw new ProgramError(400, "You already have an active tribe or application.");
      tx.set(enrollmentRef(tribeId, uid), touched({
        uid,
        tribeId,
        name: learner.displayName || name || "",
        email: email || "",
        collegeId: learner.collegeId || "",
        ...logic.normalizeApplication(req.body, careers),
        status: "applied",
        track: null,
        mentorEmail: null,
        goals: {},
        appliedOn: day,
        createdAt: FieldValue.serverTimestamp(),
      }));
    });
    res.json(await studentView(uid));
  }));

  /** Reads the tribe and the student's own enrollment inside a transaction. */
  async function own(tx, tribeId, uid) {
    const tribeSnap = await tx.get(tribes.doc(tribeId));
    const snap = await tx.get(enrollmentRef(tribeId, uid));
    if (!tribeSnap.exists || !snap.exists) throw new ProgramError(404, "You are not in this tribe.");
    return { tribe: tribeSnap.data(), enrollment: snap.data() };
  }

  function saveGoal(uid, tribeId, week, proof) {
    return db.runTransaction(async (tx) => {
      const { tribe, enrollment } = await own(tx, tribeId, uid);
      const goal = logic.submission(tribe, enrollment, week, proof, today());
      tx.set(enrollmentRef(tribeId, uid), touched({ ...enrollment, goals: { ...enrollment.goals, [week]: goal } }));
    });
  }

  router.post("/me/program/:tribeId/goals/:week", requireStudent, handle(async (req, res) => {
    await saveGoal(req.student.uid, String(req.params.tribeId), Number(req.params.week), { link: req.body?.link });
    res.json(await studentView(req.student.uid));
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
      await saveGoal(uid, tribeId, week, { filePath, fileName });
      res.json(await studentView(uid));
    }),
    (err, _req, res, next) => {
      if (err?.type !== "entity.too.large") return next(err);
      return res.status(413).json({ ok: false, error: "Files can be up to 10 MB." });
    }
  );

  return router;
}

module.exports = { createProgramRouter };
