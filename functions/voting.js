"use strict";

const express = require("express");
const { AWARD_ROLES, AWARD_YEAR } = require("./nominations");

/** When voting runs unless the team saves other times in the admin console: 27 Dec 2026, 5 PM to 28 Dec, 5 PM (IST). */
const DEFAULT_WINDOW = { opensAt: "2026-12-27T17:00:00+05:30", closesAt: "2026-12-28T17:00:00+05:30" };
const MAX_NOMINEES = 200;
/** How long one server instance reuses the ballot's nominees. */
const BALLOT_MS = 60_000;

const refuse = (status, message, code) => Object.assign(new Error(message), { status, code });
const text = (value) => String(value || "").trim();
const key = (value) => text(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && value.length <= 500 ? url : null;
  } catch {
    return null;
  }
}

/** A Google Drive share link opens a page, not a picture; turn it into the picture's own address. */
function imageUrl(value) {
  const url = httpsUrl(value);
  if (!url) return null;
  if (url.hostname !== "drive.google.com") return url.href;
  const id = url.pathname.match(/\/d\/([\w-]+)/)?.[1] || url.searchParams.get("id");
  return id ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1000` : null;
}

/** One nominee, checked. `row` is its place in a pasted sheet, for the error message; leave it out for one from the form. */
function normalizeNominee(input = {}, row = 0) {
  const bad = (message) => refuse(400, row ? `Row ${row}: ${message}` : message[0].toUpperCase() + message.slice(1));
  const roleId = text(input.roleId);
  if (!AWARD_ROLES.includes(roleId)) throw bad("pick one of the six categories");
  const name = text(input.name).replace(/\s+/g, " ");
  if (!name || name.length > 80) throw bad("add a name of up to 80 characters");
  const linkedin = httpsUrl(text(input.linkedin));
  if (!linkedin || !/(^|\.)linkedin\.com$/.test(linkedin.hostname)) throw bad(`${name} needs a full https://linkedin.com link`);
  const img = text(input.img) ? imageUrl(text(input.img)) : "";
  if (img === null) throw bad(`${name}'s image must be an https:// link to a picture or a Google Drive file`);
  return { roleId, name, linkedin: linkedin.href, img, about: text(input.about).slice(0, 160) };
}

function normalizeWindow(input = {}) {
  const opens = new Date(text(input.opensAt));
  const closes = new Date(text(input.closesAt));
  if (Number.isNaN(+opens) || Number.isNaN(+closes)) throw refuse(400, "Pick when voting opens and closes");
  if (closes <= opens) throw refuse(400, "Voting must close after it opens");
  return { opensAt: opens.toISOString(), closesAt: closes.toISOString() };
}

/** "before", "open" or "closed" at `at` (milliseconds). */
function phaseAt(window, at) {
  if (at < Date.parse(window.opensAt)) return "before";
  return at < Date.parse(window.closesAt) ? "open" : "closed";
}

function createVoting({ db, clock = Date.now, stamp }) {
  const NOMINEES = db.collection("nominees");
  const VOTES = db.collection("votes");
  const WINDOW = db.collection("quizMeta").doc("voting");
  // One document per student per category per year, so a second vote in a category has nowhere to go.
  const voteRef = (uid, roleId) => VOTES.doc(`${AWARD_YEAR}_${uid}_${roleId}`);
  // Votes from when a student had one vote in total. Each still counts as their vote in its own category.
  const oldVoteRef = (uid) => VOTES.doc(`${AWARD_YEAR}_${uid}`);
  const windowOf = (snap) => {
    const { opensAt, closesAt } = (snap.exists && snap.data()) || {};
    return opensAt && closesAt ? { opensAt, closesAt } : DEFAULT_WINDOW;
  };
  const getWindow = async () => windowOf(await WINDOW.get());
  const view = (doc) => {
    const { roleId, name, linkedin, img, about, sortOrder, active } = doc.data();
    return { id: doc.id, roleId, name, linkedin, img: img || "", about: about || "", sortOrder: sortOrder || 0, active: active !== false };
  };
  const listNominees = async () => {
    const { docs } = await NOMINEES.where("year", "==", AWARD_YEAR).get();
    return docs.map(view).sort((a, b) => a.sortOrder - b.sortOrder);
  };
  /**
   * The nominees as students see them, read once a minute instead of on every visit to the voting page.
   * An edit clears it here; other instances catch up within the minute. Casting a vote always checks the stored nominee.
   */
  let shown = null;
  const ballotNominees = () => {
    if (!shown || clock() - shown.at >= BALLOT_MS) {
      const fresh = {
        at: clock(),
        list: listNominees().then((all) => all.filter((n) => n.active).map(({ active: _a, sortOrder: _s, ...n }) => n)),
      };
      fresh.list.catch(() => { if (shown === fresh) shown = null; }); // a failed read is not kept
      shown = fresh;
    }
    return shown.list;
  };
  /** Runs a change to the nominees, then drops the kept list. */
  const changeNominees = async (change) => {
    const result = await db.runTransaction(change);
    shown = null;
    return result;
  };
  /** The student's votes this year, at most one per category. */
  const listVotes = async (uid) => {
    const { docs } = await VOTES.where("uid", "==", uid).get();
    return docs
      .map((d) => d.data())
      .filter((v) => v.year === AWARD_YEAR)
      .map(({ roleId, nomineeId }) => ({ roleId, nomineeId }));
  };

  return {
    getWindow,

    async saveWindow(input) {
      const window = normalizeWindow(input);
      await WINDOW.set({ ...window, updatedAt: stamp() });
      return window;
    },

    async ballot(uid) {
      const [window, nominees, votes] = await Promise.all([getWindow(), ballotNominees(), listVotes(uid)]);
      return {
        ...window,
        now: new Date(clock()).toISOString(),
        nominees,
        votes,
      };
    },

    /** One vote per student in each category. It cannot be changed. */
    castVote(voter, nomineeId) {
      const id = text(nomineeId);
      if (!id || id.includes("/")) throw refuse(400, "Pick a nominee");
      return db.runTransaction(async (tx) => {
        const [windowSnap, nominee, oldVote] = [await tx.get(WINDOW), await tx.get(NOMINEES.doc(id)), await tx.get(oldVoteRef(voter.uid))];
        const phase = phaseAt(windowOf(windowSnap), clock());
        if (phase === "before") throw refuse(403, "Voting hasn’t opened yet", "voting_before");
        if (phase === "closed") throw refuse(403, "Voting has closed", "voting_closed");
        const data = nominee.exists && nominee.data();
        if (!data || data.active === false || data.year !== AWARD_YEAR) throw refuse(404, "That nominee isn’t in the voting", "nominee_not_found");
        const ref = voteRef(voter.uid, data.roleId);
        if ((await tx.get(ref)).exists || (oldVote.exists && oldVote.data().roleId === data.roleId)) {
          throw refuse(409, "You’ve already voted in this category", "already_voted");
        }
        tx.set(ref, { ...voter, year: AWARD_YEAR, roleId: data.roleId, nomineeId: id, createdAt: stamp() });
        return { roleId: data.roleId, nomineeId: id };
      });
    },

    /** The admin's list with vote counts. */
    async results() {
      const [window, nominees] = await Promise.all([getWindow(), listNominees()]);
      // Counted by Firestore, billed about 1 read per nominee instead of 1 per vote. Hidden nominees are listed too, so no vote is missed.
      const counted = await Promise.all(
        nominees.map(async (n) => ({ ...n, votes: (await VOTES.where("nomineeId", "==", n.id).count().get()).data().count }))
      );
      return { ...window, total: counted.reduce((sum, n) => sum + n.votes, 0), nominees: counted };
    },

    /**
     * Makes the pasted list the whole ballot. Someone already on it (same category, and same name or LinkedIn)
     * keeps their id and so their votes. Anyone missing from the list is hidden, not deleted.
     */
    async importNominees(rows) {
      if (!Array.isArray(rows) || !rows.length) throw refuse(400, "Add at least one nominee");
      if (rows.length > MAX_NOMINEES) throw refuse(400, `Import at most ${MAX_NOMINEES} nominees`);
      const list = rows.map((row, i) => normalizeNominee(row, i + 1));
      const seen = new Set();
      list.forEach((n, i) => {
        for (const mark of [`${n.roleId}|${key(n.name)}`, `${n.roleId}|${n.linkedin}`]) {
          if (seen.has(mark)) throw refuse(400, `Row ${i + 1}: ${n.name} is in this category twice`);
          seen.add(mark);
        }
      });
      return changeNominees(async (tx) => {
        const old = (await tx.get(NOMINEES.where("year", "==", AWARD_YEAR))).docs.map(view).sort((a, b) => b.active - a.active); // people on the ballot match before those taken off
        const kept = new Set();
        const claim = (match) => {
          const hit = old.find((o) => !kept.has(o.id) && match(o));
          if (hit) kept.add(hit.id);
          return hit?.id;
        };
        // LinkedIn first for everyone, so a name match can't take the place of someone's exact link.
        const ids = list.map((n) => claim((o) => o.roleId === n.roleId && o.linkedin === n.linkedin));
        list.forEach((n, i) => { ids[i] ||= claim((o) => o.roleId === n.roleId && key(o.name) === key(n.name)); });
        list.forEach((n, i) => {
          tx.set(ids[i] ? NOMINEES.doc(ids[i]) : NOMINEES.doc(), { ...n, year: AWARD_YEAR, sortOrder: i, active: true, updatedAt: stamp() });
        });
        const hidden = old.filter((o) => o.active && !kept.has(o.id));
        hidden.forEach((o) => tx.update(NOMINEES.doc(o.id), { active: false }));
        return { saved: list.length, hidden: hidden.length };
      });
    },

    /** Adds one nominee, or changes the one with `id` and puts them on the ballot. Their votes stay. */
    async saveNominee(id, input) {
      const n = normalizeNominee(input);
      return changeNominees(async (tx) => {
        const all = (await tx.get(NOMINEES.where("year", "==", AWARD_YEAR))).docs.map(view);
        const twins = all.filter((o) => o.id !== id && o.roleId === n.roleId && (o.linkedin === n.linkedin || key(o.name) === key(n.name)));
        if (twins.some((o) => o.active)) throw refuse(409, `${n.name} is already in this category, by name or LinkedIn`);
        // Adding someone who was taken off brings them back, with their votes.
        const old = id ? all.find((o) => o.id === id) : twins.find((o) => o.linkedin === n.linkedin) || twins[0];
        if (id && !old) throw refuse(404, "That nominee is gone. Refresh the page");
        if (old && old.roleId !== n.roleId && (await tx.get(VOTES.where("nomineeId", "==", id))).docs.length) {
          throw refuse(409, `${n.name} already has votes, so the category can’t change`);
        }
        const sortOrder = old ? old.sortOrder : Math.max(-1, ...all.map((o) => o.sortOrder)) + 1;
        const ref = old ? NOMINEES.doc(old.id) : NOMINEES.doc();
        tx.set(ref, { ...n, year: AWARD_YEAR, sortOrder, active: true, updatedAt: stamp() });
        return { id: ref.id };
      });
    },

    /** Takes someone off the ballot. They and their votes are kept, so they can be put back. */
    removeNominee(id) {
      return changeNominees(async (tx) => {
        const { docs } = await tx.get(NOMINEES.where("year", "==", AWARD_YEAR));
        if (!docs.some((d) => d.id === id)) throw refuse(404, "That nominee is gone. Refresh the page");
        tx.update(NOMINEES.doc(id), { active: false });
      });
    },
  };
}

function createVotingRouter({ db, stamp, sendPublic, requireStudent, requireAdmin, getVoter }) {
  const voting = createVoting({ db, stamp });
  const router = express.Router();

  // Just the times, for the home page banner. The nominees need a sign-in.
  router.get("/voting", (_req, res) =>
    sendPublic(res, "voting", 60, 60, async () => ({ ok: true, ...(await voting.getWindow()) }))
  );
  router.get("/me/voting", requireStudent, async (req, res) => {
    res.json({ ok: true, ...(await voting.ballot(req.student.uid)) });
  });
  router.post("/me/voting", requireStudent, async (req, res) => {
    res.json({ ok: true, vote: await voting.castVote(await getVoter(req.student), req.body?.nomineeId) });
  });

  router.get("/admin/voting", requireAdmin, async (_req, res) => {
    res.json({ ok: true, ...(await voting.results()) });
  });
  router.put("/admin/voting/window", requireAdmin, async (req, res) => {
    res.json({ ok: true, ...(await voting.saveWindow(req.body)) });
  });
  router.post("/admin/voting/nominees", requireAdmin, async (req, res) => {
    res.json({ ok: true, ...(await voting.importNominees(req.body?.nominees)) });
  });
  router.post("/admin/voting/nominee", requireAdmin, async (req, res) => {
    res.json({ ok: true, ...(await voting.saveNominee("", req.body)) });
  });
  router.put("/admin/voting/nominee/:id", requireAdmin, async (req, res) => {
    res.json({ ok: true, ...(await voting.saveNominee(req.params.id, req.body)) });
  });
  // Not a DELETE, which only superadmins may send: this hides the person, as leaving them out of the sheet does.
  router.post("/admin/voting/nominee/:id/remove", requireAdmin, async (req, res) => {
    await voting.removeNominee(req.params.id);
    res.json({ ok: true });
  });
  return router;
}

module.exports = { DEFAULT_WINDOW, createVoting, createVotingRouter, normalizeNominee, normalizeWindow, phaseAt, imageUrl };
