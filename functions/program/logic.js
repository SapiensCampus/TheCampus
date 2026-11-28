"use strict";

/**
 * Pure rules for the 4-week mentorship. Students apply to a program under their role.
 * Inside a program, one "tribe" per role holds the weeks, seats and mentors.
 */

const { AVATARS } = require("../roadmap/validate");

const ROLE_IDS = Object.keys(AVATARS);
const WEEKS = 4;
const MAX_ITEMS = 12;
const MAX_MENTORS = 30;

class ProgramError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const fail = (message) => {
  throw new ProgramError(400, message);
};
const text = (value, max) => String(value || "").trim().slice(0, max);

/** Calendar dates are "YYYY-MM-DD" strings, read as IST days. */
function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function whole(value, label, min, max) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) fail(`${label} must be a whole number from ${min} to ${max}.`);
  return n;
}

function webUrl(value, label) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch (_err) {
    // falls through to the error below
  }
  return fail(`${label} needs a link starting with https://`);
}

/** A learning item is either an existing lesson or a web link. Empty rows are dropped. */
function normalizeItems(items, week) {
  const rows = (Array.isArray(items) ? items : []).filter((i) => i && (i.lessonId || text(i.title, 1) || text(i.url, 1)));
  if (rows.length > MAX_ITEMS) fail(`Week ${week} can have up to ${MAX_ITEMS} learning items.`);
  return rows.map((item, index) => {
    const label = `Week ${week}, item ${index + 1}`;
    const title = text(item.title, 140);
    if (!title) fail(`${label} needs a title.`);
    if (item.lessonId) {
      return { title, lessonId: text(item.lessonId, 80), version: Number(item.version) || 1 };
    }
    return { title, url: webUrl(text(item.url, 500), label) };
  });
}

function normalizeMentors(mentors) {
  const rows = (Array.isArray(mentors) ? mentors : []).filter((m) => m && (text(m.email, 1) || text(m.name, 1)));
  if (rows.length > MAX_MENTORS) fail(`A tribe can have up to ${MAX_MENTORS} mentors.`);
  const seen = new Set();
  return rows.map((mentor) => {
    const email = text(mentor.email, 200).toLowerCase();
    const name = text(mentor.name, 80);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Each mentor needs a valid email.");
    if (!name) fail(`Add a name for ${email}.`);
    if (seen.has(email)) fail(`${email} is listed twice.`);
    seen.add(email);
    return { email, name, meet: text(mentor.meet, 300), slots: whole(mentor.slots, `Student slots for ${name}`, 1, 100) };
  });
}

const mentorSlots = (tribe) => tribe.mentors.reduce((sum, m) => sum + m.slots, 0);

const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const lastDay = (startDate) => addDays(startDate, WEEKS * 7 - 1);
/** Tribes made before programs existed have no end date: they run four weeks. */
const endOf = (tribe) => tribe.endDate || lastDay(tribe.startDate);

function normalizeProgram(input = {}) {
  const title = text(input.title, 80);
  if (title.length < 3) fail("Give the program a title.");
  const startDate = text(input.startDate, 10);
  if (!isDate(startDate)) fail("Choose a start date.");
  const endDate = text(input.endDate, 10) || lastDay(startDate);
  if (!isDate(endDate) || endDate < lastDay(startDate)) {
    fail(`The program runs four weeks, so it can end on ${lastDay(startDate)} at the earliest.`);
  }
  return { title, startDate, endDate };
}

/** The fields a tribe takes from its program. The week 2 deadline keeps its distance from the start. */
function programFields(programId, program, tribe = null) {
  const offset = tribe ? daysBetween(tribe.startDate, tribe.week2Deadline) : null;
  return {
    programId,
    programTitle: program.title,
    startDate: program.startDate,
    endDate: program.endDate,
    ...(tribe ? { week2Deadline: addDays(program.startDate, offset) } : {}),
  };
}

/**
 * Turns admin input into the stored shape. Drafts may be incomplete.
 * Counters and shortlist state come from the existing document, never from input.
 */
function normalizeTribe(input = {}, existing = null, alreadyApproved = 0) {
  const roleId = existing ? existing.roleId : text(input.roleId, 40);
  if (!ROLE_IDS.includes(roleId)) fail("Choose a role.");

  const startDate = text(input.startDate, 10);
  if (!isDate(startDate)) fail("Choose a start date.");
  // Shortlist happens before day 15, so week 2 must close by day 14.
  const week2Deadline = text(input.week2Deadline, 10) || addDays(startDate, 11);
  if (!isDate(week2Deadline) || week2Deadline < addDays(startDate, 7) || week2Deadline > addDays(startDate, 13)) {
    fail("The week 2 deadline must fall between day 8 and day 14.");
  }

  const mentors = normalizeMentors(input.mentors);
  const seats = whole(input.seats || 0, "Seats", 0, 500);
  // A new tribe may start with students approved before it existed.
  const approvedCount = existing ? existing.approvedCount || 0 : alreadyApproved;
  if (seats < approvedCount) fail(`${approvedCount} students are already approved. Seats cannot go below that.`);

  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const week = input.weeks?.[i] || {};
    return {
      goal: text(week.goal, 200),
      passCriteria: text(week.passCriteria, 1000),
      items: normalizeItems(week.items, i + 1),
    };
  });

  return {
    programId: input.programId || existing?.programId || null,
    programTitle: input.programTitle || existing?.programTitle || "",
    roleId,
    startDate,
    endDate: input.endDate || existing?.endDate || lastDay(startDate),
    week2Deadline,
    signupOpen: input.signupOpen === true,
    seats,
    approvedCount,
    mentors,
    mentorEmails: mentors.map((m) => m.email),
    weeks,
    shortlistedAt: existing?.shortlistedAt || null,
  };
}

/** Why a tribe cannot be opened to students. `signupOpen` is the stored name of that switch. */
function signupBlockers(tribe) {
  const out = [];
  tribe.weeks.forEach((week, i) => {
    if (!week.goal || !week.passCriteria) out.push(`Week ${i + 1} needs a goal and pass criteria.`);
  });
  if (tribe.seats < 1) out.push("Set at least 1 seat.");
  const slots = mentorSlots(tribe);
  if (tribe.seats > slots) out.push(`${tribe.seats} seats but only ${slots} mentor slots. Add mentors or lower seats.`);
  if (tribe.shortlistedAt) out.push("The shortlist is confirmed, so the tribe stays closed to new students.");
  return out;
}

// ——— Student side ———

/** Today in India, as "YYYY-MM-DD". */
function todayIST(ms = Date.now()) {
  return new Date(ms + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** 0 before the start date, then 1 to 4. Stays 4 after the last week. */
function currentWeek(tribe, today) {
  const day = Math.round((Date.parse(today) - Date.parse(tribe.startDate)) / 86400000) + 1;
  return day < 1 ? 0 : Math.min(WEEKS, Math.ceil(day / 7));
}

const isOver = (tribe, today) => today > endOf(tribe);

/** A student holds one active application or place at a time. */
function isActive(enrollment, tribe, today) {
  if (enrollment.status === "applied") return !isOver(tribe, today);
  if (enrollment.status !== "approved" || enrollment.track === "selfpaced") return false;
  if (enrollment.track === "mentored") return !isComplete(enrollment);
  return !isOver(tribe, today);
}

/** Where applications wait until the role's tribe exists, and the id that tribe is then given. */
const tribeKey = (programId, roleId) => `${programId}_${roleId}`;

/** Students can apply up to the program's first day. */
const takesApplications = (program, today) => today <= program.startDate;

/** A tribe approved students can enter: opened by the admin, or already past its shortlist. */
const isAvailable = (tribe) => Boolean(tribe && (tribe.signupOpen || tribe.shortlistedAt));

/** Each application with what it belongs to. Until its tribe exists, the program gives the dates. */
function memberships(enrollments, tribes, programs) {
  return enrollments
    .map((enrollment) => {
      const tribe = tribes.find((t) => t.id === enrollment.tribeId) || null;
      const programId = tribe?.programId || enrollment.programId;
      const program = programs.find((p) => p.id === programId) || null;
      return { enrollment, tribe, program, period: tribe || program, roleId: tribe?.roleId || enrollment.roleId };
    })
    .filter((m) => m.period);
}

/**
 * What the student's home screen is about. Only the chosen role is shown; `elsewhere` names another
 * role where the student is still active, which blocks applying. `tribes` and `programs` carry ids.
 */
function studentState({ roleId, programs, tribes, enrollments, today }) {
  const every = memberships(enrollments, tribes, programs);
  const busy = every.find((m) => m.roleId !== roleId && isActive(m.enrollment, m.period, today));
  const mine = every
    .filter((m) => m.roleId === roleId)
    .sort((a, b) => b.period.startDate.localeCompare(a.period.startDate));
  // The soonest program still taking applications.
  const open =
    (ROLE_IDS.includes(roleId) &&
      programs
        .filter((p) => takesApplications(p, today) && !mine.some((m) => m.program?.id === p.id))
        .sort((a, b) => a.startDate.localeCompare(b.startDate))[0]) ||
    null;
  const result = (state, m, next = null) => ({
    state,
    program: m?.program || null,
    tribe: m?.tribe || null,
    enrollment: m?.enrollment || null,
    next,
    elsewhere: busy?.roleId || null,
  });

  const active = mine.find((m) => isActive(m.enrollment, m.period, today));
  if (active) {
    if (active.enrollment.status === "applied") return result("applied", active);
    return result(isAvailable(active.tribe) ? "enrolled" : "waiting", active);
  }
  const past = mine.find((m) => m.enrollment.status === "approved" && isAvailable(m.tribe));
  if (past) return result("enrolled", past, open);
  if (open) return result("open", { program: open });
  const declined = mine.find((m) => m.enrollment.status === "declined" && !isOver(m.period, today));
  return declined ? result("declined", declined) : result("none");
}

/** Weeks 1 and 2 close at the week 2 deadline. Weeks 3 and 4 are for mentored students. */
function canSubmit(tribe, enrollment, n, today) {
  if (enrollment.status !== "approved" || enrollment.goals?.[n]?.status === "approved") return false;
  if (currentWeek(tribe, today) < n) return false;
  if (n <= 2) return today <= tribe.week2Deadline;
  return Boolean(tribe.shortlistedAt) && enrollment.track === "mentored";
}

/** What an approved student may see. Locked weeks carry the goal title only. */
function programView(tribe, enrollment, today) {
  const week = currentWeek(tribe, today);
  let phase = "foundation";
  if (week === 0) phase = "upcoming";
  // The track stays hidden until the admin confirms the shortlist.
  else if (tribe.shortlistedAt) phase = enrollment.track === "mentored" ? "mentor" : "selfpaced";
  else if (today > tribe.week2Deadline) phase = "reviewing";

  const open = { upcoming: 1, selfpaced: WEEKS, mentor: Math.max(2, week) }[phase] ?? Math.min(week, 2);
  const weeks = tribe.weeks.map((content, i) => {
    const n = i + 1;
    const unlocked = n <= open;
    const saved = enrollment.goals?.[n];
    return {
      n,
      unlocked,
      goal: content.goal,
      passCriteria: unlocked ? content.passCriteria : "",
      items: unlocked ? content.items : [],
      due: n === 2 ? tribe.week2Deadline : n === WEEKS ? endOf(tribe) : addDays(tribe.startDate, n * 7 - 1),
      closes: n <= 2 ? tribe.week2Deadline : null,
      canSubmit: canSubmit(tribe, enrollment, n, today),
      submission: saved
        ? {
            status: saved.status,
            link: saved.link || "",
            fileName: saved.fileName || "",
            comment: saved.comment || "",
            submittedOn: saved.submittedOn,
            revision: saved.revision,
          }
        : null,
    };
  });
  const mentor = phase === "mentor" ? tribe.mentors.find((m) => m.email === enrollment.mentorEmail) : null;
  const completion = isComplete(enrollment)
    ? {
        name: enrollment.certificate?.name || enrollment.name || "",
        address: enrollment.address || "",
        certificate: enrollment.certificate
          ? { id: enrollment.certificate.id, revoked: !certificateValid(enrollment) }
          : null,
        goodiesSent: Boolean(enrollment.goodiesSentAt),
        admitted: Boolean(enrollment.admittedAt),
      }
    : null;
  return { week, phase, weeks, completion, mentor: mentor ? { name: mentor.name, meet: mentor.meet || "" } : null };
}

const tribeSummary = (tribe) => ({
  id: tribe.id,
  title: tribe.programTitle || "",
  roleId: tribe.roleId,
  startDate: tribe.startDate,
  endDate: endOf(tribe),
  week2Deadline: tribe.week2Deadline,
  resultsBy: addDays(tribe.startDate, 13),
});

const programSummary = (program) => ({
  id: program.id,
  title: program.title,
  startDate: program.startDate,
  endDate: program.endDate,
});

function normalizeApplication(input = {}, careers = []) {
  const why = text(input.why, 600);
  if (why.length < 10) fail("Say why you want this role, in a sentence or two.");
  const career = careers.find((c) => c.id === input.path);
  if (careers.length && !career) fail("Choose your path.");
  return { why, path: career?.id || "", pathTitle: career?.title || "" };
}

/** The next saved version of one goal. `proof` is { link } or { filePath, fileName }. */
function submission(tribe, enrollment, n, proof, today) {
  if (!Number.isInteger(n) || n < 1 || n > WEEKS) fail("That week does not exist.");
  if (!canSubmit(tribe, enrollment, n, today)) fail("This goal is not open for sending right now.");
  const clean = proof.filePath
    ? { filePath: proof.filePath, fileName: proof.fileName }
    : { link: webUrl(text(proof.link, 500), "Your work") };
  return {
    ...clean,
    status: "pending",
    comment: "",
    submittedOn: today,
    revision: (enrollment.goals?.[n]?.revision || 0) + 1,
  };
}

const FILE_TYPES = [
  { ext: "pdf", type: "application/pdf", match: (b) => b.subarray(0, 5).toString() === "%PDF-" },
  { ext: "png", type: "image/png", match: (b) => b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" },
  { ext: "jpg", type: "image/jpeg", match: (b) => b.subarray(0, 3).toString("hex") === "ffd8ff" },
  { ext: "webp", type: "image/webp", match: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** The type comes from the file's own bytes, never from what the browser claims. */
function fileType(bytes) {
  if (!Buffer.isBuffer(bytes) || !bytes.length) fail("Choose a file to send.");
  if (bytes.length > MAX_FILE_BYTES) throw new ProgramError(413, "Files can be up to 10 MB.");
  return FILE_TYPES.find((t) => t.match(bytes)) || fail("Send a PDF, PNG, JPG or WEBP file.");
}

// ——— Review and shortlist ———

/** The next saved version of a goal after a review. `revision` is the one the reviewer saw. */
function review(enrollment, n, input = {}, reviewer, today) {
  const goal = enrollment.status === "approved" ? enrollment.goals?.[n] : null;
  if (!goal) throw new ProgramError(404, "Nothing was sent for this goal.");
  if (goal.revision !== Number(input.revision)) {
    throw new ProgramError(409, "The student sent a newer version. Reload to see it.");
  }
  if (goal.status === "approved") fail("This goal is already approved.");
  if (input.decision !== "approved" && input.decision !== "changes") fail("Choose approve or needs changes.");
  const comment = text(input.comment, 1000);
  if (input.decision === "changes" && comment.length < 3) fail("Say what needs to change.");
  return { ...goal, status: input.decision, comment, reviewedBy: reviewer, reviewedOn: today };
}

/** Both foundation goals approved earns the mentor weeks. */
const qualifies = (e) => e.status === "approved" && [1, 2].every((n) => e.goals?.[n]?.status === "approved");

/** Why the shortlist cannot be confirmed yet. */
function shortlistBlockers(tribe, enrollments, today) {
  if (tribe.shortlistedAt) return ["The shortlist is already confirmed."];
  const out = [];
  if (today <= tribe.week2Deadline) out.push(`Week 2 is open until ${tribe.week2Deadline}. Confirm after that.`);
  const waiting = enrollments
    .filter((e) => e.status === "approved")
    .reduce((sum, e) => sum + [1, 2].filter((n) => e.goals?.[n]?.status === "pending").length, 0);
  if (waiting) out.push(`Week 1 or 2 goals still waiting for review: ${waiting}.`);
  const earned = enrollments.filter(qualifies).length;
  const slots = mentorSlots(tribe);
  if (earned > slots) out.push(`${earned} students qualify but there are only ${slots} mentor slots. Add slots in Setup.`);
  return out;
}

// ——— Mentors ———

const isMentored = (e) => e.status === "approved" && e.track === "mentored";

/** The student's mentor, only while that person is still on the tribe's list. */
const mentorOf = (tribe, e) => (isMentored(e) && tribe.mentorEmails.includes(e.mentorEmail) ? e.mentorEmail : null);

/**
 * Gives each mentored student without a mentor the one with the most free slots (ties: fewest students).
 * Never moves an existing assignment or fills past a mentor's slots.
 */
function autoAssign(tribe, enrollments) {
  const free = new Map(tribe.mentors.map((m) => [m.email, m.slots]));
  const students = enrollments.filter(isMentored);
  for (const e of students) {
    const email = mentorOf(tribe, e);
    if (email) free.set(email, free.get(email) - 1);
  }
  const assignments = [];
  for (const e of students.filter((s) => !mentorOf(tribe, s))) {
    const load = (m) => m.slots - free.get(m.email);
    const [best] = [...tribe.mentors].sort((a, b) => free.get(b.email) - free.get(a.email) || load(a) - load(b));
    if (!best || free.get(best.email) <= 0) break;
    const { email } = best;
    const slots = free.get(email);
    free.set(email, slots - 1);
    assignments.push({ uid: e.uid, mentorEmail: email });
  }
  return assignments;
}

// ——— Completion and recognition ———

/** A mentored student finishes when the final goal is approved. */
const isComplete = (e) => isMentored(e) && e.goals?.[WEEKS]?.status === "approved";

/** The certificate name and delivery address a finisher confirms. The name is fixed once issued. */
function claim(enrollment, input = {}, today, newId) {
  if (!isComplete(enrollment)) fail("Your certificate opens once your final goal is approved.");
  const address = text(input.address, 500);
  if (address.length < 10) fail("Add the full delivery address for your goodies.");
  if (enrollment.goodiesSentAt && address !== enrollment.address) fail("Your goodies are already on the way.");
  if (enrollment.certificate) return { address };
  return { address, certificate: issue(enrollment, input.name, today, newId) };
}

function issue(enrollment, name, today, newId) {
  if (!isComplete(enrollment)) fail("This student hasn’t had the final goal approved.");
  const clean = text(name, 60).replace(/\s+/g, " ");
  if (clean.length < 2) fail("Add the name to print on the certificate.");
  return { id: newId(), name: clean, issuedOn: today, revoked: false };
}

/** Admin changes after completion. Each key is optional. Returns the fields to save. */
function recognise(enrollment, input = {}, today, newId) {
  const patch = {};
  if (input.certificate === "issue") {
    if (enrollment.certificate) fail("This student already has a certificate.");
    patch.certificate = issue(enrollment, enrollment.name, today, newId);
  } else if (input.certificate === "revoke" || input.certificate === "restore") {
    if (!enrollment.certificate) fail("There is no certificate yet.");
    patch.certificate = { ...enrollment.certificate, revoked: input.certificate === "revoke" };
  }
  for (const [key, field] of [["goodiesSent", "goodiesSentAt"], ["admitted", "admittedAt"]]) {
    if (typeof input[key] !== "boolean") continue;
    if (input[key] && !isComplete(enrollment)) fail("This student hasn’t had the final goal approved.");
    patch[field] = input[key] ? enrollment[field] || today : null;
  }
  if (!Object.keys(patch).length) fail("Nothing to change.");
  return patch;
}

/** A certificate counts only while it stands and the student keeps their place. */
const certificateValid = (e) => Boolean(e.certificate) && !e.certificate.revoked && e.status === "approved";

module.exports = {
  ProgramError,
  isComplete,
  claim,
  recognise,
  certificateValid,
  isMentored,
  mentorOf,
  autoAssign,
  review,
  qualifies,
  mentorSlots,
  shortlistBlockers,
  ROLE_IDS,
  MAX_FILE_BYTES,
  addDays,
  todayIST,
  currentWeek,
  isActive,
  studentState,
  programView,
  tribeSummary,
  programSummary,
  tribeKey,
  takesApplications,
  memberships,
  normalizeApplication,
  submission,
  fileType,
  normalizeTribe,
  normalizeProgram,
  programFields,
  isOver,
  signupBlockers,
};
