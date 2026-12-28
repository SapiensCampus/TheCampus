const test = require("node:test");
const assert = require("node:assert");
const { approveCollege } = require("../colleges");
const { fakeDb } = require("./fake-db");

async function setup() {
  const db = fakeDb();
  const put = (path, data) => db.collection(path.split("/")[0]).doc(path.split("/")[1]).set(data);
  await put("colleges/easwari", { name: "Easwari", active: false, pending: true });
  await put("colleges/eawari-college", { name: "Eawari College", active: false, pending: true });
  await put("users/s1", { collegeId: "easwari", collegeName: "Easwari" });
  await put("users/s2", { collegeId: "eawari-college", collegeName: "Eawari College" });
  await put("enrollments/e2", { collegeId: "eawari-college" });
  await put("votes/v2", { collegeName: "Eawari College" });
  await put("nominations/n2", { collegeName: "Eawari College" });
  const read = async (path) => (await db.collection(path.split("/")[0]).doc(path.split("/")[1]).get()).data();
  const approve = (id, name) => approveCollege({ db, id, name, stamp: () => "now" });
  return { read, approve };
}

test("a corrected name is listed, and a second spelling merges into it", async () => {
  const { read, approve } = await setup();
  await approve("easwari", " Easwari  Engineering College ");
  assert.deepStrictEqual(await read("colleges/easwari"), { name: "Easwari Engineering College", active: true, pending: false, updatedAt: "now" });
  assert.strictEqual((await read("users/s1")).collegeName, "Easwari Engineering College");

  await approve("eawari-college", "easwari engineering college");
  assert.strictEqual(await read("colleges/eawari-college"), undefined);
  assert.deepStrictEqual(await read("users/s2"), { collegeId: "easwari", collegeName: "Easwari Engineering College" });
  assert.strictEqual((await read("enrollments/e2")).collegeId, "easwari");
  assert.strictEqual((await read("votes/v2")).collegeName, "Easwari Engineering College");
  assert.strictEqual((await read("nominations/n2")).collegeName, "Easwari Engineering College");
});

test("refuses a short name and an entry that is not waiting for review", async () => {
  const { approve } = await setup();
  await assert.rejects(approve("easwari", "ab"), (err) => err.status === 400);
  await approve("easwari", "Easwari Engineering College");
  await assert.rejects(approve("easwari", "Other College"), (err) => err.status === 409);
});
