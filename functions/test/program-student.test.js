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
  mentors: [{ email: "asha@example.com", name: "Asha", slots: 1 }],
  weeks: [week, week, week, week],
  ...patch,
});
const tribe = (patch) => ({ id: "t1", ...logic.normalizeTribe(body()), ...patch });
const approved = (patch) => ({ tribeId: "t1", status: "approved", track: null, goals: {}, ...patch });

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

  assert.strictEqual((await call("/me/program", { uid: "ana" })).live, false);
  const { tribe: made } = await call("/admin/tribes", { admin: true, json: body() });
  const open = await call("/me/program", { uid: "ana" });
  assert.deepStrictEqual([open.live, open.state, open.tribe.goals.length], [true, "open", 4]);
  assert.strictEqual(open.tribe.mentors, undefined);

  const apply = (uid, extra) => call("/me/program/apply", { uid, json: { tribeId: made.id, path: "developer", why: "I want to build useful things.", ...extra } });
  assert.match((await apply("ana", { why: "hi" })).error, /why/);
  assert.match((await apply("ana", { path: "pilot" })).error, /path/);
  assert.match((await apply("carl")).error, /different role/);
  assert.strictEqual((await apply("ana", { status: "approved" })).state, "applied");
  assert.match((await apply("ana")).error, /already applied/);
  assert.strictEqual((await apply("ben")).state, "applied");
  assert.match((await call(`/me/program/${made.id}/goals/1`, { uid: "ana", json: { link: "https://a.co" } })).error, /not open/);

  assert.strictEqual((await call(`/admin/tribes/${made.id}/applications`, { uid: "ana" })).status, 401);
  const list = await call(`/admin/tribes/${made.id}/applications`, { admin: true });
  assert.deepStrictEqual(list.applications.map((a) => a.uid).sort(), ["ana", "ben"]);
  const decide = (uid, decision) => call(`/admin/tribes/${made.id}/applications/${uid}`, { admin: true, json: { decision } });
  assert.strictEqual((await decide("ana", "approved")).approvedCount, 1);
  assert.strictEqual((await decide("ana", "approved")).approvedCount, 1);
  assert.match((await decide("ben", "approved")).error, /seats are filled/);
  assert.strictEqual((await decide("ben", "declined")).approvedCount, 1);
  assert.strictEqual((await call("/me/program", { uid: "ben" })).state, "declined");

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
