// Tests for src/lib/bugReport.ts → describePage (the page-label logic behind
// a bug report's auto-captured context). Run: node scripts/test-bug-report.mjs
//
// describePage is a pure function; mirror it here (same pattern as
// test-share.mjs). Keep in sync with src/lib/bugReport.ts.

import assert from "node:assert/strict";

const PAGE_LABELS = {
  "#/review": "Practice",
  "#/cards": "Flashcards",
  "#/read": "Read",
  "#/classic": "三字经 Classic",
  "#/dao": "道德经 Dao De Jing",
  "#/sentence": "Build a sentence",
  "#/stats": "Stats",
  "#/menu": "Menu",
};

function describePage({ hash, top }) {
  if (top) return `${top.kind === "word" ? "Word" : "Character"} page`;
  return PAGE_LABELS[hash] ?? "Words";
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("home, and any address the app doesn't know → Words", () => {
  for (const hash of ["", "#/", "#/explore"]) {
    assert.equal(describePage({ hash, top: null }), "Words");
  }
});

test("full-page routes map to their labels", () => {
  for (const [hash, label] of Object.entries(PAGE_LABELS)) {
    assert.equal(describePage({ hash, top: null }), label);
  }
});

test("an open word or character page wins over the underlying route", () => {
  assert.equal(describePage({ hash: "#/review", top: { kind: "word", key: "你好" } }), "Word page");
  assert.equal(describePage({ hash: "", top: { kind: "char", key: "好" } }), "Character page");
});

let failures = 0;
for (const t of tests) {
  try {
    t.fn();
    console.log("✓", t.name);
  } catch (err) {
    failures++;
    console.error("✗", t.name);
    console.error(" ", err.message);
  }
}
if (failures > 0) {
  console.error(`\n${failures} test(s) failed.`);
  process.exit(1);
}
console.log(`\n${tests.length} tests passed.`);
