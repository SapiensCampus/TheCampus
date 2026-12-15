"use strict";

const AWARD_ROLES = ["builders", "hackers", "creators", "connectors", "leaders", "planners"];
const AWARD_YEAR = 2026;

const bad = (message) => Object.assign(new Error(message), { status: 400 });

/** The fields a student may send, checked. Throws a 400 the error handler answers with. */
function normalizeNomination(input = {}) {
  const roleId = String(input.roleId || "").trim();
  if (!AWARD_ROLES.includes(roleId)) throw bad("Pick one of the six awards");
  const link = String(input.link || "").trim();
  let url;
  try {
    url = new URL(link);
  } catch {
    url = null;
  }
  if (!url || !["http:", "https:"].includes(url.protocol) || link.length > 300) {
    throw bad("Add a link that starts with https:// to your profile or proof");
  }
  const notes = String(input.notes || "").trim();
  if (notes.length < 10) throw bad("Write a few words about why you");
  if (notes.length > 500) throw bad("Keep the notes under 500 characters");
  return { roleId, link, notes };
}

module.exports = { AWARD_ROLES, AWARD_YEAR, normalizeNomination };
