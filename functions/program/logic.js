"use strict";

/** Pure rules for the 4-week mentorship program. A "tribe" is one batch for one role. */

const { AVATARS } = require("../roadmap/validate");

const ROLE_IDS = Object.keys(AVATARS);
const WEEKS = 4;
const MAX_ITEMS = 12;
const MAX_MENTORS = 30;

class ProgramError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const fail = (message) => {
  throw new ProgramError(400, message);
};
const text = (value, max) => String(value || "").trim().slice(0, max);

/** Calendar dates are "YYYY-MM-DD" strings, read as IST days. */
function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function whole(value, label, min, max) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) fail(`${label} must be a whole number from ${min} to ${max}.`);
  return n;
}

function webUrl(value, label) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch (_err) {
    // falls through to the error below
  }
  return fail(`${label} needs a link starting with https://`);
}

/** A learning item is either an existing lesson or a web link. Empty rows are dropped. */
function normalizeItems(items, week) {
  const rows = (Array.isArray(items) ? items : []).filter((i) => i && (i.lessonId || text(i.title, 1) || text(i.url, 1)));
  if (rows.length > MAX_ITEMS) fail(`Week ${week} can have up to ${MAX_ITEMS} learning items.`);
  return rows.map((item, index) => {
    const label = `Week ${week}, item ${index + 1}`;
    const title = text(item.title, 140);
    if (!title) fail(`${label} needs a title.`);
    if (item.lessonId) {
      return { title, lessonId: text(item.lessonId, 80), version: Number(item.version) || 1 };
    }
    return { title, url: webUrl(text(item.url, 500), label) };
  });
}

function normalizeMentors(mentors) {
  const rows = (Array.isArray(mentors) ? mentors : []).filter((m) => m && (text(m.email, 1) || text(m.name, 1)));
  if (rows.length > MAX_MENTORS) fail(`A tribe can have up to ${MAX_MENTORS} mentors.`);
  const seen = new Set();
  return rows.map((mentor) => {
    const email = text(mentor.email, 200).toLowerCase();
    const name = text(mentor.name, 80);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Each mentor needs a valid email.");
    if (!name) fail(`Add a name for ${email}.`);
    if (seen.has(email)) fail(`${email} is listed twice.`);
    seen.add(email);
    return { email, name, slots: whole(mentor.slots, `Student slots for ${name}`, 1, 100) };
  });
}

const mentorSlots = (tribe) => tribe.mentors.reduce((sum, m) => sum + m.slots, 0);

/**
 * Turns admin input into the stored shape. Drafts may be incomplete.
 * Counters and shortlist state come from the existing document, never from input.
 */
function normalizeTribe(input = {}, existing = null) {
  const roleId = existing ? existing.roleId : text(input.roleId, 40);
  if (!ROLE_IDS.includes(roleId)) fail("Choose a role.");

  const startDate = text(input.startDate, 10);
  if (!isDate(startDate)) fail("Choose a start date.");
  // Shortlist happens before day 15, so week 2 must close by day 14.
  const week2Deadline = text(input.week2Deadline, 10) || addDays(startDate, 11);
  if (!isDate(week2Deadline) || week2Deadline < addDays(startDate, 7) || week2Deadline > addDays(startDate, 13)) {
    fail("The week 2 deadline must fall between day 8 and day 14.");
  }

  const mentors = normalizeMentors(input.mentors);
  const seats = whole(input.seats || 0, "Seats", 0, 500);
  const approvedCount = existing?.approvedCount || 0;
  if (seats < approvedCount) fail(`${approvedCount} students are already approved. Seats cannot go below that.`);

  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const week = input.weeks?.[i] || {};
    return {
      goal: text(week.goal, 200),
      passCriteria: text(week.passCriteria, 1000),
      items: normalizeItems(week.items, i + 1),
    };
  });

  return {
    roleId,
    startDate,
    week2Deadline,
    signupOpen: input.signupOpen === true,
    seats,
    approvedCount,
    mentors,
    mentorEmails: mentors.map((m) => m.email),
    weeks,
    shortlistedAt: existing?.shortlistedAt || null,
  };
}

/** Why signup cannot be open. `others` are the other tribes for the same role. */
function signupBlockers(tribe, others = []) {
  const out = [];
  tribe.weeks.forEach((week, i) => {
    if (!week.goal || !week.passCriteria) out.push(`Week ${i + 1} needs a goal and pass criteria.`);
  });
  if (tribe.seats < 1) out.push("Set at least 1 seat.");
  const slots = mentorSlots(tribe);
  if (tribe.seats > slots) out.push(`${tribe.seats} seats but only ${slots} mentor slots. Add mentors or lower seats.`);
  if (others.some((o) => o.signupOpen)) out.push("Another tribe for this role is already open. Close its signup first.");
  return out;
}

module.exports = { ProgramError, ROLE_IDS, addDays, normalizeTribe, signupBlockers };
