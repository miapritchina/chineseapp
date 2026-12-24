// Integrity checks for public/daodejing.json — the #/dao page's text.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { chapters, glosses } = JSON.parse(
  readFileSync(new URL("../public/daodejing.json", import.meta.url), "utf-8"),
);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("81 chapters in order", () => {
  assert.deepEqual(
    chapters.map((c) => c.n),
    Array.from({ length: 81 }, (_, i) => i + 1),
  );
});

test("every line has a translation and only glossed characters", () => {
  for (const { n, lines } of chapters) {
    for (const { zh, en } of lines) {
      assert.ok(en.length > 3, `${n}: ${zh}`);
      for (const c of zh) assert.ok(glosses[c] || /[，。；：？！、]/.test(c), `${n}: ${c}`);
    }
  }
});

test("reading overrides point at a glossed reading of that character", () => {
  for (const { n, lines } of chapters) {
    for (const { zh, readings = {} } of lines) {
      for (const [i, pinyin] of Object.entries(readings)) {
        const char = [...zh][i];
        assert.ok(
          glosses[char].r.some(([p]) => p === pinyin),
          `${n}: ${char} ${pinyin}`,
        );
      }
    }
  }
});

test("every chapter has Legge's translation", () => {
  for (const { n, legge } of chapters) assert.ok(legge?.join("").length > 60, `chapter ${n}`);
});

test("landmarks: opening line, 惡 read wù in chapter 8, simplified forms", () => {
  assert.equal(chapters[0].lines[0].zh, "道可道，非常道。");
  const line = chapters[7].lines.find((l) => l.zh.includes("所惡"));
  assert.equal(line.readings[[...line.zh].indexOf("惡")], "wù");
  assert.equal(glosses["萬"].s, "万");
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
