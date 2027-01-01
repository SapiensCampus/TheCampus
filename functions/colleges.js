"use strict";

/** "R.M.K. Engineering College" and "rmk engineering college" are the same entry. */
function nameKey(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "");
}

const refuse = (message, status) => {
  throw Object.assign(new Error(message), { status });
};

/**
 * Adds a student-typed college to the list under the admin's spelling. If that college is already listed, the typed
 * entry is merged into it. The entry itself is written last, so a half-finished run can be saved again.
 */
async function approveCollege({ db, id, name: input, stamp }) {
  const name = String(input || "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (nameKey(name).length < 3) refuse("Type the college's full name", 400);
  const colleges = db.collection("colleges");
  const { docs } = await colleges.get();
  const typed = docs.find((d) => d.id === id);
  if (!typed?.data().pending) refuse("This college is no longer waiting for review. Reload the page.", 409);
  const listed = docs.find((d) => d.id !== id && nameKey(d.data().name) === nameKey(name));
  if (listed && listed.data().active === false && !listed.data().pending) {
    refuse(`${listed.data().name} is inactive, reactivate it first`, 409);
  }
  const target = { collegeId: listed ? listed.id : id, collegeName: listed ? listed.data().name : name };

  // Every place that keeps its own copy of a student's college.
  const move = async (collection, field, value, patch) => {
    const col = db.collection(collection);
    const found = await col.where(field, "==", value).get();
    await Promise.all(found.docs.map((d) => col.doc(d.id).set(patch, { merge: true })));
  };
  await move("users", "collegeId", id, target);
  await move("enrollments", "collegeId", id, { collegeId: target.collegeId });
  for (const collection of ["nominations", "votes"]) {
    await move(collection, "collegeName", typed.data().name, { collegeName: target.collegeName });
  }

  await colleges.doc(target.collegeId).set({ name: target.collegeName, active: true, pending: false, updatedAt: stamp() }, { merge: true });
  if (listed) await colleges.doc(id).delete();
  return { id: target.collegeId, name: target.collegeName };
}

/** The students under a student-typed college: who goes if the entry is deleted. */
async function typedStudents({ db, id }) {
  const typed = await db.collection("colleges").doc(id).get();
  if (!typed.data()?.pending) refuse("This college is no longer waiting for review. Reload the page.", 409);
  const { docs } = await db.collection("users").where("collegeId", "==", id).get();
  return docs.map((d) => ({ uid: d.id, name: d.data().displayName || "", email: d.data().email || "" }));
}

/**
 * Deletes a student-typed college with its students' accounts and records. `count` is how many the admin confirmed.
 * Each user record goes after the rest of that student's data and the college last, so a failed run can be retried.
 */
async function deleteTypedCollege({ db, id, count, isAdmin, deleteLogin, deleteFiles }) {
  const students = await typedStudents({ db, id });
  if (students.length !== count) refuse("The students under this college have changed. Try again.", 409);
  for (const { email } of students) {
    if (email && (await isAdmin(email.toLowerCase()))) refuse(`${email} is an admin, move them to another college first`, 409);
  }
  const remove = async (collection, field, value) => {
    const col = db.collection(collection);
    const found = await col.where(field, "==", value).get();
    await Promise.all(found.docs.map((d) => col.doc(d.id).delete()));
  };
  for (const { uid, email } of students) {
    for (const collection of ["enrollments", "nominations", "votes"]) await remove(collection, "uid", uid);
    await remove("inviteCodes", "ownerUid", uid);
    if (email) await remove("waitlist", "email", email.toLowerCase());
    await deleteFiles(`submissions/${uid}/`);
    await deleteLogin(uid);
    await db.collection("users").doc(uid).delete();
  }
  await db.collection("colleges").doc(id).delete();
}

module.exports = { nameKey, approveCollege, typedStudents, deleteTypedCollege };
