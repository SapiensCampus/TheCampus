const test = require("node:test");
const assert = require("node:assert");
const { normalizeNomination, normalizeReview, statusOf } = require("../nominations");

const ok = { roleId: "builders", link: " https://github.com/me ", notes: "I built a thing people use." };

test("accepts a good nomination and trims it", () => {
  assert.deepStrictEqual(normalizeNomination(ok), { roleId: "builders", link: "https://github.com/me", notes: ok.notes });
});

test("refuses bad role, link and notes", () => {
  for (const patch of [
    { roleId: "wizards" },
    { link: "github.com/me" },
    { link: "javascript:alert(1)" },
    { notes: "short" },
    { notes: "x".repeat(501) },
  ]) {
    assert.throws(() => normalizeNomination({ ...ok, ...patch }), (err) => err.status === 400);
  }
});

test("accepts the three review statuses and refuses others", () => {
  for (const status of ["pending", "approved", "rejected"]) assert.deepStrictEqual(normalizeReview({ status }), { status });
  for (const status of ["", "winner", undefined]) assert.throws(() => normalizeReview({ status }), (err) => err.status === 400);
});

test("a nomination without a status counts as pending", () => {
  assert.strictEqual(statusOf({}), "pending");
  assert.strictEqual(statusOf({ status: "approved" }), "approved");
  assert.strictEqual(statusOf({ status: "odd" }), "pending");
});
