const test = require("node:test");
const assert = require("node:assert");
const { DEFAULT_WINDOW, createVoting, normalizeNominee, normalizeWindow, phaseAt, imageUrl } = require("../voting");
const { fakeDb } = require("./fake-db");

const OPEN = Date.parse(DEFAULT_WINDOW.opensAt);
const CLOSE = Date.parse(DEFAULT_WINDOW.closesAt);
const person = (name, roleId = "builders", patch = {}) => ({
  roleId, name, linkedin: `https://www.linkedin.com/in/${name.toLowerCase()}`, img: "", about: "", ...patch,
});
async function setup(at = OPEN) {
  const time = { at };
  const db = fakeDb();
  const voting = createVoting({ db, clock: () => time.at, stamp: () => "now" });
  await voting.importNominees([person("Asha"), person("Bala"), person("Chitra", "leaders")]);
  const { nominees } = await voting.ballot("x");
  return { db, time, voting, id: (name) => nominees.find((n) => n.name === name).id };
}

test("voting runs from 5 PM on 27 Dec to 5 PM on 28 Dec, Indian time", () => {
  assert.strictEqual(new Date(OPEN).toISOString(), "2026-12-27T11:30:00.000Z");
  assert.strictEqual(phaseAt(DEFAULT_WINDOW, OPEN - 1), "before");
  assert.strictEqual(phaseAt(DEFAULT_WINDOW, OPEN), "open");
  assert.strictEqual(phaseAt(DEFAULT_WINDOW, CLOSE - 1), "open");
  assert.strictEqual(phaseAt(DEFAULT_WINDOW, CLOSE), "closed");
});

test("a student gets one vote in each category", async () => {
  const { voting, id } = await setup();
  await voting.castVote({ uid: "s1" }, id("Asha"));
  await voting.castVote({ uid: "s1" }, id("Chitra"));
  for (const name of ["Asha", "Bala", "Chitra"]) {
    await assert.rejects(voting.castVote({ uid: "s1" }, id(name)), (e) => e.code === "already_voted" && e.status === 409);
  }
  await voting.castVote({ uid: "s2" }, id("Chitra"));
  assert.deepStrictEqual((await voting.ballot("s1")).votes, [
    { roleId: "builders", nomineeId: id("Asha") },
    { roleId: "leaders", nomineeId: id("Chitra") },
  ]);
  assert.deepStrictEqual((await voting.ballot("s3")).votes, []);
  const results = await voting.results();
  assert.strictEqual(results.total, 3);
  assert.deepStrictEqual(results.nominees.map((n) => n.votes), [1, 0, 2]);
});

test("a vote from when there was one in total still counts, in its own category only", async () => {
  const { db, voting, id } = await setup();
  await db.collection("votes").doc("2026_s1").set({ uid: "s1", year: 2026, roleId: "builders", nomineeId: id("Asha") });
  await assert.rejects(voting.castVote({ uid: "s1" }, id("Bala")), (e) => e.code === "already_voted");
  await voting.castVote({ uid: "s1" }, id("Chitra"));
  assert.deepStrictEqual((await voting.ballot("s1")).votes.map((v) => v.roleId), ["builders", "leaders"]);
  assert.strictEqual((await voting.results()).total, 2);
});

test("refuses votes outside the window and for unknown nominees", async () => {
  const { time, voting, id } = await setup(OPEN - 1);
  await assert.rejects(voting.castVote({ uid: "s1" }, id("Asha")), (e) => e.code === "voting_before");
  time.at = CLOSE;
  await assert.rejects(voting.castVote({ uid: "s1" }, id("Asha")), (e) => e.code === "voting_closed");
  time.at = OPEN;
  await assert.rejects(voting.castVote({ uid: "s1" }, "nobody"), (e) => e.status === 404);
  assert.throws(() => voting.castVote({ uid: "s1" }, "a/b"), (e) => e.status === 400);
});

test("students never see vote counts", async () => {
  const { voting, id } = await setup();
  await voting.castVote({ uid: "s1" }, id("Asha"));
  assert.ok((await voting.ballot("s2")).nominees.every((n) => !("votes" in n)));
});

test("importing again keeps votes, and hides people taken off the sheet", async () => {
  const { voting, id } = await setup();
  await voting.castVote({ uid: "s1" }, id("Asha"));
  // Asha's name is corrected, Bala's link is corrected, Chitra is gone
  const result = await voting.importNominees([
    person("Asha K", "builders", { linkedin: "https://www.linkedin.com/in/asha" }),
    person("Bala", "builders", { linkedin: "https://www.linkedin.com/in/bala-new" }),
  ]);
  assert.deepStrictEqual(result, { saved: 2, hidden: 1 });
  const { nominees } = await voting.ballot("s2");
  assert.deepStrictEqual(nominees.map((n) => [n.id, n.name]), [[id("Asha"), "Asha K"], [id("Bala"), "Bala"]]);
  assert.strictEqual((await voting.results()).nominees.find((n) => n.id === id("Asha")).votes, 1);
  await assert.rejects(voting.castVote({ uid: "s2" }, id("Chitra")), (e) => e.status === 404);
});

test("refuses bad rows and the same person twice in a category", async () => {
  for (const patch of [
    { roleId: "wizards" }, { name: "" }, { linkedin: "" }, { linkedin: "https://notlinkedin.com/in/a" },
    { linkedin: "http://linkedin.com/in/a" }, { img: "javascript:alert(1)" }, { img: "https://drive.google.com/drive/my-drive" },
  ]) {
    assert.throws(() => normalizeNominee({ ...person("Asha"), ...patch }, 3), (e) => e.status === 400 && e.message.startsWith("Row 3:"));
  }
  const { voting } = await setup();
  await assert.rejects(voting.importNominees([person("Asha"), person("asha ")]), /twice/);
  await voting.importNominees([person("Asha"), person("Asha", "leaders")]);
});

test("Google Drive links become picture links", () => {
  const picture = "https://drive.google.com/thumbnail?id=abc-1_2&sz=w1000";
  assert.strictEqual(imageUrl("https://drive.google.com/file/d/abc-1_2/view?usp=sharing"), picture);
  assert.strictEqual(imageUrl("https://drive.google.com/open?id=abc-1_2"), picture);
  assert.strictEqual(imageUrl("https://example.com/a.png"), "https://example.com/a.png");
});

test("the team can move the times, but not close before opening", async () => {
  const { voting } = await setup();
  assert.throws(() => normalizeWindow({ opensAt: DEFAULT_WINDOW.closesAt, closesAt: DEFAULT_WINDOW.opensAt }), (e) => e.status === 400);
  await voting.saveWindow({ opensAt: DEFAULT_WINDOW.opensAt, closesAt: "2026-12-29T17:00:00+05:30" });
  assert.strictEqual((await voting.getWindow()).closesAt, "2026-12-29T11:30:00.000Z");
});

test("one nominee can be added, changed, taken off and put back, and keeps their votes", async () => {
  const { voting, id } = await setup();
  const asha = id("Asha");
  await voting.castVote({ uid: "s1" }, asha);
  const row = async (which) => (await voting.results()).nominees.find((n) => n.id === which);

  await voting.saveNominee(asha, person("Asha K", "builders", { about: "New" }));
  assert.deepStrictEqual([(await row(asha)).name, (await row(asha)).about, (await row(asha)).votes], ["Asha K", "New", 1]);
  await assert.rejects(voting.saveNominee(asha, person("Asha K", "leaders")), /already has votes/);
  await voting.saveNominee(id("Bala"), person("Bala", "leaders"));
  assert.strictEqual((await row(id("Bala"))).roleId, "leaders");

  await voting.removeNominee(asha);
  assert.ok(!(await voting.ballot("s2")).nominees.some((n) => n.id === asha));
  assert.strictEqual((await voting.saveNominee("", person("Asha K"))).id, asha);
  assert.deepStrictEqual([(await row(asha)).active, (await row(asha)).votes], [true, 1]);

  const added = await voting.saveNominee("", person("Dev"));
  assert.strictEqual((await voting.ballot("s2")).nominees.at(-1).id, added.id);
  await assert.rejects(voting.saveNominee("", person("dev ")), (e) => e.status === 409);
  await assert.rejects(voting.saveNominee("", person("")), (e) => e.message === "Add a name of up to 80 characters");
  await assert.rejects(voting.saveNominee("nobody", person("Eva")), (e) => e.status === 404);
  await assert.rejects(voting.removeNominee("nobody"), (e) => e.status === 404);
});

test("the ballot's nominees are read once a minute, and again after an edit", async () => {
  const { db, time, voting, id } = await setup();
  const asha = id("Asha");
  const about = async () => (await voting.ballot("s1")).nominees.find((n) => n.id === asha)?.about;
  await db.collection("nominees").doc(asha).set({ about: "New" }, { merge: true }); // as another instance would
  assert.strictEqual(await about(), "");
  time.at += 60_000;
  assert.strictEqual(await about(), "New");
  await voting.importNominees([person("Bala")]);
  assert.strictEqual(await about(), undefined);
});
