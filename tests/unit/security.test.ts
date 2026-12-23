import assert from "node:assert/strict";
import { test } from "node:test";
import { readBackup, readJournalJson } from "../../src/storage/journalInput.ts";
import { spreadsheetCsv } from "../../src/shared/spreadsheetCsv.ts";
import { parseDaily } from "../../src/domain/planning.ts";
import { needsProfileSetup } from "../../src/storage/session.ts";

function backup() {
  return {
    format: "Fibrune-2",
    data: {
      p: { name: "Audit fixture", units: "Metric", weight: 70.25 },
      log: [{ at: 1, sets: [{ name: "Pushups", reps: 12, kg: 0, rpe: 7 }] }],
      meals: [],
      entries: [{ day: "2025-01-01", weight: 70.25, notes: "Recovery day" }],
    },
    draft: [],
  };
}

test("restore checks nested journal fields and preserves valid measurements", () => {
  const input = backup();
  assert.equal(readBackup(JSON.stringify(input)).data.entries?.[0].weight, 70.25);
  input.data.log[0].sets[0].rpe = 900;
  assert.throws(() => readBackup(JSON.stringify(input)), /invalid data/);
});

test("returning journals with training history skip an obsolete setup flag", () => {
  const saved = readBackup(JSON.stringify(backup()));
  saved.data.setup = true;
  assert.equal(needsProfileSetup(undefined), true);
  assert.equal(needsProfileSetup(saved), false);
  saved.data.log = [];
  saved.data.entries = [];
  assert.equal(needsProfileSetup(saved), true);
  saved.data.setup = false;
  assert.equal(needsProfileSetup(saved), false);
});

test("unsafe object keys and invalid dates are rejected", () => {
  for (const key of ["__proto__", "constructor", "prototype"])
    assert.throws(() => readJournalJson(JSON.stringify({ [key]: {} })), /invalid field/);
  const input = backup();
  input.data.entries[0].day = "2025-02-30";
  assert.throws(() => readBackup(JSON.stringify(input)), /invalid data/);
});

test("CSV text is escaped before it opens in a spreadsheet", () => {
  assert.equal(spreadsheetCsv([["＝text", "\ttext", 'a"b', -2]]), "\"Text: ＝text\",\"Text: \ttext\",\"a\"\"b\",\"-2\"");
  assert.equal(spreadsheetCsv([[ "plain text" ]]), '"plain text"');
});

test("wearable CSV enforces size before parsing", () => {
  assert.throws(() => parseDaily("x".repeat(1_000_001)), /smaller than 1 MB/);
});
