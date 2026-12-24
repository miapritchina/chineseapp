// Integrity checks for public/daodejing.json — the #/dao page's text.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const data = JSON.parse(
  readFileSync(new URL("../public/daodejing.json", import.meta.url), "utf-8"),
);
const { chapters, pinyin, simplified, mathews } = data;

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("81 chapters in order", () => {
  assert.deepEqual(
    chapters.map((c) => c.n),
    Array.from({ length: 81 }, (_, i) => i + 1),
  );
});

test("every character has a reading and a simplified form", () => {
  for (const { n, lines } of chapters) {
    for (const { zh } of lines) {
      for (const c of zh) {
        assert.ok((pinyin[c] && simplified[c]) || /[，。；：？！、]/.test(c), `${n}: ${c}`);
      }
    }
  }
});

test("Mathews numbers are four digits and map to one character each", () => {
  for (const [number, char] of Object.entries(mathews)) {
    assert.match(number, /^\d{4}$/);
    assert.ok(char && simplified[char], number);
  }
});

test("the file carries no English: that comes only from the reader's own PDF", () => {
  assert.deepEqual(Object.keys(data).sort(), ["chapters", "mathews", "pinyin", "simplified"]);
  for (const ch of chapters) {
    for (const line of ch.lines) {
      assert.ok(Object.keys(line).every((k) => k === "zh" || k === "readings"));
    }
  }
});

test("landmarks: opening line, 惡 read wù in chapter 8, simplified forms", () => {
  assert.equal(chapters[0].lines[0].zh, "道可道，非常道。");
  const line = chapters[7].lines.find((l) => l.zh.includes("所惡"));
  assert.equal(line.readings[[...line.zh].indexOf("惡")], "wù");
  assert.equal(simplified["萬"], "万");
  assert.equal(mathews["6136"], "道");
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
