const test = require("node:test");
const assert = require("node:assert");
const { normalizeNomination } = require("../nominations");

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
