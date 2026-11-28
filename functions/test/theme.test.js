"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..", "..");

test("original avatar files are the supplied SVGs", () => {
  for (const file of [
    "builders-beaver.svg",
    "hackers-fox.svg",
    "creators-peacock.svg",
    "connectors-dolphin.svg",
    "leaders-wolf.svg",
    "planners-spider.svg",
  ]) {
    const live = fs.readFileSync(path.join(root, "web", "public", "avatars", file));
    const handed = fs.readFileSync(path.join(root, "quiz-avatar-handoff", file));
    assert.deepEqual(live, handed, file);
    assert.match(live.toString("utf8"), /<svg/i);
  }
});

test("yellove text colors meet WCAG AA contrast", () => {
  function channel(hex, index) {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }
  function luminance(hex) {
    const raw = hex.replace("#", "");
    return 0.2126 * channel(raw, 0) + 0.7152 * channel(raw, 2) + 0.0722 * channel(raw, 4);
  }
  function contrast(a, b) {
    const left = luminance(a);
    const right = luminance(b);
    const [hi, lo] = left > right ? [left, right] : [right, left];
    return (hi + 0.05) / (lo + 0.05);
  }
  for (const pair of [
    ["#0a0a0a", "#feeec3"],
    ["#0a0a0a", "#ffd966"],
    ["#0a0a0a", "#fefcf5"],
    ["#0a0a0a", "#d2ffb6"],
    ["#0a0a0a", "#b6eaff"],
    ["#0a0a0a", "#e3b6ff"],
    ["#0a0a0a", "#ffc0b6"],
    ["#464239", "#feeec3"],
    ["#464239", "#fefcf5"],
  ]) {
    assert.ok(contrast(pair[0], pair[1]) >= 4.5, pair.join(" on "));
  }
});
