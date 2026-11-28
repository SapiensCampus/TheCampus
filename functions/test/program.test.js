"use strict";

const test = require("node:test");
const assert = require("node:assert");
const express = require("express");
const { normalizeTribe, signupBlockers } = require("../program/logic");
const { createProgramRouter } = require("../program/routes");
const { fakeDb } = require("./fake-db");

const week = { goal: "Ship a page", passCriteria: "The link opens" };
const ready = (patch = {}) => ({
  roleId: "builders",
  startDate: "2027-01-04",
  seats: 5,
  mentors: [{ email: "Asha@Example.com", name: "Asha", slots: 5 }],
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
    [{ mentors: [{ email: "x", name: "X", slots: 1 }] }, /email/i],
    [{ mentors: [{ email: "a@b.co", name: "A", slots: 1 }, { email: "A@b.co", name: "A", slots: 1 }] }, /twice/],
    [{ weeks: [{ items: [{ title: "x", url: "javascript:alert(1)" }] }] }, /https/],
  ];
  for (const [patch, message] of bad) assert.throws(() => normalizeTribe(ready(patch)), message);
});

test("counters come from the stored tribe and seats cannot drop below approvals", () => {
  const existing = { ...normalizeTribe(ready()), approvedCount: 3 };
  const next = normalizeTribe(ready({ roleId: "hackers", approvedCount: 0 }), existing);
  assert.strictEqual(next.approvedCount, 3);
  assert.strictEqual(next.roleId, "builders");
  assert.throws(() => normalizeTribe(ready({ seats: 2 }), existing), /already approved/);
});

test("signup needs full weeks, enough mentor slots and no other open tribe", () => {
  assert.deepStrictEqual(signupBlockers(normalizeTribe(ready())), []);
  const blocked = signupBlockers(normalizeTribe(ready({ seats: 6, weeks: [week] })), [{ signupOpen: true }]);
  assert.strictEqual(blocked.length, 5);
});

test("admin saves, lists and opens one tribe per role", async (t) => {
  const app = express();
  app.use(express.json());
  const requireAdmin = (req, res, next) => (req.headers.authorization ? next() : res.status(401).end());
  app.use(createProgramRouter({ db: fakeDb(), requireAdmin, requireStudent: requireAdmin }));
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

  assert.strictEqual((await call("GET", "/admin/tribes", null, false)).status, 401);
  const draft = await call("POST", "/admin/tribes", ready({ weeks: [] }));
  assert.strictEqual(draft.status, 200);
  const early = await call("PUT", `/admin/tribes/${draft.tribe.id}`, ready({ weeks: [], signupOpen: true }));
  assert.strictEqual(early.status, 400);
  assert.match(early.error, /Week 1/);
  assert.strictEqual((await call("PUT", `/admin/tribes/${draft.tribe.id}`, ready({ signupOpen: true }))).status, 200);
  const second = await call("POST", "/admin/tribes", ready({ signupOpen: true }));
  assert.match(second.error, /already open/);
  assert.strictEqual((await call("PUT", "/admin/tribes/missing", ready())).status, 404);
  const list = await call("GET", "/admin/tribes");
  assert.strictEqual(list.tribes.length, 1);
  assert.deepStrictEqual(list.tribes[0].mentorEmails, ["asha@example.com"]);
});
