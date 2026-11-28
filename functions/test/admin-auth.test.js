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
const doc = { get: async () => ({ exists: false, data: () => undefined }), set: async () => {} };
stub("firebase-admin/auth", { getAuth: () => ({ verifyIdToken: async (t) => TOKENS[t] }) });
stub("firebase-admin/firestore", {
  ...require("firebase-admin/firestore"),
  getFirestore: () => ({ collection: () => ({ doc: () => doc }) }),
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
});
