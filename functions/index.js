const { onRequest } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const { initializeApp, getApps } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const express = require("express");
const { DEFAULT_ROLE_MAP, DEFAULT_BOOSTS } = require("./data/defaults");
const template = require("./data/questions.template.json");
const { nameKey, approveCollege, typedStudents, deleteTypedCollege } = require("./colleges");
const { AWARD_YEAR, NOMINATIONS_OPEN, normalizeNomination, normalizeReview, statusOf } = require("./nominations");

// The cap keeps a traffic spike or a bot from running up the bill: 10 instances take 80 requests each at once.
setGlobalOptions({ region: "asia-south1", maxInstances: 10 });

if (!getApps().length) {
  initializeApp();
}

const db = getFirestore();
const auth = getAuth();
const app = express();
const router = express.Router();

app.use(express.json({ limit: "1mb" }));

const QUESTIONS = db.collection("questions");
const QUIZ_META = db.collection("quizMeta").doc("config");
const WAITLIST = db.collection("waitlist");
const ADMINS = db.collection("admins");
const INVITE_CODES = db.collection("inviteCodes");
const COLLEGES = db.collection("colleges");
const DEPARTMENTS = db.collection("departments");
const USERS = db.collection("users");
const studentFiles = () =>
  require("firebase-admin/storage")
    .getStorage()
    .bucket(process.env.STORAGE_BUCKET || "sapienscampus-97b6a.firebasestorage.app");
/** Always superadmins. Anyone else needs an `admins/{email}` document; `role: "superadmin"` lifts the limits. */
const BOOTSTRAP_ADMIN_EMAILS = new Set(["sapienscampus@gmail.com"]);
const AREAS = ["R", "I", "A", "S", "E", "C"];
const MAX_QUESTIONS = 90;

// ——— Helpers ———

/** Throw this from any route or middleware; the error handler at the bottom answers with it. */
const httpError = (status, message, code) => Object.assign(new Error(message), { status, code });
const fail = (message, code, status = 400) => {
  throw httpError(status, message, code);
};
const now = () => FieldValue.serverTimestamp();
const iso = (value) => value?.toDate?.()?.toISOString?.() || null;
const text = (value) => String(value || "").trim();
const cleanCode = (value) => text(value).toUpperCase().replace(/\s+/g, "");
const numberOr0 = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const isObject = (value) => Boolean(value) && typeof value === "object";
const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** The document, or a 404. */
async function existing(ref, label) {
  const snap = await ref.get();
  if (!snap.exists) fail(`${label} not found`, undefined, 404);
  return snap;
}

/** Short TTL cache for hot public reads, in memory and in the browser. */
const publicCache = new Map();
async function sendPublic(res, key, seconds, staleSeconds, load) {
  let hit = publicCache.get(key);
  if (!hit || Date.now() - hit.at >= seconds * 1000) {
    hit = { at: Date.now(), body: await load() };
    publicCache.set(key, hit);
  }
  res.set("Cache-Control", `public, max-age=${seconds}, stale-while-revalidate=${staleSeconds}`);
  res.json(hit.body);
}

/** Normalize to 10-digit Indian mobile; returns null if invalid. */
function normalizeMobile(value) {
  let mobile = String(value || "").replace(/\D/g, "");
  if (mobile.length === 12 && mobile.startsWith("91")) mobile = mobile.slice(2);
  else if (mobile.length === 11 && mobile.startsWith("0")) mobile = mobile.slice(1);
  return /^[6-9]\d{9}$/.test(mobile) ? mobile : null;
}

function normalizeInviteCode(input, code) {
  if (code.length < 3) fail("Invite code must be at least 3 characters");
  const maxLimit = Number(input.maxLimit);
  if (!Number.isFinite(maxLimit) || maxLimit < 1) fail("maxLimit must be a positive number");
  return {
    code,
    label: text(input.label),
    maxLimit: Math.floor(maxLimit),
    consumption: Math.max(0, Math.floor(numberOr0(input.consumption))),
    active: input.active !== false,
    updatedAt: now(),
  };
}

/** Each student's own invite code: how many friends it lets in until an admin changes it. */
const STUDENT_INVITE_LIMIT = 5;
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I
const randomCode = () => [...require("node:crypto").randomBytes(6)].map((b) => CODE_LETTERS[b % 32]).join("");

// Sign-up without an invite code for now; a friend's code still counts when it is usable.
// Keep in step with INVITE_REQUIRED in web/src/lib/session.jsx.
const INVITE_REQUIRED = false;

/** Why this invite cannot take another student, or nothing when it can. */
function checkInviteUsable(invite) {
  if (invite.active === false) fail("This invite code is inactive", "invite_inactive");
  if ((Number(invite.consumption) || 0) >= (Number(invite.maxLimit) || 0)) {
    fail("This invite code is fully used — ask for a new code", "invite_exhausted");
  }
}

function normalizeQuestion(input = {}) {
  const id = text(input.id);
  if (!id) fail("Question id is required");
  if (!AREAS.includes(input.area)) fail(`Question ${id}: area must be one of R,I,A,S,E,C`);
  if (!text(input.title)) fail(`Question ${id}: title is required`);
  return {
    id,
    area: input.area,
    title: text(input.title),
    cue: text(input.cue),
    icon: text(input.icon || "spark"),
    scene: text(input.scene),
    sortOrder: numberOr0(input.sortOrder),
    active: input.active !== false,
    updatedAt: now(),
  };
}

function packFromDocs(meta, questions) {
  return {
    version: meta?.version || "sc-discovery-1",
    areas: meta?.areas || {},
    pairs: meta?.pairs || {},
    anchors: meta?.anchors || template.anchors,
    roleMap: meta?.roleMap && Object.keys(meta.roleMap).length ? meta.roleMap : DEFAULT_ROLE_MAP,
    boosts: meta?.boosts?.length ? meta.boosts : DEFAULT_BOOSTS,
    whatsappUrl: String(meta?.whatsappUrl || ""),
    questions: questions
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
  };
}

/** The quiz settings with defaults filled in. */
const quizSettings = async () => packFromDocs((await QUIZ_META.get()).data(), []);

/** Colleges and departments share one shape. */
async function listDirectory(collection) {
  const { docs } = await collection.get();
  return docs
    .map((doc) => {
      const { name, sortOrder, active, pending, createdAt } = doc.data();
      return { id: doc.id, name, sortOrder: sortOrder ?? 0, active: active !== false, pending: Boolean(pending), createdAt: iso(createdAt) };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || String(a.name).localeCompare(String(b.name)));
}

// ——— Sign-in ———

async function verifyToken(req) {
  const match = (req.headers.authorization || "").match(/^Bearer\s+(.+)$/i);
  if (!match) fail("Missing bearer token", undefined, 401);
  return auth.verifyIdToken(match[1]).catch(() => fail("Invalid token", undefined, 401));
}

async function requireStudent(req, _res, next) {
  const decoded = await verifyToken(req);
  req.student = {
    uid: decoded.uid,
    email: (decoded.email || "").toLowerCase(),
    emailVerified: decoded.email_verified === true,
    name: decoded.name || "",
  };
  next();
}

/** These need a superadmin, as does every DELETE. */
const SUPERADMIN_POSTS = new Set([
  "/admin/programs",
  "/admin/invites",
  "/admin/questions/batch-delete",
  "/admin/users/:uid/access",
]);

/** Console access for an email: "superadmin", "admin" or "member" (none). */
async function accessOf(email) {
  if (!email) return "member";
  if (BOOTSTRAP_ADMIN_EMAILS.has(email)) return "superadmin";
  const snap = await ADMINS.doc(email).get();
  if (!snap.exists) return "member";
  return snap.data()?.role === "superadmin" ? "superadmin" : "admin";
}

async function requireAdmin(req, _res, next) {
  const decoded = await verifyToken(req);
  const email = (decoded.email || "").toLowerCase();
  // Unverified email/password accounts can claim any address, so the allowlist alone is not proof.
  if (!email || decoded.email_verified !== true) fail("Verified admin email required", undefined, 403);
  const role = await accessOf(email);
  if (role === "member") fail("Not an admin", undefined, 403);
  // `req.route.path` is the declared route, so letter case or a trailing slash cannot dodge the check.
  const restricted = req.method === "DELETE" || (req.method === "POST" && SUPERADMIN_POSTS.has(req.route.path));
  if (restricted && role !== "superadmin") fail("Only a superadmin can do this", undefined, 403);
  req.admin = { uid: decoded.uid, email, role };
  next();
}

// ——— Public ———

let questionsSeeded = false;
async function seedFromTemplateIfEmpty() {
  if (questionsSeeded) return;
  if ((await QUESTIONS.limit(1).get()).empty) {
    const { version, areas, pairs, anchors, questions } = template;
    const batch = db.batch();
    batch.set(
      QUIZ_META,
      { version, areas, pairs, anchors, roleMap: DEFAULT_ROLE_MAP, boosts: DEFAULT_BOOSTS, whatsappUrl: "", updatedAt: now() },
      { merge: true }
    );
    questions.forEach((q, index) => {
      batch.set(QUESTIONS.doc(q.id), {
        ...q,
        sortOrder: q.sortOrder ?? index,
        active: q.active !== false,
        createdAt: now(),
        updatedAt: now(),
      });
    });
    await batch.commit();
  }
  questionsSeeded = true;
}

router.get("/health", (_req, res) => {
  res.json({ ok: true, service: "sapienscampus-api" });
});

router.get("/questions", (_req, res) =>
  sendPublic(res, "questions", 60, 300, async () => {
    await seedFromTemplateIfEmpty();
    const [metaSnap, questionSnap] = await Promise.all([
      QUIZ_META.get(),
      QUESTIONS.where("active", "==", true).get(),
    ]);
    const { whatsappUrl: _private, questions, ...pack } = packFromDocs(metaSnap.data(), questionSnap.docs);
    if (!questions.length) fail("Questions are not seeded yet", undefined, 503);
    return {
      ok: true,
      ...pack,
      questions: questions.map(({ id, area, title, cue, icon, scene, sortOrder }) => ({
        id, area, title, cue, icon, scene, sortOrder,
      })),
    };
  })
);

router.post("/invites/check", async (req, res) => {
  const code = cleanCode(req.body?.code);
  if (!code) fail("Invite code required");
  const snap = await INVITE_CODES.doc(code).get();
  if (!snap.exists) fail("Invalid invite code", undefined, 404);
  const invite = snap.data();
  checkInviteUsable(invite);
  res.json({ ok: true, code, label: invite.label || "", remaining: invite.maxLimit - (invite.consumption || 0) });
});

router.get("/colleges", (_req, res) =>
  sendPublic(res, "colleges", 3600, 300, async () => {
    const [colleges, departments] = await Promise.all(
      // query only active colleges: most documents are unreviewed student-typed names, and each one read is billed
      [COLLEGES.where("active", "==", true), DEPARTMENTS].map(async (collection) =>
        (await listDirectory(collection)).filter((item) => item.active).map(({ createdAt: _c, ...item }) => item)
      )
    );
    return { ok: true, colleges, departments };
  })
);

router.get("/colleges/:id/stats", (req, res) => {
  const collegeId = req.params.id;
  return sendPublic(res, `college-stats:${collegeId}`, 600, 600, async () => {
    const snap = await USERS.where("collegeId", "==", collegeId).count().get();
    return { ok: true, collegeId, signedUpCount: snap.data().count || 0 };
  });
});

router.post("/waitlist", async (req, res) => {
  const email = text(req.body?.email).toLowerCase();
  // Honeypot field: bots fill it in.
  if (text(req.body?.company)) return res.json({ ok: true, status: "joined" });
  if (!isEmail(email)) fail("Invalid email");
  if (!req.body?.consent) fail("Consent required");

  const found = await WAITLIST.where("email", "==", email).limit(1).get();
  const answers = isObject(req.body.answers) ? req.body.answers : null;
  const payload = {
    email,
    consent: true,
    answers,
    scores: isObject(req.body.scores) ? req.body.scores : null,
    hasAnswers: Boolean(answers),
    updatedAt: now(),
  };
  if (found.empty) await WAITLIST.add({ ...payload, createdAt: now() });
  else await found.docs[0].ref.set(payload, { merge: true });
  res.json({ ok: true, status: "joined" });
});

// ——— Student profile ———

/** A stored user as the apps see it. */
function serializeUser(data = {}) {
  return {
    email: data.email || "",
    displayName: data.displayName || "",
    inviteCode: data.inviteCode || "",
    collegeId: data.collegeId || "",
    collegeName: data.collegeName || "",
    departmentId: data.departmentId || "",
    passoutYear: data.passoutYear || null,
    mobile: data.mobile || "",
    roles: Array.isArray(data.roles) ? data.roles : [],
    selectedRole: data.selectedRole || null,
    scores: data.scores || null,
    hasAnswers: Boolean(data.answers),
    createdAt: iso(data.createdAt),
    updatedAt: iso(data.updatedAt),
  };
}

router.get("/me", requireStudent, async (req, res) => {
  const snap = await USERS.doc(req.student.uid).get();
  if (!snap.exists) return res.json({ ok: true, user: null });
  const user = serializeUser(snap.data());
  res.json({ ok: true, user: { ...user, uid: snap.id, email: user.email || req.student.email } });
});

/**
 * A college the student typed ("new:<name>") instead of picking. Reuses a same-named entry, else adds it
 * hidden and pending, so it never shows in the public list until an admin activates it.
 */
async function typedCollege(input, uid) {
  const name = text(input).replace(/\s+/g, " ").slice(0, 80);
  if (nameKey(name).length < 3) fail("Type your college's full name", "college_required");
  const { docs } = await COLLEGES.get();
  const same = docs.find((d) => nameKey(d.data().name) === nameKey(name));
  if (same) return same.id;
  const slug = slugify(name);
  const ref = !slug || docs.some((d) => d.id === slug) ? COLLEGES.doc() : COLLEGES.doc(slug);
  await ref.set({ id: ref.id, name, sortOrder: 0, active: false, pending: true, addedBy: uid, createdAt: now(), updatedAt: now() });
  return ref.id;
}

router.post("/me/profile", requireStudent, async (req, res) => {
  const inviteCode = cleanCode(req.body?.inviteCode);
  let collegeId = text(req.body?.collegeId);
  const departmentId = text(req.body?.departmentId);
  const passoutYear = Number(req.body?.passoutYear);
  const displayName = text(req.body?.displayName || req.student.name).slice(0, 30);
  const mobile = normalizeMobile(req.body?.mobile);

  if (INVITE_REQUIRED && !inviteCode) fail("Invite code missing — enter the code you unlocked with", "invite_required");
  if (!collegeId) fail("College required", "college_required");
  if (!departmentId) fail("Department required", "department_required");
  if (!Number.isFinite(passoutYear) || passoutYear < 2027 || passoutYear > 2032) {
    fail("Valid passout year required (2027 to 2032)", "passout_invalid");
  }
  if (!mobile) fail("Enter a valid 10-digit mobile number (same number used in campus WhatsApp)", "mobile_invalid");

  if (collegeId.startsWith("new:")) collegeId = await typedCollege(collegeId.slice(4), req.student.uid);
  const [college, department] = await Promise.all([COLLEGES.doc(collegeId).get(), DEPARTMENTS.doc(departmentId).get()]);
  // A pending college is one a student typed; it stays usable while an admin reviews it.
  if (!college.exists || (college.data().active === false && !college.data().pending)) fail("Unknown college", "college_unknown");
  if (!department.exists || department.data().active === false) fail("Unknown department", "department_unknown");

  const saved = {
    email: req.student.email,
    displayName,
    collegeId,
    collegeName: college.data().name || "",
    departmentId,
    passoutYear: Math.floor(passoutYear),
    mobile,
  };
  const userRef = USERS.doc(req.student.uid);
  const inviteRef = inviteCode ? INVITE_CODES.doc(inviteCode) : null;
  const prior = await db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    const inviteSnap = inviteRef && (await tx.get(inviteRef));
    const user = userSnap.data();
    // An invite is used once per student; later profile edits keep it.
    if (inviteRef && String(user?.inviteCode || "").toUpperCase() !== inviteCode) {
      try {
        if (!inviteSnap.exists) fail("Invalid invite code — unlock again with a valid code", "invite_invalid", 404);
        const invite = inviteSnap.data();
        checkInviteUsable(invite);
        tx.set(inviteRef, { consumption: (Number(invite.consumption) || 0) + 1, updatedAt: now() }, { merge: true });
        saved.inviteCode = inviteCode;
        if (invite.ownerUid) saved.invitedBy = invite.ownerUid;
      } catch (err) {
        // Without the invite step there is nowhere to fix a bad code, so sign-up goes ahead without it.
        if (INVITE_REQUIRED) throw err;
      }
    }
    tx.set(
      userRef,
      { ...saved, updatedAt: now(), ...(userSnap.exists ? {} : { createdAt: now() }) },
      { merge: true }
    );
    return user;
  });

  res.json({ ok: true, user: { ...serializeUser({ ...prior, ...saved }), uid: req.student.uid } });
});

/** The student's own invite code for friends, made on first ask. */
router.get("/me/invite", requireStudent, async (req, res) => {
  const userRef = USERS.doc(req.student.uid);
  const invite = await db.runTransaction(async (tx) => {
    const user = (await tx.get(userRef)).data();
    if (!user?.collegeId) fail("Complete your profile first", "profile_incomplete");
    if (user.myInviteCode) {
      const snap = await tx.get(INVITE_CODES.doc(user.myInviteCode));
      if (snap.exists) return snap.data();
    }
    let code = randomCode();
    // 32^6 codes: a clash is rare, a second one rarer still.
    if ((await tx.get(INVITE_CODES.doc(code))).exists) code = randomCode();
    const name = user.displayName || req.student.name || "";
    const data = {
      code,
      label: `Invited by ${name || user.email || req.student.uid}`,
      maxLimit: STUDENT_INVITE_LIMIT,
      consumption: 0,
      active: true,
      ownerUid: req.student.uid,
      ownerName: name,
      ownerEmail: user.email || req.student.email,
      createdAt: now(),
      updatedAt: now(),
    };
    tx.set(INVITE_CODES.doc(code), data);
    tx.set(userRef, { myInviteCode: code }, { merge: true });
    return data;
  });
  const { code, maxLimit, consumption, active } = invite;
  res.json({ ok: true, code, maxLimit, joined: consumption || 0, active: active !== false });
});

router.post("/me/discovery", requireStudent, async (req, res) => {
  const userRef = USERS.doc(req.student.uid);
  if (!(await userRef.get()).data()?.collegeId) {
    fail("Complete profile before saving discovery", "profile_incomplete");
  }
  const { answers, scores, roles } = req.body || {};
  if (!isObject(answers)) fail("answers required", "answers_required");
  if (!isObject(scores)) fail("scores required", "scores_required");
  if (!Array.isArray(roles) || !roles.length) fail("suggested roles required", "roles_required");
  // The chosen role is saved by /me/role, which checks the student is free to change it.
  await userRef.set({ answers, scores, roles, updatedAt: now() }, { merge: true });
  res.json({ ok: true });
});

// ——— Admin: questions ———

router.get("/admin/me", requireAdmin, (req, res) => {
  res.json({ ok: true, email: req.admin.email, role: req.admin.role });
});

router.get("/admin/questions", requireAdmin, async (_req, res) => {
  const [metaSnap, questionSnap] = await Promise.all([QUIZ_META.get(), QUESTIONS.get()]);
  res.json({ ok: true, pack: packFromDocs(metaSnap.data(), questionSnap.docs) });
});

router.post("/admin/questions", requireAdmin, async (req, res) => {
  const question = normalizeQuestion(req.body);
  const ref = QUESTIONS.doc(question.id);
  if (!(await ref.get()).exists && (await QUESTIONS.count().get()).data().count >= MAX_QUESTIONS) {
    fail(`Maximum limit of ${MAX_QUESTIONS} questions reached. Delete questions before adding new ones.`);
  }
  await ref.set({ ...question, createdAt: now() }, { merge: true });
  publicCache.delete("questions");
  res.status(201).json({ ok: true, question });
});

router.put("/admin/questions/:id", requireAdmin, async (req, res) => {
  const question = normalizeQuestion({ ...req.body, id: req.params.id });
  const ref = QUESTIONS.doc(question.id);
  await existing(ref, "Question");
  await ref.set(question, { merge: true });
  publicCache.delete("questions");
  res.json({ ok: true, question });
});

router.delete("/admin/questions/:id", requireAdmin, async (req, res) => {
  const ref = QUESTIONS.doc(req.params.id);
  await existing(ref, "Question");
  await ref.delete();
  publicCache.delete("questions");
  res.json({ ok: true });
});

router.post("/admin/questions/batch-delete", requireAdmin, async (req, res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || !ids.length) fail("ids array required");
  // A Firestore batch holds at most 500 writes.
  for (let i = 0; i < ids.length; i += 400) {
    const batch = db.batch();
    ids.slice(i, i + 400).forEach((id) => batch.delete(QUESTIONS.doc(String(id))));
    await batch.commit();
  }
  publicCache.delete("questions");
  res.json({ ok: true, deleted: ids.length });
});

router.post("/admin/questions/import", requireAdmin, async (req, res) => {
  const pack = req.body?.pack || req.body;
  const overwrite = req.body?.overwrite !== false;
  if (!Array.isArray(pack?.questions)) fail("pack.questions array required");

  const stored = await QUESTIONS.get();
  const merged = new Map(stored.docs.map((doc) => [doc.id, { ...doc.data(), id: doc.id }]));
  pack.questions.forEach((raw, index) => {
    const question = normalizeQuestion({ ...raw, sortOrder: raw.sortOrder ?? index });
    if (overwrite || !merged.has(question.id)) merged.set(question.id, question);
  });
  const questions = [...merged.values()];

  if (questions.length > MAX_QUESTIONS) {
    fail(`Total questions cannot exceed ${MAX_QUESTIONS} (currently at ${stored.docs.length}, resulting total would be ${questions.length}). Please delete some questions first.`);
  }
  const counts = AREAS.map((area) => questions.filter((q) => q.area === area).length);
  if (counts.some((count) => count * AREAS.length !== questions.length)) {
    fail(`All 6 RIASEC types must have an equal number of questions. Current resulting distribution: ${AREAS.map((area, i) => `${area}: ${counts[i]}`).join(", ")}.`);
  }

  const batch = db.batch();
  batch.set(
    QUIZ_META,
    {
      version: pack.version || "sc-discovery-1",
      areas: pack.areas || {},
      pairs: pack.pairs || {},
      anchors: pack.anchors || [],
      updatedAt: now(),
    },
    { merge: true }
  );
  questions.forEach((q) => {
    batch.set(QUESTIONS.doc(q.id), { ...q, updatedAt: now(), createdAt: q.createdAt || now() });
  });
  await batch.commit();
  publicCache.delete("questions");
  res.json({ ok: true, imported: pack.questions.length, total: questions.length, perType: counts[0] });
});

// ——— Admin: invites ———

router.get("/admin/invites", requireAdmin, async (_req, res) => {
  const { docs } = await INVITE_CODES.get();
  const invites = docs
    .map((doc) => {
      const data = doc.data();
      return {
        code: doc.id,
        label: data.label || "",
        maxLimit: data.maxLimit || 0,
        consumption: data.consumption || 0,
        active: data.active !== false,
        // Set on a student's own code (User invites tab); empty on campus codes.
        ownerUid: data.ownerUid || "",
        ownerName: data.ownerName || "",
        ownerEmail: data.ownerEmail || "",
        createdAt: iso(data.createdAt),
        updatedAt: iso(data.updatedAt),
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code));
  res.json({ ok: true, invites });
});

router.post("/admin/invites", requireAdmin, async (req, res) => {
  const invite = { ...normalizeInviteCode(req.body, cleanCode(req.body?.code)), consumption: 0 };
  const ref = INVITE_CODES.doc(invite.code);
  if ((await ref.get()).exists) fail("Invite code already exists", undefined, 409);
  await ref.set({ ...invite, createdAt: now() });
  res.status(201).json({ ok: true, invite });
});

router.put("/admin/invites/:code", requireAdmin, async (req, res) => {
  const code = cleanCode(req.params.code);
  const ref = INVITE_CODES.doc(code);
  const current = (await existing(ref, "Invite")).data();
  // A plain admin may change the limit and nothing else, plus switch a student's own code on or off.
  const changes =
    req.admin.role === "superadmin"
      ? req.body
      : { maxLimit: req.body?.maxLimit, ...(current.ownerUid ? { active: req.body?.active } : {}) };
  const invite = normalizeInviteCode({ ...current, ...changes }, code);
  await ref.set(invite, { merge: true });
  res.json({ ok: true, invite });
});

router.delete("/admin/invites/:code", requireAdmin, async (req, res) => {
  const ref = INVITE_CODES.doc(cleanCode(req.params.code));
  await existing(ref, "Invite");
  await ref.set({ active: false, updatedAt: now() }, { merge: true });
  res.json({ ok: true });
});

// ——— Admin: colleges & departments ———

const slugify = (value) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);

function normalizeEntry(label, input = {}) {
  const name = text(input.name);
  if (!name) fail(`${label} name is required`);
  const id = text(input.id || slugify(name));
  if (!id) fail(`${label} id is required`);
  return { id, name, sortOrder: numberOr0(input.sortOrder), active: input.active !== false, updatedAt: now() };
}

router.get("/admin/colleges", requireAdmin, async (_req, res) => {
  const [colleges, departments] = await Promise.all([listDirectory(COLLEGES), listDirectory(DEPARTMENTS)]);
  res.json({ ok: true, colleges, departments });
});

for (const [collection, key, label] of [
  [COLLEGES, "college", "College"],
  [DEPARTMENTS, "department", "Department"],
]) {
  router.post(`/admin/${key}s`, requireAdmin, async (req, res) => {
    const entry = normalizeEntry(label, req.body);
    const { docs } = await collection.get();
    const same = docs.find((d) => d.id === entry.id || nameKey(d.data().name) === nameKey(entry.name));
    if (same) {
      const { name, active } = same.data();
      fail(`${label} already exists: ${name}${active === false ? " (inactive, reactivate it instead)" : ""}`, undefined, 409);
    }
    await collection.doc(entry.id).set({ ...entry, createdAt: now() });
    publicCache.delete("colleges");
    res.status(201).json({ ok: true, [key]: entry });
  });

  router.put(`/admin/${key}s/:id`, requireAdmin, async (req, res) => {
    const entry = normalizeEntry(label, { ...req.body, id: req.params.id });
    const ref = collection.doc(entry.id);
    await existing(ref, label);
    // Activating a student-typed college makes it a normal entry.
    await ref.set(entry.active ? { ...entry, pending: false } : entry, { merge: true });
    publicCache.delete("colleges");
    res.json({ ok: true, [key]: entry });
  });
}

router.post("/admin/colleges/:id/approve", requireAdmin, async (req, res) => {
  const college = await approveCollege({ db, id: req.params.id, name: req.body?.name, stamp: now });
  publicCache.delete("colleges");
  res.json({ ok: true, college });
});

router.get("/admin/colleges/:id/students", requireAdmin, async (req, res) => {
  res.json({ ok: true, students: await typedStudents({ db, id: req.params.id }) });
});

// Superadmin only, as every DELETE is.
router.delete("/admin/colleges/:id", requireAdmin, async (req, res) => {
  await deleteTypedCollege({
    db,
    id: req.params.id,
    count: Number(req.query.students),
    isAdmin: async (email) => (await accessOf(email)) !== "member",
    deleteLogin: (uid) =>
      auth.deleteUser(uid).catch((err) => {
        if (err.code !== "auth/user-not-found") throw err;
      }),
    deleteFiles: (prefix) => studentFiles().deleteFiles({ prefix }),
  });
  publicCache.delete("colleges");
  res.json({ ok: true });
});

// ——— Admin: campus settings ———

router.get("/admin/campus", requireAdmin, async (_req, res) => {
  const { whatsappUrl, boosts, roleMap } = await quizSettings();
  res.json({ ok: true, campus: { whatsappUrl, boosts, roleMap } });
});

router.put("/admin/campus", requireAdmin, async (req, res) => {
  const { boosts, roleMap } = req.body || {};
  const campus = {
    whatsappUrl: text(req.body?.whatsappUrl),
    ...(Array.isArray(boosts) ? { boosts } : {}),
    ...(isObject(roleMap) ? { roleMap } : {}),
  };
  await QUIZ_META.set({ ...campus, updatedAt: now() }, { merge: true });
  publicCache.delete("questions");
  res.json({ ok: true, campus });
});

// ——— Admin: users ———

/** Who let each user in, by uid: the student who owns their invite code, or the campus code and its label. */
async function invitersOf(snaps) {
  const codes = new Map(snaps.map((snap) => [snap.id, String(snap.data()?.inviteCode || "").toUpperCase()]));
  const invites = new Map(
    await Promise.all(
      [...new Set(codes.values())].filter(Boolean).map(async (code) => [code, (await INVITE_CODES.doc(code).get()).data()])
    )
  );
  const inviter = (code) => {
    const invite = invites.get(code);
    if (!code) return "";
    if (invite?.ownerUid) return invite.ownerName || invite.ownerEmail || "A student";
    return `Code ${code}${invite?.label ? ` (${invite.label})` : ""}`;
  };
  return new Map([...codes].map(([uid, code]) => [uid, inviter(code)]));
}

/** Users with their college, department and inviter filled in. */
async function adminUsers(snaps) {
  const rows = snaps.map((snap) => ({ id: snap.id, ...serializeUser(snap.data()) }));
  const names = async (collection, key) => {
    const ids = [...new Set(rows.map((row) => row[key]).filter(Boolean))];
    return new Map(await Promise.all(ids.map(async (id) => [id, (await collection.doc(id).get()).data()?.name || ""])));
  };
  const [colleges, departments, inviters] = await Promise.all([
    names(COLLEGES, "collegeId"),
    names(DEPARTMENTS, "departmentId"),
    invitersOf(snaps),
  ]);
  return rows.map((row) => ({
    ...row,
    invitedBy: inviters.get(row.id) || "",
    collegeName: colleges.get(row.collegeId) || "",
    departmentName: departments.get(row.departmentId) || "",
  }));
}

router.get("/admin/users", requireAdmin, async (req, res) => {
  const limit = Math.min(50, Math.max(1, Math.floor(Number(req.query.limit)) || 25));
  const cursor = text(req.query.cursor);
  let query = USERS.orderBy("createdAt", "desc").limit(limit);
  if (cursor) {
    const cursorSnap = await USERS.doc(cursor).get();
    if (cursorSnap.exists) query = query.startAfter(cursorSnap);
  }
  const [snap, totalSnap] = await Promise.all([query.get(), USERS.count().get()]);
  const users = await adminUsers(snap.docs);
  if (req.admin.role === "superadmin") {
    await Promise.all(users.map(async (u) => (u.access = await accessOf(u.email.toLowerCase()))));
  }
  res.json({
    ok: true,
    users,
    nextCursor: snap.docs.length === limit ? snap.docs.at(-1).id : null,
    total: totalSnap.data().count || 0,
  });
});

router.get("/admin/users/:uid", requireAdmin, async (req, res) => {
  const snap = await existing(USERS.doc(req.params.uid), "User");
  const [user] = await adminUsers([snap]);
  res.json({ ok: true, user: { ...user, answerCount: Object.keys(snap.data().answers || {}).length } });
});

router.post("/admin/users/:uid/access", requireAdmin, async (req, res) => {
  const access = req.body?.access;
  if (access !== "admin" && access !== "member") fail("access must be admin or member");
  const snap = await existing(USERS.doc(req.params.uid), "User");
  // The stored email comes from the sign-in token, never from the profile form.
  const email = String(snap.data().email || "").toLowerCase();
  if (!email) fail("This user has no email");
  if ((await accessOf(email)) === "superadmin") fail("A superadmin cannot be changed here");
  if (access === "admin") {
    await ADMINS.doc(email).set({ email, role: "admin", updatedBy: req.admin.email, updatedAt: now() });
  } else {
    await ADMINS.doc(email).delete();
  }
  res.json({ ok: true, access });
});

// ——— Student of the Year nominations ———

const NOMINATIONS = db.collection("nominations");
const nominationView = (doc) => {
  const { createdAt, updatedAt, reviewedAt, ...rest } = doc.data();
  return {
    id: doc.id,
    ...rest,
    status: statusOf(rest),
    createdAt: iso(createdAt),
    updatedAt: iso(updatedAt),
    reviewedAt: iso(reviewedAt),
  };
};

router.get("/me/nominations", requireStudent, async (req, res) => {
  const snap = await NOMINATIONS.where("uid", "==", req.student.uid).get();
  res.json({ ok: true, nominations: snap.docs.map(nominationView) });
});

/** One nomination per student per award: sending again edits it, and an edit goes back to the team for review. */
router.post("/me/nominations", requireStudent, async (req, res) => {
  if (!NOMINATIONS_OPEN) fail("Nominations have closed", "nominations_closed", 403);
  const input = normalizeNomination(req.body);
  const { uid, email } = req.student;
  const user = (await USERS.doc(uid).get()).data();
  if (!user?.collegeId) fail("Finish your profile first", "profile_required", 403);
  const ref = NOMINATIONS.doc(`${AWARD_YEAR}_${input.roleId}_${uid}`);
  const prev = await ref.get();
  await ref.set({
    ...input,
    year: AWARD_YEAR,
    uid,
    email: user.email || email,
    displayName: user.displayName || "",
    collegeName: user.collegeName || "",
    status: "pending",
    reviewedBy: null,
    reviewedAt: null,
    createdAt: prev.exists ? prev.data().createdAt : now(),
    updatedAt: now(),
  });
  res.json({ ok: true, nomination: nominationView(await ref.get()) });
});

router.get("/admin/nominations", requireAdmin, async (_req, res) => {
  const { docs } = await NOMINATIONS.get();
  const nominations = docs.map(nominationView).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  res.json({ ok: true, nominations });
});

/** Approve or reject a nomination, or put it back to pending. */
router.post("/admin/nominations/:id/review", requireAdmin, async (req, res) => {
  const { status } = normalizeReview(req.body);
  const ref = NOMINATIONS.doc(req.params.id);
  if (!(await ref.get()).exists) fail("Nomination not found", "not_found", 404);
  const reviewed = status === "pending" ? { reviewedBy: null, reviewedAt: null } : { reviewedBy: req.admin.email, reviewedAt: now() };
  await ref.update({ status, ...reviewed });
  res.json({ ok: true, nomination: nominationView(await ref.get()) });
});

// ——— Student of the Year voting ———

router.use(
  require("./voting").createVotingRouter({
    db,
    stamp: now,
    requireAdmin,
    requireStudent,
    sendPublic,
    async getVoter({ uid, email }) {
      const user = (await USERS.doc(uid).get()).data();
      if (!user?.collegeId || !user?.mobile) fail("Finish your profile first", "profile_required", 403);
      return { uid, email: user.email || email, displayName: user.displayName || "", collegeName: user.collegeName || "" };
    },
  })
);

// ——— Mentorship program ———

router.use(
  require("./program/routes").createProgramRouter({
    db,
    requireAdmin,
    requireStudent,
    async getLearner(uid) {
      const data = (await USERS.doc(uid).get()).data() || {};
      return {
        roleId: data.selectedRole?.id || "",
        displayName: data.displayName || "",
        collegeId: data.collegeId || "",
        mobile: data.mobile || "",
      };
    },
    getCampusLink: async () => (await quizSettings()).whatsappUrl,
    getInviters: async (uids) => invitersOf(await Promise.all([...new Set(uids)].map((uid) => USERS.doc(uid).get()))),
    // A student's "path" is one of the careers listed for their role in the quiz settings.
    async getCareers(roleId) {
      const roles = Object.values((await quizSettings()).roleMap);
      const careers = roles.find((r) => r.id === roleId)?.careers || [];
      return careers.map((c) => ({ id: c.title, title: c.title }));
    },
    getBucket: studentFiles,
  })
);

app.use("/api", router);
app.use(router);

// Express 5 sends anything a route or middleware throws here.
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  const expected = Boolean(err.status);
  res.status(status).json({
    ok: false,
    error: expected ? err.message : "Server error",
    code: expected ? err.code : undefined,
  });
});

exports.api = onRequest(
  {
    cors: true,
    invoker: "public",
  },
  app
);
