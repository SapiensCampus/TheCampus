"use strict";

const test = require("node:test");
const assert = require("node:assert");
const express = require("express");
const logic = require("../program/logic");
const { normalizeTribe, signupBlockers } = logic;
const { createProgramRouter } = require("../program/routes");
const { fakeDb } = require("./fake-db");

const week = { goal: "Ship a page", passCriteria: "The link opens" };
const ready = (patch = {}) => ({
  roleId: "builders",
  startDate: "2027-01-04",
  seats: 5,
  mentors: [{ email: "Asha@Example.com", name: "Asha" }],
  weeks: [week, week, week, week],
  ...patch,
});

test("drafts may be incomplete and get a day 12 deadline", () => {
  const tribe = normalizeTribe({ roleId: "hackers", startDate: "2027-01-25" });
  assert.strictEqual(tribe.week2Deadline, "2027-02-05");
  assert.strictEqual(tribe.weeks.length, 4);
  assert.strictEqual(tribe.signupOpen, false);
});

test("bad input is refused", () => {
  const bad = [
    [{ roleId: "wizards" }, /role/i],
    [{ startDate: "2027-02-30" }, /start date/i],
    [{ week2Deadline: "2027-01-19" }, /deadline/i],
    [{ seats: 1.5 }, /Seats/],
    [{ mentors: [{ email: "x", name: "X" }] }, /email/i],
    [{ mentors: [{ email: "a@b.co", name: "A" }, { email: "A@b.co", name: "A" }] }, /twice/],
    [{ weeks: [{ items: [{ title: "x", url: "javascript:alert(1)" }] }] }, /https/],
  ];
  for (const [patch, message] of bad) assert.throws(() => normalizeTribe(ready(patch)), message);
});

test("lessons saved by the old roadmaps are dropped, links stay", () => {
  const items = [{ title: "Old lesson", lessonId: "builders-v2-01", version: 2 }, { title: "Read", url: "https://example.com" }];
  const saved = normalizeTribe(ready({ weeks: [{ ...week, items }] }));
  assert.deepStrictEqual(saved.weeks[0].items, [{ title: "Read", url: "https://example.com/" }]);
});

test("counters come from the stored tribe and seats cannot drop below approvals", () => {
  const existing = { ...normalizeTribe(ready()), approvedCount: 3 };
  const next = normalizeTribe(ready({ roleId: "hackers", approvedCount: 0 }), existing);
  assert.strictEqual(next.approvedCount, 3);
  assert.strictEqual(next.roleId, "builders");
  assert.throws(() => normalizeTribe(ready({ seats: 2 }), existing), /already approved/);
});

test("opening a tribe needs full weeks and a seat", () => {
  assert.deepStrictEqual(signupBlockers(normalizeTribe(ready())), []);
  const blocked = signupBlockers(normalizeTribe(ready({ seats: 0, weeks: [week] })));
  assert.strictEqual(blocked.length, 4);
  // Seats and mentors are independent: a tribe can open with no mentor listed yet.
  assert.deepStrictEqual(signupBlockers(normalizeTribe(ready({ seats: 40, mentors: [] }))), []);
});

test("programs hold one tribe per role, share dates and adopt older tribes", async (t) => {
  const app = express();
  app.use(express.json());
  const requireAdmin = (req, res, next) => (req.headers.authorization ? next() : res.status(401).end());
  const db = fakeDb();
  app.use(createProgramRouter({ db, requireAdmin, requireStudent: requireAdmin }));
  const server = app.listen(0);
  t.after(() => server.close());
  const call = async (method, path, body, auth = true) => {
    const res = await fetch(`http://localhost:${server.address().port}${path}`, {
      method,
      headers: { "content-type": "application/json", ...(auth ? { authorization: "x" } : {}) },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, ...(await res.json().catch(() => ({}))) };
  };
  const spring = { title: "Spring 2027", startDate: "2027-01-04" };

  assert.strictEqual((await call("GET", "/admin/programs", null, false)).status, 401);
  assert.match((await call("POST", "/admin/programs", { ...spring, title: "a" })).error, /title/);
  assert.match((await call("POST", "/admin/programs", { ...spring, endDate: "2027-01-20" })).error, /2027-01-31/);
  const { program } = await call("POST", "/admin/programs", spring);
  assert.strictEqual(program.endDate, "2027-01-31");
  const add = (id, body) => call("POST", `/admin/programs/${id}/tribes`, body);

  // The program sets the dates, whatever the tribe form sends.
  const draft = await add(program.id, ready({ weeks: [], startDate: "2030-01-01", programId: "other" }));
  assert.deepStrictEqual(
    [draft.tribe.programId, draft.tribe.programTitle, draft.tribe.startDate, draft.tribe.endDate],
    [program.id, "Spring 2027", "2027-01-04", "2027-01-31"]
  );
  assert.match((await add(program.id, ready())).error, /already has a tribe/);
  assert.strictEqual((await add("missing", ready())).status, 404);

  const url = `/admin/tribes/${draft.tribe.id}`;
  const early = await call("PUT", url, ready({ weeks: [], signupOpen: true }));
  assert.match(early.error, /Week 1/);
  const opened = await call("PUT", url, ready({ signupOpen: true, startDate: "2030-01-01", programId: "other" }));
  assert.deepStrictEqual([opened.tribe.startDate, opened.tribe.programId], ["2027-01-04", program.id]);
  const later = (await call("POST", "/admin/programs", { title: "Summer 2027", startDate: "2027-05-03" })).program;
  // Each program has its own tribe, so the next one can open while this one runs.
  assert.strictEqual((await add(later.id, ready({ signupOpen: true }))).tribe.id, `${later.id}_builders`);
  assert.strictEqual((await call("PUT", "/admin/tribes/missing", ready())).status, 404);

  // Moving a program moves its tribes, and the week 2 deadline stays the same number of days in.
  await call("PUT", `/admin/programs/${program.id}`, { title: "Late spring", startDate: "2027-02-01", endDate: "2027-03-07" });
  let list = await call("GET", "/admin/programs");
  const moved = list.programs.find((p) => p.id === program.id).tribes[0];
  assert.deepStrictEqual(
    [moved.programTitle, moved.startDate, moved.week2Deadline, moved.endDate, moved.signupOpen, moved.mentors.length],
    ["Late spring", "2027-02-01", "2027-02-12", "2027-03-07", true, 1]
  );

  // A tribe saved before programs existed can be moved in, keeping its students.
  const old = { ...normalizeTribe(ready({ roleId: "hackers", startDate: "2026-12-06" })), approvedCount: 1 };
  delete old.programId;
  delete old.endDate;
  db.collection("tribes").doc("old1").write(old);
  list = await call("GET", "/admin/programs");
  assert.deepStrictEqual(list.loose.map((x) => x.id), ["old1"]);
  const pending = db.collection("enrollments").doc("a1");
  pending.write({ uid: "a", tribeId: `${program.id}_hackers`, status: "applied" });
  assert.match((await add(program.id, { adopt: "old1" })).error, /already applied/);

  // The list counts what the admin still has to act on.
  const goal = db.collection("enrollments").doc("b1");
  goal.write({ uid: "b", tribeId: moved.id, status: "approved", goals: { 1: { status: "pending" }, 2: { status: "approved" } } });
  const counted = (await call("GET", "/admin/programs")).programs.find((p) => p.id === program.id);
  assert.deepStrictEqual([counted.waiting, counted.tribes.find((t) => t.id === moved.id).toReview], [0, 1]);
  pending.merge({ programId: program.id });
  assert.strictEqual((await call("GET", "/admin/programs")).programs.find((p) => p.id === program.id).waiting, 1);
  goal.merge({ tribeId: "elsewhere" });
  pending.merge({ tribeId: "elsewhere", programId: "elsewhere" });
  const adopted = await add(program.id, { adopt: "old1" });
  assert.deepStrictEqual(
    [adopted.tribe.programId, adopted.tribe.startDate, adopted.tribe.week2Deadline, adopted.tribe.approvedCount],
    [program.id, "2027-02-01", "2027-02-12", 1]
  );
  assert.match((await add(later.id, { adopt: "old1" })).error, /can’t be moved/);
  assert.deepStrictEqual((await call("GET", "/admin/programs")).loose, []);
});

test("program wording keeps only complete FAQ entries and caps the count", () => {
  const program = logic.normalizeProgram({
    title: "Jan batch",
    startDate: "2027-01-04",
    name: "  MentorSapiens ",
    faq: [{ q: "Cost?", a: "Free." }, { q: "Half", a: "" }, null],
  });
  assert.deepStrictEqual([program.name, program.tagline, program.faq], ["MentorSapiens", "", [{ q: "Cost?", a: "Free." }]]);
  assert.deepStrictEqual(logic.normalizeWording(undefined), { name: "", tagline: "", faq: [] });
  assert.throws(() => logic.normalizeWording({ faq: Array(11).fill({ q: "q", a: "a" }) }), /10 questions/);
});

test("application form questions validate answers", () => {
  const logic = require("../program/logic");
  const qs = logic.normalizeQuestions([
    { label: "Name a project", type: "short", required: true },
    { label: "Tools", type: "many", options: ["a", "b"] },
  ]);
  assert.throws(() => logic.normalizeQuestions([{ label: "x", type: "one", options: ["a"] }]));
  assert.throws(() => logic.normalizeAnswers(qs, {}));
  assert.deepEqual(logic.normalizeAnswers(qs, { [qs[0].id]: "Hi", [qs[1].id]: ["a", "zzz"] }), { [qs[0].id]: "Hi", [qs[1].id]: ["a"] });
});
