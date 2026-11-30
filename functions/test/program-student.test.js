"use strict";

const test = require("node:test");
const assert = require("node:assert");
const express = require("express");
const logic = require("../program/logic");
const { createProgramRouter } = require("../program/routes");
const { fakeDb } = require("./fake-db");

const week = { goal: "Ship a page", passCriteria: "The link opens", items: [{ title: "Read", url: "https://example.com" }] };
const body = (patch = {}) => ({
  roleId: "builders",
  startDate: "2027-01-04",
  seats: 1,
  signupOpen: true,
  mentors: [{ email: "asha@example.com", name: "Asha" }],
  weeks: [week, week, week, week],
  ...patch,
});
const tribe = (patch) => ({ id: "t1", ...logic.normalizeTribe(body()), ...patch });
const approved = (patch) => ({ tribeId: "t1", status: "approved", track: null, goals: {}, ...patch });
/** Creates a program with the tribe's dates, then the tribe inside it. */
async function addTribe(call, json) {
  const { program } = await call("/admin/programs", { admin: true, json: { title: "Spring", startDate: json.startDate } });
  return call(`/admin/programs/${program.id}/tribes`, { admin: true, json });
}

test("weeks count from the start date", () => {
  const days = ["2027-01-03", "2027-01-04", "2027-01-10", "2027-01-11", "2027-02-20"];
  assert.deepStrictEqual(days.map((d) => logic.currentWeek(tribe(), d)), [0, 1, 1, 2, 4]);
});

test("students only see the weeks that are open to them", () => {
  const unlocked = (t, e, day) => logic.programView(t, e, day).weeks.filter((w) => w.unlocked).map((w) => w.n);
  assert.deepStrictEqual(unlocked(tribe(), approved(), "2027-01-01"), [1]);
  assert.deepStrictEqual(unlocked(tribe(), approved(), "2027-01-05"), [1]);
  // No shortlist yet: weeks 3 and 4 stay shut and the track stays hidden.
  const late = logic.programView(tribe(), approved({ track: "mentored" }), "2027-01-20");
  assert.strictEqual(late.phase, "reviewing");
  assert.deepStrictEqual(late.weeks.map((w) => w.unlocked), [true, true, false, false]);
  assert.deepStrictEqual(late.weeks[2].items, []);
  assert.strictEqual(late.weeks[2].passCriteria, "");
  const listed = tribe({ shortlistedAt: "2027-01-17" });
  assert.deepStrictEqual(unlocked(listed, approved({ track: "selfpaced" }), "2027-01-20"), [1, 2, 3, 4]);
  assert.deepStrictEqual(unlocked(listed, approved({ track: "mentored" }), "2027-01-20"), [1, 2, 3]);
});

test("goals open by week, close at the deadline, and approved ones are locked", () => {
  const send = (t, e, n, day) => logic.submission(t, e, n, { link: "https://example.com/work" }, day);
  assert.throws(() => send(tribe(), approved(), 1, "2027-01-03"), /not open/);
  assert.throws(() => send(tribe(), approved(), 2, "2027-01-05"), /not open/);
  assert.throws(() => send(tribe(), approved({ status: "applied" }), 1, "2027-01-05"), /not open/);
  assert.strictEqual(send(tribe(), approved(), 1, "2027-01-15").revision, 1);
  assert.throws(() => send(tribe(), approved(), 1, "2027-01-16"), /not open/);
  assert.throws(() => send(tribe(), approved({ goals: { 1: { status: "approved" } } }), 1, "2027-01-05"), /not open/);
  assert.strictEqual(send(tribe(), approved({ goals: { 1: { status: "changes", revision: 2 } } }), 1, "2027-01-05").revision, 3);
  const listed = tribe({ shortlistedAt: "2027-01-17" });
  assert.throws(() => send(listed, approved({ track: "selfpaced" }), 3, "2027-01-20"), /not open/);
  assert.strictEqual(send(listed, approved({ track: "mentored" }), 3, "2027-01-20").status, "pending");
  assert.throws(() => logic.submission(tribe(), approved(), 1, { link: "javascript:alert(1)" }, "2027-01-05"), /https/);
});

test("file type comes from the bytes", () => {
  assert.strictEqual(logic.fileType(Buffer.from("%PDF-1.7 hi")).ext, "pdf");
  assert.throws(() => logic.fileType(Buffer.from("<html>")), /PDF/);
  assert.throws(() => logic.fileType(Buffer.alloc(0)), /Choose a file/);
  assert.throws(() => logic.fileType(Buffer.alloc(logic.MAX_FILE_BYTES + 1)), /10 MB/);
});

test("apply, approve up to the seat limit, then send a goal", async (t) => {
  let day = "2026-12-20";
  const files = [];
  const app = express();
  app.use(express.json());
  const requireStudent = (req, res, next) => {
    const uid = req.headers["x-uid"];
    if (!uid) return res.status(401).end();
    req.student = { uid, email: `${uid}@example.com`, name: uid };
    return next();
  };
  app.use(createProgramRouter({
    db: fakeDb(),
    requireAdmin: (req, res, next) => (req.headers["x-admin"] ? next() : res.status(401).end()),
    requireStudent,
    getLearner: async (uid) => ({ roleId: uid === "carl" ? "hackers" : "builders", displayName: uid, collegeId: "c" }),
    getCareers: async () => [{ id: "developer", title: "Developer" }],
    getBucket: () => ({ file: (path) => ({ save: async () => files.push(path) }) }),
    today: () => day,
  }));
  const server = app.listen(0);
  t.after(() => server.close());
  const call = async (path, { uid, admin, json, bytes, method } = {}) => {
    const res = await fetch(`http://localhost:${server.address().port}${path}`, {
      method: method || (json || bytes ? "POST" : "GET"),
      headers: {
        ...(uid ? { "x-uid": uid } : {}),
        ...(admin ? { "x-admin": "1" } : {}),
        "content-type": bytes ? "application/pdf" : "application/json",
      },
      body: bytes || (json && JSON.stringify(json)),
    });
    return { status: res.status, ...(await res.json().catch(() => ({}))) };
  };

  let programId = "";
  const home = (uid) => call(`/me/program?id=${programId}`, { uid });
  assert.deepStrictEqual((await call("/me/programs", { uid: "ana" })).programs, []);
  // A program is enough to apply: no tribe needed.
  const { program } = await call("/admin/programs", { admin: true, json: { title: "Spring", startDate: "2027-01-04" } });
  programId = program.id;
  assert.deepStrictEqual((await call("/me/programs", { uid: "ana" })).programs.map((p) => [p.title, p.state]), [["Spring", "open"]]);
  const open = await home("ana");
  assert.deepStrictEqual([open.state, open.intake.title, open.tribe], ["open", "Spring", null]);
  assert.strictEqual((await home("carl")).state, "open");

  const apply = (uid, extra) => call("/me/program/apply", { uid, json: { programId: program.id, path: "developer", why: "I want to build useful things.", ...extra } });
  assert.match((await apply("ana", { why: "hi" })).error, /why/);
  assert.match((await apply("ana", { programId: "nope" })).error, /closed/);
  assert.strictEqual((await apply("ana", { status: "approved" })).state, "applied");
  assert.match((await apply("ana")).error, /already applied/);
  assert.strictEqual((await apply("ben", { path: undefined })).state, "applied"); // no path needed

  // Approved before the tribe exists: the student waits.
  const waitingId = `${program.id}_builders`;
  const inbox = await call(`/admin/programs/${program.id}/applications`, { admin: true });
  assert.deepStrictEqual(inbox.applications.map((a) => [a.uid, a.tribeId, a.roleId]).sort(), [["ana", waitingId, "builders"], ["ben", waitingId, "builders"]]);
  assert.strictEqual((await call(`/admin/programs/${program.id}/applications`, { uid: "ana" })).status, 401);
  assert.strictEqual((await call(`/admin/tribes/${waitingId}/applications/ana`, { admin: true, json: { decision: "approved" } })).ok, true);
  const waiting = await home("ana");
  assert.deepStrictEqual([waiting.state, waiting.intake.title, waiting.tribe, waiting.program], ["waiting", "Spring", null, null]);

  // The new tribe picks up the waiting students and cannot have fewer seats than they need.
  const add = (patch) => call(`/admin/programs/${program.id}/tribes`, { admin: true, json: body(patch) });
  assert.match((await add({ seats: 0, signupOpen: false })).error, /already approved/);
  const draft = await add({ signupOpen: false });
  assert.deepStrictEqual([draft.tribe.id, draft.tribe.approvedCount], [waitingId, 1]);
  assert.strictEqual((await home("ana")).state, "waiting");
  // Week goals show only once the role's tribe is open, and only their titles.
  const goals = async (uid) => (await call("/me/programs", { uid })).programs[0].goals;
  assert.deepStrictEqual(await goals("dee"), []);
  const made = draft.tribe;
  await call(`/admin/tribes/${made.id}`, { admin: true, method: "PUT", json: body() });
  assert.deepStrictEqual(await goals("dee"), Array(4).fill("Ship a page"));
  assert.deepStrictEqual(await goals("carl"), []); // no hackers tribe
  const inside = await home("ana");
  assert.deepStrictEqual([inside.state, inside.tribe.id, inside.program.phase], ["enrolled", made.id, "upcoming"]);
  assert.strictEqual(inside.tribe.mentors, undefined);
  assert.match((await call(`/me/program/${made.id}/goals/1`, { uid: "ana", json: { link: "https://a.co" } })).error, /not open/);

  assert.strictEqual((await call(`/admin/tribes/${made.id}/applications`, { uid: "ana" })).status, 401);
  const list = await call(`/admin/tribes/${made.id}/applications`, { admin: true });
  assert.deepStrictEqual(list.applications.map((a) => a.uid).sort(), ["ana", "ben"]);
  const decide = (uid, decision) => call(`/admin/tribes/${made.id}/applications/${uid}`, { admin: true, json: { decision } });
  assert.strictEqual((await decide("ana", "approved")).approvedCount, 1);
  assert.strictEqual((await decide("ana", "approved")).approvedCount, 1);
  assert.match((await decide("ben", "approved")).error, /seats are filled/);
  assert.strictEqual((await decide("ben", "declined")).approvedCount, 1);
  assert.strictEqual((await home("ben")).state, "declined");

  // Saving the tribe again keeps the approval count.
  const saved = await call(`/admin/tribes/${made.id}`, { admin: true, method: "PUT", json: body({ approvedCount: 0 }) });
  assert.strictEqual(saved.tribe.approvedCount, 1);

  day = "2027-01-05";
  const sent = await call(`/me/program/${made.id}/goals/1`, { uid: "ana", json: { link: "https://a.co/work" } });
  assert.strictEqual(sent.program.weeks[0].submission.status, "pending");
  assert.match((await call(`/me/program/${made.id}/goals/1`, { uid: "ben", json: { link: "https://a.co" } })).error, /not open/);
  assert.strictEqual((await call(`/me/program/${made.id}/goals/1`, { uid: "zed", json: { link: "https://a.co" } })).status, 404);

  const bad = await call(`/me/program/${made.id}/goals/1/file?name=x.pdf`, { uid: "ana", bytes: Buffer.from("nope") });
  assert.strictEqual(bad.status, 400);
  const huge = await call(`/me/program/${made.id}/goals/1/file`, { uid: "ana", bytes: Buffer.alloc(logic.MAX_FILE_BYTES + 1) });
  assert.strictEqual(huge.status, 413);
  const file = await call(`/me/program/${made.id}/goals/1/file?name=my%20work.pdf`, { uid: "ana", bytes: Buffer.from("%PDF-1.7 x") });
  assert.deepStrictEqual([file.program.weeks[0].submission.fileName, file.program.weeks[0].submission.revision], ["my work.pdf", 2]);
  assert.deepStrictEqual(files, [`submissions/ana/${made.id}-week1-r2.pdf`]);
  assert.strictEqual(file.program.weeks[0].submission.filePath, undefined);

  assert.strictEqual((await decide("ana", "declined")).approvedCount, 0);
});

test("a review matches the version seen, needs a comment to send back, and locks approvals", () => {
  const sent = (patch) => approved({ goals: { 1: { status: "pending", revision: 2, ...patch } } });
  const act = (e, input) => logic.review(e, 1, { revision: 2, decision: "approved", ...input }, "admin@example.com", "2027-01-12");
  assert.strictEqual(act(sent()).status, "approved");
  assert.throws(() => act(sent(), { revision: 1 }), /newer version/);
  assert.throws(() => act(sent(), { decision: "changes", comment: " " }), /needs to change/);
  assert.strictEqual(act(sent(), { decision: "changes", comment: "Add a button" }).comment, "Add a button");
  assert.strictEqual(act(sent({ status: "changes" })).status, "approved");
  assert.throws(() => act(sent({ status: "approved" }), { decision: "changes", comment: "no no" }), /already approved/);
  assert.throws(() => act(approved()), /Nothing was sent/);
  assert.throws(() => act({ ...sent(), status: "declined" }), /Nothing was sent/);
});

test("shortlist waits for the deadline and reviews", () => {
  const both = approved({ goals: { 1: { status: "approved" }, 2: { status: "approved" } } });
  assert.strictEqual(logic.qualifies(both), true);
  assert.strictEqual(logic.qualifies(approved({ goals: { 1: { status: "approved" } } })), false);
  const why = (rows, day) => logic.shortlistBlockers(tribe(), rows, day).join(" ");
  assert.match(why([both], "2027-01-15"), /open until/);
  assert.strictEqual(why([both], "2027-01-16"), "");
  assert.match(why([approved({ goals: { 2: { status: "pending" } } })], "2027-01-16"), /review: 1/);
  assert.strictEqual(why([both, both], "2027-01-16"), "");
  assert.match(logic.shortlistBlockers(tribe({ shortlistedAt: "2027-01-16" }), [], "2027-01-17")[0], /already/);
});

test("review goals, download a file, confirm the shortlist and add a late student", async (t) => {
  let day = "2026-12-20";
  const stored = new Map();
  const app = express();
  app.use(express.json());
  app.use(createProgramRouter({
    db: fakeDb(),
    requireAdmin: (req, res, next) => {
      if (!req.headers["x-admin"]) return res.status(401).end();
      req.admin = { email: "admin@example.com" };
      return next();
    },
    requireStudent: (req, _res, next) => {
      req.student = { uid: req.headers["x-uid"], email: "s@example.com" };
      next();
    },
    getLearner: async (uid) => ({ roleId: "builders", displayName: uid }),
    getCareers: async () => [],
    getBucket: () => ({
      file: (path) => ({ save: async (bytes) => stored.set(path, bytes), download: async () => [stored.get(path)] }),
    }),
    today: () => day,
  }));
  const server = app.listen(0);
  t.after(() => server.close());
  const url = (path) => `http://localhost:${server.address().port}${path}`;
  const call = async (path, { uid, admin = !uid, json, bytes, method } = {}) => {
    const res = await fetch(url(path), {
      method: method || (json || bytes ? "POST" : "GET"),
      headers: {
        ...(uid ? { "x-uid": uid } : {}),
        ...(admin ? { "x-admin": "1" } : {}),
        "content-type": bytes ? "application/pdf" : "application/json",
      },
      body: bytes || (json && JSON.stringify(json)),
    });
    return { status: res.status, ...(await res.json().catch(() => ({}))) };
  };

  const setup = body({ seats: 3, mentors: [{ email: "asha@example.com", name: "Asha" }] });
  const { tribe: made } = await addTribe(call, setup);
  const base = `/admin/tribes/${made.id}`;
  for (const uid of ["ana", "ben", "cara", "dev"]) {
    await call("/me/program/apply", { uid, json: { programId: made.programId, why: "I want to build useful things." } });
  }
  for (const uid of ["ana", "ben", "cara"]) await call(`${base}/applications/${uid}`, { json: { decision: "approved" } });

  const send = (uid, week) => call(`/me/program/${made.id}/goals/${week}`, { uid, json: { link: "https://a.co/w" } });
  const judge = (uid, week, patch) =>
    call(`${base}/applications/${uid}/goals/${week}`, { json: { revision: 1, decision: "approved", ...patch } });
  day = "2027-01-05";
  await call(`/me/program/${made.id}/goals/1/file?name=r%C3%A9sum%C3%A9.pdf`, { uid: "ana", bytes: Buffer.from("%PDF-1.7 ana") });
  await send("ben", 1);

  const file = await fetch(url(`${base}/applications/ana/goals/1/file`), { headers: { "x-admin": "1" } });
  assert.strictEqual(file.headers.get("content-disposition"), "attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf");
  assert.strictEqual(file.headers.get("x-content-type-options"), "nosniff");
  assert.strictEqual(await file.text(), "%PDF-1.7 ana");
  assert.strictEqual((await call(`${base}/applications/ana/goals/1/file`, { uid: "ana" })).status, 401);
  assert.strictEqual((await call(`${base}/applications/ben/goals/1/file`)).status, 404);
  assert.strictEqual((await call(`${base}/applications/ana/goals/1`, { uid: "ana", json: { revision: 1, decision: "approved" } })).status, 401);

  const reviewed = await judge("ana", 1);
  const ana = reviewed.applications.find((a) => a.uid === "ana");
  assert.deepStrictEqual([ana.goals[1].status, ana.goals[1].reviewedBy, ana.goals[1].filePath], ["approved", "admin@example.com", undefined]);
  assert.strictEqual((await judge("ben", 1, { revision: 9 })).status, 409);
  await judge("ben", 1);

  day = "2027-01-12";
  await send("ana", 2);
  await send("ben", 2);
  await judge("ana", 2);
  assert.match((await call(`${base}/shortlist`, { method: "POST" })).error, /open until.*review: 1/s);
  assert.match((await call(`${base}/shortlist/ana`, { method: "POST" })).error, /Confirm the shortlist first/);
  day = "2027-01-16";
  await judge("ben", 2, { decision: "changes", comment: "Add a reply" });
  const done = await call(`${base}/shortlist`, { method: "POST" });
  assert.deepStrictEqual(
    Object.fromEntries(done.applications.map((a) => [a.uid, a.track || a.status])),
    { ana: "mentored", ben: "selfpaced", cara: "selfpaced", dev: "declined" }
  );
  assert.deepStrictEqual([done.tribe.signupOpen, done.tribe.shortlistedAt], [false, "2027-01-16"]);
  assert.strictEqual((await call(`/me/program?id=${made.programId}`, { uid: "ana" })).program.phase, "mentor");
  assert.strictEqual((await call(`/me/program?id=${made.programId}`, { uid: "ben" })).program.phase, "selfpaced");
  assert.match((await call(`${base}/shortlist`, { method: "POST" })).error, /already confirmed/);
  assert.match((await call(`${base}/applications/dev`, { json: { decision: "approved" } })).error, /no new students/);
  assert.match((await call(base, { method: "PUT", json: setup })).error, /stays closed/);

  // Late work: approve what was sent back, then add the student.
  await judge("ben", 2);
  const added = await call(`${base}/shortlist/ben`, { method: "POST" });
  assert.strictEqual(added.applications.find((a) => a.uid === "ben").track, "mentored");

  const removed = await call(`${base}/applications/ben`, { json: { decision: "declined" } });
  assert.strictEqual(removed.approvedCount, 2);
  const after = await call(`${base}/applications`);
  assert.strictEqual(after.applications.find((a) => a.uid === "ben").track, null);
});

test("auto-assign spreads students across mentors without moving anyone", () => {
  const t = tribe({ mentors: [{ email: "a@x.co" }, { email: "b@x.co" }], mentorEmails: ["a@x.co", "b@x.co"] });
  const student = (uid, patch) => ({ uid, status: "approved", track: "mentored", ...patch });
  const rows = [
    student("kept", { mentorEmail: "a@x.co" }),
    student("orphan", { mentorEmail: "gone@x.co" }),
    student("new"),
    student("extra"),
    student("self", { track: "selfpaced" }),
  ];
  assert.deepStrictEqual(logic.autoAssign(t, rows), [
    { uid: "orphan", mentorEmail: "b@x.co" },
    { uid: "new", mentorEmail: "a@x.co" },
    { uid: "extra", mentorEmail: "b@x.co" },
  ]);
  assert.deepStrictEqual(logic.autoAssign(tribe({ mentors: [], mentorEmails: [] }), rows), []);
});

test("mentors see and review only their own students", async (t) => {
  let day = "2026-12-20";
  const app = express();
  app.use(express.json());
  app.use(createProgramRouter({
    db: fakeDb(),
    requireAdmin: (req, res, next) => (req.headers["x-admin"] ? next() : res.status(401).end()),
    requireStudent: (req, res, next) => {
      const uid = req.headers["x-uid"];
      if (!uid) return res.status(401).end();
      req.student = { uid, email: `${uid}@example.com`, emailVerified: !req.headers["x-unverified"] };
      return next();
    },
    getLearner: async (uid) => ({ roleId: "builders", displayName: uid }),
    getCareers: async () => [],
    getBucket: () => ({ file: () => ({ save: async () => {}, download: async () => [Buffer.from("%PDF-1.7 x")] }) }),
    today: () => day,
  }));
  const server = app.listen(0);
  t.after(() => server.close());
  const call = async (path, { uid, json, bytes, method, unverified } = {}) => {
    const res = await fetch(`http://localhost:${server.address().port}${path}`, {
      method: method || (json || bytes ? "POST" : "GET"),
      headers: {
        ...(uid ? { "x-uid": uid } : { "x-admin": "1" }),
        ...(unverified ? { "x-unverified": "1" } : {}),
        "content-type": bytes ? "application/pdf" : "application/json",
      },
      body: bytes || (json && JSON.stringify(json)),
    });
    const type = res.headers.get("content-type") || "";
    return { status: res.status, ...(type.includes("json") ? await res.json() : {}) };
  };

  const mentors = [
    { email: "asha@example.com", name: "Asha", meet: "Saturdays 6 pm" },
    { email: "ravi@example.com", name: "Ravi" },
  ];
  const setup = body({ seats: 2, mentors });
  const { tribe: made } = await addTribe(call, setup);
  const base = `/admin/tribes/${made.id}`;
  for (const uid of ["ana", "ben"]) {
    await call("/me/program/apply", { uid, json: { programId: made.programId, why: "I want to build useful things." } });
    await call(`${base}/applications/${uid}`, { json: { decision: "approved" } });
  }
  const send = (uid, week) =>
    call(`/me/program/${made.id}/goals/${week}/file`, { uid, bytes: Buffer.from("%PDF-1.7 x") });
  const approve = (uid, week) =>
    call(`${base}/applications/${uid}/goals/${week}`, { json: { revision: 1, decision: "approved" } });
  day = "2027-01-12";
  for (const uid of ["ana", "ben"]) for (const w of [1, 2]) { await send(uid, w); await approve(uid, w); }

  assert.match((await call(`${base}/assign`, { method: "POST" })).error, /shortlist first/);
  day = "2027-01-16";
  await call(`${base}/shortlist`, { method: "POST" });
  assert.strictEqual((await call(`${base}/assign`, { uid: "asha", method: "POST" })).status, 401);
  const assigned = await call(`${base}/assign`, { method: "POST" });
  assert.deepStrictEqual(assigned.applications.map((a) => a.mentorEmail).sort(), ["asha@example.com", "ravi@example.com"]);
  const set = (uid, mentorEmail) => call(`${base}/applications/${uid}/mentor`, { json: { mentorEmail } });
  assert.match((await set("ana", "stranger@example.com")).error, /not part of this tribe/);
  await set("ana", "asha@example.com");
  await set("ben", "ravi@example.com");

  const home = await call("/me/mentor", { uid: "asha" });
  assert.deepStrictEqual(home.tribes[0].students.map((s) => s.uid), ["ana"]);
  const [ana] = home.tribes[0].students;
  assert.deepStrictEqual([ana.mobile, ana.why, ana.goals[1].filePath], [undefined, undefined, undefined]);
  assert.strictEqual((await call("/me/mentor", { uid: "asha", unverified: true })).status, 403);
  assert.deepStrictEqual((await call("/me/mentor", { uid: "ana" })).tribes, []);
  assert.deepStrictEqual((await call(`/me/program?id=${made.programId}`, { uid: "ana" })).program.mentor, { name: "Asha", meet: "Saturdays 6 pm" });

  day = "2027-01-19";
  await send("ana", 3);
  const goal = (who, uid, week, patch) =>
    call(`/me/mentor/${made.id}/${uid}/goals/${week}`, { uid: who, json: { revision: 1, decision: "changes", comment: "Test with one more", ...patch } });
  assert.strictEqual((await goal("ravi", "ana", 3)).status, 404);
  assert.strictEqual((await goal("ana", "ana", 3)).status, 404);
  assert.strictEqual((await goal("asha", "ana", 1)).status, 403);
  assert.strictEqual((await goal("asha", "ana", 3, { revision: 7 })).status, 409);
  const reviewed = await goal("asha", "ana", 3);
  assert.deepStrictEqual(
    [reviewed.tribes[0].students[0].goals[3].status, reviewed.tribes[0].students[0].goals[3].reviewedBy],
    ["changes", "asha@example.com"]
  );
  const file = (who) => call(`/me/mentor/${made.id}/ana/goals/3/file`, { uid: who });
  assert.strictEqual((await file("asha")).status, 200);
  assert.strictEqual((await file("ravi")).status, 404);

  // A mentor who leaves loses access at once; the student can be moved to another mentor.
  await call(base, { method: "PUT", json: { ...setup, signupOpen: false, mentors: [mentors[1]], seats: 2 } });
  assert.deepStrictEqual((await call("/me/mentor", { uid: "asha" })).tribes, []);
  assert.strictEqual((await file("asha")).status, 404);
  const left = await call(`${base}/applications`);
  assert.strictEqual(left.applications.find((a) => a.uid === "ana").mentorEmail, null);
  await set("ana", "ravi@example.com");
  assert.strictEqual((await call("/me/mentor", { uid: "ravi" })).tribes[0].students.length, 2);
});

test("recognition needs an approved final goal", () => {
  const mentored = (patch) => approved({ track: "mentored", name: "Ana", ...patch });
  const done = (patch) => mentored({ goals: { 4: { status: "approved" } }, ...patch });
  const id = () => "abc";
  assert.strictEqual(logic.isComplete(mentored()), false);
  assert.strictEqual(logic.isComplete(done({ track: "selfpaced" })), false);
  const input = { name: "  Ana   Rao ", address: "12 Lake Road, Chennai 600001" };
  assert.throws(() => logic.claim(mentored(), input, "2027-02-01", id), /final goal/);
  assert.throws(() => logic.claim(done(), { ...input, address: "x" }, "2027-02-01", id), /address/);
  assert.strictEqual(logic.claim(done(), input, "2027-02-01", id).certificate.name, "Ana Rao");
  const issued = done({ certificate: { id: "abc", name: "Ana Rao" }, address: input.address });
  assert.deepStrictEqual(logic.claim(issued, { ...input, name: "Someone Else" }, "2027-02-02", id), { address: input.address });
  assert.throws(() => logic.claim({ ...issued, goodiesSentAt: "2027-02-02" }, { address: "Another long address" }, "2027-02-03", id), /on the way/);
  assert.throws(() => logic.recognise(mentored(), { admitted: true }, "2027-02-01", id), /final goal/);
  assert.throws(() => logic.recognise(done(), {}, "2027-02-01", id), /Nothing to change/);
  assert.deepStrictEqual(logic.recognise(done({ admittedAt: "2027-01-30" }), { admitted: false }, "2027-02-01", id), { admittedAt: null });
});

test("certificate, public verify, goodies and a gated campus link", async (t) => {
  let day = "2026-12-20";
  const app = express();
  app.use(express.json());
  app.use(createProgramRouter({
    db: fakeDb(),
    requireAdmin: (req, res, next) => (req.headers["x-admin"] ? next() : res.status(401).end()),
    requireStudent: (req, res, next) => {
      const uid = req.headers["x-uid"];
      if (!uid) return res.status(401).end();
      req.student = { uid, email: `${uid}@example.com`, emailVerified: true };
      return next();
    },
    getLearner: async (uid) => ({ roleId: "builders", displayName: uid, mobile: "9000000000" }),
    getCareers: async () => [{ id: "developer", title: "Developer" }],
    getBucket: () => null,
    getCampusLink: async () => "https://chat.whatsapp.com/private",
    today: () => day,
  }));
  const server = app.listen(0);
  t.after(() => server.close());
  const call = async (path, { uid, anon, json, method } = {}) => {
    const res = await fetch(`http://localhost:${server.address().port}${path}`, {
      method: method || (json ? "POST" : "GET"),
      headers: { ...(uid ? { "x-uid": uid } : anon ? {} : { "x-admin": "1" }), "content-type": "application/json" },
      body: json && JSON.stringify(json),
    });
    return { status: res.status, ...(await res.json().catch(() => ({}))) };
  };
  const mentors = [{ email: "asha@example.com", name: "Asha" }];
  const { tribe: made } = await addTribe(call, body({ seats: 2, mentors }));
  const base = `/admin/tribes/${made.id}`;
  for (const uid of ["ana", "ben"]) {
    await call("/me/program/apply", { uid, json: { programId: made.programId, path: "developer", why: "I want to build useful things." } });
    await call(`${base}/applications/${uid}`, { json: { decision: "approved" } });
  }
  const finish = async (week) => {
    await call(`/me/program/${made.id}/goals/${week}`, { uid: "ana", json: { link: "https://a.co/w" } });
    await call(`${base}/applications/ana/goals/${week}`, { json: { revision: 1, decision: "approved" } });
  };
  day = "2027-01-12";
  await finish(1);
  await finish(2);
  day = "2027-01-16";
  await call(`${base}/shortlist`, { method: "POST" });
  await call(`${base}/assign`, { method: "POST" });
  day = "2027-01-26";
  const claim = (uid) => call(`/me/program/${made.id}/certificate`, { uid, json: { name: "Ana Rao", address: "12 Lake Road, Chennai" } });
  assert.match((await claim("ana")).error, /final goal/);
  await finish(3);
  await finish(4);
  const completion = (await call(`/me/program?id=${made.programId}`, { uid: "ana" })).program.completion;
  assert.deepStrictEqual([completion.certificate, completion.admitted], [null, false]);
  assert.match((await claim("ben")).error, /final goal/);

  const claimed = await claim("ana");
  const certId = claimed.program.completion.certificate.id;
  assert.match(certId, /^[a-f0-9]{16}$/);
  assert.deepStrictEqual(claimed.certificates, [{ id: certId, roleId: "builders" }]);
  assert.strictEqual(claimed.campus, null);
  assert.ok(!JSON.stringify(claimed).includes("whatsapp"));

  const verified = await call(`/certificates/${certId}`, { anon: true });
  assert.deepStrictEqual(verified.certificate, {
    id: certId, valid: true, name: "Ana Rao", programTitle: "Spring", roleId: "builders", pathTitle: "Developer", startDate: "2027-01-04", issuedOn: "2027-01-26",
  });
  assert.strictEqual((await call("/certificates/0000000000000000", { anon: true })).status, 404);
  assert.strictEqual((await call("/certificates/not-an-id", { anon: true })).status, 404);

  const set = (uid, json) => call(`${base}/applications/${uid}/recognition`, { json });
  assert.strictEqual((await call(`${base}/applications/ana/recognition`, { uid: "ana", json: { admitted: true } })).status, 401);
  assert.match((await set("ben", { admitted: true })).error, /final goal/);
  const roster = await set("ana", { admitted: true, goodiesSent: true });
  const ana = roster.applications.find((a) => a.uid === "ana");
  assert.deepStrictEqual([ana.completed, ana.mobile, ana.goodiesSentAt, ana.admittedAt], [true, "9000000000", "2027-01-26", "2027-01-26"]);
  const admitted = await call(`/me/program?id=${made.programId}`, { uid: "ana" });
  assert.deepStrictEqual(admitted.campus, { link: "https://chat.whatsapp.com/private" });
  assert.strictEqual((await call(`/me/program?id=${made.programId}`, { uid: "ben" })).campus, null);

  await set("ana", { certificate: "revoke" });
  assert.deepStrictEqual((await call(`/certificates/${certId}`, { anon: true })).certificate, { id: certId, valid: false });
  assert.deepStrictEqual((await call(`/me/program?id=${made.programId}`, { uid: "ana" })).certificates, []);
  await set("ana", { certificate: "restore" });
  await call(`${base}/applications/ana`, { json: { decision: "declined" } });
  assert.strictEqual((await call(`/certificates/${certId}`, { anon: true })).certificate.valid, false);
  assert.strictEqual((await call(`/me/program?id=${made.programId}`, { uid: "ana" })).campus, null);
});

test("each program shows where the student stands, and who is blocking it", () => {
  const programs = [
    { id: "later", startDate: "2027-03-01", endDate: "2027-03-28" },
    { id: "soon", title: "Soon", startDate: "2027-01-04", endDate: "2027-01-31" },
    { id: "past", startDate: "2026-09-07", endDate: "2026-10-04" },
  ];
  const mine = (enrollments, tribes = []) => logic.memberships(enrollments, tribes, programs);
  const see = (programId, roleId, enrollments = [], today = "2026-12-20", tribes = []) =>
    logic.studentState({ programId, roleId, programs, every: mine(enrollments, tribes), today });
  const list = (enrollments = [], today = "2026-12-20", tribes = []) =>
    logic.programList({ roleId: "builders", programs, every: mine(enrollments, tribes), today }).map((p) => [p.id, p.state]);
  assert.deepStrictEqual(list(), [["later", "open"], ["soon", "open"]]);
  assert.deepStrictEqual(list([], "2027-01-05"), [["later", "open"], ["soon", "closed"]]);
  // An application shows whatever the role is now, and blocks the other programs.
  const applied = [{ tribeId: "soon_builders", programId: "soon", roleId: "builders", status: "applied" }];
  assert.deepStrictEqual([see("soon", "hackers", applied).state, see("soon", "hackers", applied).roleId], ["applied", "builders"]);
  assert.deepStrictEqual(see("later", "builders", applied).elsewhere, { roleId: "builders", programId: "soon", title: "Soon" });
  // A tribe made before programs is still listed for its students.
  const old = [{ id: "t1", ...logic.normalizeTribe(body()) }];
  const joined = [{ tribeId: "t1", roleId: "builders", status: "approved" }];
  assert.strictEqual(see("t1", "builders", joined, "2027-01-10", old).state, "enrolled");
  assert.ok(list(joined, "2027-01-10", old).some(([id, state]) => id === "t1" && state === "enrolled"));
  // Approved, but the tribe never opened: it waits, then closes when the program ends.
  const stuck = [{ ...applied[0], status: "approved" }];
  assert.strictEqual(see("soon", "builders", stuck, "2027-01-10").state, "waiting");
  assert.strictEqual(see("soon", "builders", stuck, "2027-02-01").state, "closed");
});

test("a student can change role only while no program holds them", async (t) => {
  const db = fakeDb();
  db.collection("users").doc("ana").write({ collegeId: "c" });
  db.collection("users").doc("new").write({});
  const app = express();
  app.use(express.json());
  app.use(createProgramRouter({
    db,
    requireAdmin: (_req, _res, next) => next(),
    requireStudent: (req, _res, next) => {
      req.student = { uid: req.headers["x-uid"] };
      next();
    },
    getLearner: async (uid) => ({ roleId: (await db.collection("users").doc(uid).get()).data().selectedRole?.id || "" }),
    getCareers: async () => [],
    getBucket: () => null,
    today: () => "2026-12-20",
  }));
  const server = app.listen(0);
  t.after(() => server.close());
  const call = async (path, json, uid = "ana") => {
    const res = await fetch(`http://localhost:${server.address().port}${path}`, {
      method: json ? "POST" : "GET",
      headers: { "x-uid": uid, "content-type": "application/json" },
      body: json && JSON.stringify(json),
    });
    return { status: res.status, ...(await res.json()) };
  };
  const pick = (roleId, uid) => call("/me/role", { roleId }, uid);
  assert.strictEqual((await pick("pilots")).status, 400);
  assert.match((await pick("builders", "new")).error, /profile/);
  assert.strictEqual((await pick("hackers")).selectedRole.key, "I");
  assert.strictEqual((await pick("builders")).selectedRole.name, "Builders");
  const { program } = await call("/admin/programs", { title: "Spring", startDate: "2027-01-04" });
  await call("/me/program/apply", { programId: program.id, why: "I want to build useful things." });
  assert.strictEqual((await pick("hackers")).status, 409);
  assert.strictEqual((await pick("builders")).status, 200);
  assert.strictEqual((await call("/me/programs")).lock.title, "Spring");
});
