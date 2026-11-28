"use strict";

const express = require("express");
const { FieldValue } = require("firebase-admin/firestore");
const { ProgramError, normalizeTribe, signupBlockers } = require("./logic");

function view(id, data) {
  const { createdAt: _c, updatedAt: _u, ...tribe } = data;
  return { id, ...tribe };
}

function createProgramRouter({ db, requireAdmin }) {
  const router = express.Router();
  const tribes = db.collection("tribes");

  const handle = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof ProgramError) return res.status(err.status).json({ ok: false, error: err.message });
      console.error("program request failed", err?.message);
      return res.status(500).json({ ok: false, error: "Something went wrong. Nothing was saved." });
    }
  };

  /** Create when `id` is empty, otherwise update. */
  function save(id, body) {
    return db.runTransaction(async (tx) => {
      const ref = id ? tribes.doc(id) : tribes.doc();
      let existing = null;
      if (id) {
        const snap = await tx.get(ref);
        if (!snap.exists) throw new ProgramError(404, "Tribe not found.");
        existing = snap.data();
      }
      const tribe = normalizeTribe(body, existing);
      if (tribe.signupOpen) {
        const sameRole = await tx.get(tribes.where("roleId", "==", tribe.roleId));
        const others = sameRole.docs.filter((d) => d.id !== ref.id).map((d) => d.data());
        const blockers = signupBlockers(tribe, others);
        if (blockers.length) throw new ProgramError(400, `Signup can’t open yet, so nothing was saved. ${blockers.join(" ")}`);
      }
      tx.set(ref, {
        ...tribe,
        createdAt: existing?.createdAt || FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return view(ref.id, tribe);
    });
  }

  router.get("/admin/tribes", requireAdmin, handle(async (_req, res) => {
    const snap = await tribes.get();
    const list = snap.docs.map((d) => view(d.id, d.data())).sort((a, b) => b.startDate.localeCompare(a.startDate));
    res.json({ ok: true, tribes: list });
  }));

  router.post("/admin/tribes", requireAdmin, handle(async (req, res) => {
    res.json({ ok: true, tribe: await save("", req.body || {}) });
  }));

  router.put("/admin/tribes/:id", requireAdmin, handle(async (req, res) => {
    res.json({ ok: true, tribe: await save(String(req.params.id), req.body || {}) });
  }));

  return router;
}

module.exports = { createProgramRouter };
