// Seeds the local Firestore emulator with what sign-up needs: a college, a few
// departments and an invite code, plus one sample program. Refuses to run against the live database.
if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error("FIRESTORE_EMULATOR_HOST is not set: this only runs against the emulator.");
  process.exit(1);
}
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp({ projectId: "sapienscampus-97b6a" });
const db = getFirestore();
const now = FieldValue.serverTimestamp();

const colleges = ["Chennai Institute of Technology", "Rajalakshmi Engineering College", "Panimalar Engineering College"];
const departments = [
  "Computer Science and Engineering",
  "Artificial Intelligence and Data Science",
  "Information Technology",
  "Electronics and Communication Engineering",
  "Mechanical Engineering",
];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

(async () => {
  const batch = db.batch();
  colleges.forEach((name, i) =>
    batch.set(db.collection("colleges").doc(slug(name)), { id: slug(name), name, sortOrder: i, active: true, pending: false, createdAt: now, updatedAt: now })
  );
  departments.forEach((name, i) =>
    batch.set(db.collection("departments").doc(slug(name)), { id: slug(name), name, sortOrder: i, active: true, pending: false, createdAt: now, updatedAt: now })
  );
  batch.set(db.collection("inviteCodes").doc("LOCAL01"), {
    code: "LOCAL01", label: "Local testing", maxLimit: 1000, consumption: 0, active: true, createdAt: now, updatedAt: now,
  });
  // A sample four-week program starting in three weeks, so the Programs page has something to apply to.
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  batch.set(db.collection("programs").doc("local-sample"), {
    title: "MentorSapiens (local sample)", startDate: day(21), endDate: day(48),
    name: "", tagline: "", faq: [], questions: [], createdAt: now, updatedAt: now,
  });
  await batch.commit();
  console.log("Seeded: 3 colleges, 5 departments, invite code LOCAL01, a sample program");
})();
