"use strict";

const test = require("node:test");
const assert = require("node:assert");
const http = require("node:http");

function stub(id, exports) {
  const filename = require.resolve(id);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
}

// Fake Auth and Firestore: the token string picks the decoded claims, every document is missing.
const TOKENS = {
  unverified: { uid: "a", email: "sapienscampus@gmail.com", email_verified: false },
  noclaim: { uid: "a", email: "sapienscampus@gmail.com" },
  verified: { uid: "a", email: "sapienscampus@gmail.com", email_verified: true },
  stranger: { uid: "b", email: "stranger@example.com", email_verified: true },
  helper: { uid: "c", email: "helper@example.com", email_verified: true },
  bound: { uid: "bound-user", email: "bound@example.com", email_verified: true },
};
// Stored documents by "collection/id".
const STORED = {
  "admins/helper@example.com": { role: "admin" },
  "inviteCodes/CAMPUS": { label: "Batch", maxLimit: 5, consumption: 2, active: false },
  "inviteCodes/FRIEND": { label: "Invited by Ana", maxLimit: 5, consumption: 1, active: true, ownerUid: "s1", ownerName: "Ana" },
  "inviteCodes/AAA": { label: "Old", maxLimit: 10, consumption: 0, active: true },
  "users/s2": { email: "friend@example.com", inviteCode: "friend" },
  "users/s3": { email: "batch@example.com", inviteCode: "CAMPUS" },
  "users/s1": { email: "Student@Example.com" },
  "users/boss": { email: "sapienscampus@gmail.com" },
  "users/bound-user": { email: "bound@example.com", inviteCode: "AAA" },
  "colleges/rmk": { name: "RMK Engineering College", active: true },
  "departments/cse": { name: "CSE", active: true },
};
const writes = [];
// The campus settings hold a private group link; every other document is missing.
const SECRET = "https://chat.whatsapp.com/private";
const doc = { get: async () => ({ exists: false, data: () => undefined }), set: async () => {} };
const meta = { get: async () => ({ exists: true, data: () => ({ whatsappUrl: SECRET }) }), set: async () => {} };
const question = { id: "q1", data: () => ({ area: "R", title: "t", active: true }) };
const college = { id: "rmk", data: () => ({ name: "R.M.K. Engineering College", active: true }) };
const DOCS = { questions: [question], colleges: [college] };
function collection(name) {
  const self = {
    doc: (id) => {
      if (name === "quizMeta") return meta;
      const data = STORED[`${name}/${id}`];
      const write = async (next = `delete ${name}/${id}`) => writes.push(next);
      if (!data) return { ...doc, id, set: write, delete: () => write() };
      return { id, get: async () => ({ exists: true, data: () => data }), set: write, delete: () => write() };
    },
    get: async () => ({ docs: DOCS[name] || [], empty: !DOCS[name] }),
    where: () => self,
    limit: () => self,
  };
  return self;
}
stub("firebase-admin/auth", { getAuth: () => ({ verifyIdToken: async (t) => TOKENS[t] }) });
stub("firebase-admin/firestore", {
  ...require("firebase-admin/firestore"),
  getFirestore: () => ({
    collection,
    runTransaction: async (fn) =>
      fn({
        get: (target) => target.get(),
        set: (ref, data) => ref.set(data),
        update: (ref, data) => ref.set(data),
      }),
  }),
});

const { api } = require("../index");

test("admin routes need a verified, allowlisted email", async (t) => {
  const server = http.createServer(api).listen(0);
  t.after(() => server.close());
  const status = async (token) => {
    const res = await fetch(`http://localhost:${server.address().port}/api/admin/campus`, {
      headers: { authorization: `Bearer ${token}` },
    });
    return res.status;
  };

  assert.strictEqual(await status("unverified"), 403);
  assert.strictEqual(await status("noclaim"), 403);
  assert.strictEqual(await status("stranger"), 403);
  assert.strictEqual(await status("verified"), 200);

  // The mentor page is gated the same way, through the real sign-in middleware.
  const mentor = await fetch(`http://localhost:${server.address().port}/api/me/mentor`, {
    headers: { authorization: "Bearer unverified" },
  });
  assert.strictEqual(mentor.status, 403);
});

test("a plain admin cannot delete or create programs and invites, and may change only an invite limit", async (t) => {
  const server = http.createServer(api).listen(0);
  t.after(() => server.close());
  const call = (token, method, path, body) =>
    fetch(`http://localhost:${server.address().port}/api/admin${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body && JSON.stringify(body),
    });

  assert.strictEqual((await (await call("helper", "GET", "/me")).json()).role, "admin");
  assert.strictEqual((await (await call("verified", "GET", "/me")).json()).role, "superadmin");

  for (const [method, path] of [
    ["DELETE", "/questions/q1"],
    ["DELETE", "/invites/CAMPUS"],
    ["POST", "/questions/batch-delete"],
    ["POST", "/invites"],
    ["POST", "/Invites/"],
    ["POST", "/programs"],
    ["POST", "/users/s1/access"],
  ]) {
    assert.strictEqual((await call("helper", method, path, {})).status, 403, `${method} ${path}`);
  }
  assert.strictEqual(writes.length, 0);
  assert.strictEqual((await call("verified", "DELETE", "/invites/CAMPUS")).status, 200);
  writes.length = 0;

  const changed = await call("helper", "PUT", "/invites/CAMPUS", { maxLimit: 9, active: true, label: "x", consumption: 0 });
  assert.strictEqual(changed.status, 200);
  const { label, maxLimit, consumption, active } = writes[0];
  assert.deepStrictEqual({ label, maxLimit, consumption, active }, { label: "Batch", maxLimit: 9, consumption: 2, active: false });
});

test("a superadmin switches a user between admin and member", async (t) => {
  const server = http.createServer(api).listen(0);
  t.after(() => server.close());
  const set = async (uid, access) =>
    (
      await fetch(`http://localhost:${server.address().port}/api/admin/users/${uid}/access`, {
        method: "POST",
        headers: { authorization: "Bearer verified", "content-type": "application/json" },
        body: JSON.stringify({ access }),
      })
    ).status;

  writes.length = 0;
  assert.strictEqual(await set("s1", "superadmin"), 400);
  assert.strictEqual(await set("boss", "member"), 400);
  assert.strictEqual(await set("nobody", "admin"), 404);
  assert.strictEqual(writes.length, 0);

  assert.strictEqual(await set("s1", "admin"), 200);
  assert.strictEqual(writes[0].email, "student@example.com");
  assert.strictEqual(writes[0].role, "admin");
  assert.strictEqual(await set("s1", "member"), 200);
  assert.strictEqual(writes[1], "delete admins/student@example.com");
});

test("admin cannot add the same college twice", async (t) => {
  const server = http.createServer(api).listen(0);
  t.after(() => server.close());
  const add = async (name) => {
    const res = await fetch(`http://localhost:${server.address().port}/api/admin/colleges`, {
      method: "POST",
      headers: { authorization: "Bearer verified", "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    return res.status;
  };

  assert.strictEqual(await add("rmk engineering college"), 409);
  assert.strictEqual(await add("  RMK Engineering College "), 409);
  assert.strictEqual(await add("RMD Engineering College"), 201);
});

test("public endpoints never send the campus group link", async (t) => {
  const server = http.createServer(api).listen(0);
  t.after(() => server.close());
  for (const path of ["/api/questions", "/api/colleges"]) {
    const res = await fetch(`http://localhost:${server.address().port}${path}`);
    const text = await res.text();
    assert.strictEqual(res.status, 200, `${path}: ${text}`);
    assert.ok(!text.includes(SECRET) && !text.includes("whatsappUrl"), path);
  }
});

test("a typed college reuses a same-named entry, else is added hidden and pending", async (t) => {
  const server = http.createServer(api).listen(0);
  t.after(() => server.close());
  const save = (collegeId) =>
    fetch(`http://localhost:${server.address().port}/api/me/profile`, {
      method: "POST",
      headers: { authorization: "Bearer stranger", "content-type": "application/json" },
      body: JSON.stringify({ inviteCode: "CAMPUS", collegeId, departmentId: "cse", passoutYear: 2028, mobile: "9876543210" }),
    });

  writes.length = 0;
  await save("new:r.m.k. engineering college");
  assert.strictEqual(writes.length, 0);
  // The fake department is missing, so the save stops after the college is added.
  await save("new:  New   Valley College ");
  const added = writes.find((w) => w.name === "New Valley College");
  assert.deepStrictEqual([added?.id, added?.active, added?.pending], ["new-valley-college", false, true]);
  assert.strictEqual((await save("new:ab")).status, 400);
});

test("a plain admin may switch a student's own invite code off, but not a campus code", async (t) => {
  const server = http.createServer(api).listen(0);
  t.after(() => server.close());
  const put = (code, body) =>
    fetch(`http://localhost:${server.address().port}/api/admin/invites/${code}`, {
      method: "PUT",
      headers: { authorization: "Bearer helper", "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  writes.length = 0;
  assert.strictEqual((await put("FRIEND", { active: false, maxLimit: 7, label: "x" })).status, 200);
  assert.deepStrictEqual([writes[0].active, writes[0].maxLimit, writes[0].label], [false, 7, "Invited by Ana"]);
  assert.strictEqual((await put("CAMPUS", { active: true, maxLimit: 5 })).status, 200);
  assert.strictEqual(writes[1].active, false);
});

test("admins see who invited each user: the student who owns the code, else the campus code", async (t) => {
  const server = http.createServer(api).listen(0);
  t.after(() => server.close());
  const invitedBy = async (uid) =>
    (
      await (
        await fetch(`http://localhost:${server.address().port}/api/admin/users/${uid}`, { headers: { authorization: "Bearer helper" } })
      ).json()
    ).user.invitedBy;

  assert.strictEqual(await invitedBy("s2"), "Ana");
  assert.strictEqual(await invitedBy("s3"), "Code CAMPUS (Batch)");
  assert.strictEqual(await invitedBy("s1"), "");
});

test("a completed user cannot re-bind to a different invite code (TC-02)", async (t) => {
  const server = http.createServer(api).listen(0);
  t.after(() => server.close());
  const res = await fetch(`http://localhost:${server.address().port}/api/me/profile`, {
    method: "POST",
    headers: { authorization: "Bearer bound", "content-type": "application/json" },
    body: JSON.stringify({ inviteCode: "BBB", collegeId: "rmk", departmentId: "cse", passoutYear: 2028, mobile: "9876543210" }),
  });
  assert.strictEqual(res.status, 409);
  const body = await res.json();
  assert.strictEqual(body.code, "invite_bound");
  // BBB was never consumed: it doesn't even exist in the store, so no write occurred.
  assert.strictEqual(writes.filter((w) => w.code === "BBB").length, 0);
});
