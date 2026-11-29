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
};
// The campus settings hold a private group link; every other document is missing.
const SECRET = "https://chat.whatsapp.com/private";
const doc = { get: async () => ({ exists: false, data: () => undefined }), set: async () => {} };
const meta = { get: async () => ({ exists: true, data: () => ({ whatsappUrl: SECRET }) }), set: async () => {} };
const question = { id: "q1", data: () => ({ area: "R", title: "t", active: true }) };
const college = { id: "rmk", data: () => ({ name: "R.M.K. Engineering College", active: true }) };
const DOCS = { questions: [question], colleges: [college] };
function collection(name) {
  const self = {
    doc: () => (name === "quizMeta" ? meta : doc),
    get: async () => ({ docs: DOCS[name] || [], empty: !DOCS[name] }),
    where: () => self,
    limit: () => self,
  };
  return self;
}
stub("firebase-admin/auth", { getAuth: () => ({ verifyIdToken: async (t) => TOKENS[t] }) });
stub("firebase-admin/firestore", {
  ...require("firebase-admin/firestore"),
  getFirestore: () => ({ collection }),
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
