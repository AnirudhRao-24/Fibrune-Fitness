import {
  H,
  muscles,
  recovery,
  type Exercise,
  type Profile,
  type SetLog,
  type Workout,
} from "./engine.ts";
import { day, type Entry } from "./tracking.ts";

export type Move = { name: string; count: number };
export type Plan = { title: string; moves: Move[]; light?: boolean };
export type Feedback = {
  name: string;
  at: number;
  actual: number;
  base: number;
  rule: number;
};
export type Extras = {
  plans?: Record<string, Plan>;
  feedback?: Feedback[];
  cycles?: Record<string, { start: boolean; symptoms: string }>;
  photos?: Record<string, string>;
};
export const routines: Record<string, string[]> = {
  Push: ["Dumbbell Bench Press", "Dumbbell Shoulder Press", "Pushups"],
  Pull: ["Bent Over Barbell Row", "Pullups", "Dumbbell Bicep Curl"],
  Legs: ["Barbell Squat", "Barbell Deadlift", "Standing Calf Raises"],
  Upper: [
    "Dumbbell Bench Press",
    "Bent Over Barbell Row",
    "Dumbbell Shoulder Press",
  ],
  Lower: ["Barbell Squat", "Barbell Deadlift", "Standing Calf Raises"],
  "Full body": [
    "Dumbbell Squat",
    "Dumbbell Bench Press",
    "Bent Over Barbell Row",
  ],
  "At home": ["Bodyweight Squat", "Pushups", "Crunches"],
};
export const splits: Record<string, string[]> = {
  "Push / pull / legs": ["Push", "Pull", "Legs", "", "Push", "Pull", ""],
  "Upper / lower": ["Upper", "Lower", "", "Upper", "Lower", "", ""],
  "Full body": ["Full body", "", "Full body", "", "Full body", "", ""],
  "At home": ["At home", "", "At home", "", "At home", "", ""],
};
export const routine = (title: string): Plan => ({
  title: title || "Rest",
  moves: (routines[title] || []).map((name) => ({ name, count: 3 })),
});
export const count = (m: Move, p: Plan) =>
  p.light ? Math.ceil(m.count / 2) : m.count;
export function focusOf(moves: Move[], lib: Exercise[]) {
  const weights: Record<string, number> = {};
  for (const m of moves)
    for (const [name, w] of Object.entries(
      lib.find((e) => e.name === m.name)?.weights || {},
    ))
      weights[name] = Math.max(w, weights[name] || 0);
  return weights;
}
export function mealDay(t: number, offset: number) {
  const date = new Date(t);
  date.setDate(date.getDate() + offset);
  return date.getTime();
}
export function effective(log: Workout[], entries: Entry[], p: Profile) {
  const sleeps = new Map(entries.map((e) => [e.day, e.sleep]));
  return log.map((w) => {
    const sleep = sleeps.get(day(w.at));
    return sleep == null
      ? w
      : { ...w, profile: w.profile || p, recordedSleep: sleep };
  });
}
// Fit a regularized scale to reported time-to-normal. Evaluate chronologically
// before using the fitted value, keeping the manual setting as the fallback.
export function fit(samples: Feedback[], name: string, rule: number) {
  const rows = samples
    .filter(
      (x) =>
        x.name === name &&
        x.rule === rule &&
        x.actual > 0 &&
        x.actual <= 240 &&
        x.base > 0,
    )
    .sort((a, b) => a.at - b.at);
  const prior = 3 * rule ** 2;
  let weighted = 0;
  let squared = 0;
  let modelError = 0;
  let baselineError = 0;
  const slope = () => Math.max(0.65, Math.min(1.35, (prior + weighted) / (prior + squared)));
  for (const [index, row] of rows.entries()) {
    if (index >= 4) {
      modelError += Math.abs(row.actual - row.base * slope());
      baselineError += Math.abs(row.actual - row.base);
    }
    weighted += row.base * row.actual;
    squared += row.base ** 2;
  }
  const trials = Math.max(1, rows.length - 4);
  const model = modelError / trials,
    baseline = baselineError / trials,
    active = rows.length >= 8 && model < baseline;
  return {
    n: rows.length,
    model,
    baseline,
    active,
    scale: active ? slope() : 1,
  };
}
export function calibrated(
  rules: Record<string, number>,
  feedback: Feedback[],
  log: Workout[],
  time: number,
) {
  const dates = new Set(log.map((w) => w.at));
  const eligible = feedback.filter(
    (x) => dates.has(x.at) && x.at + x.actual * H <= time,
  );
  return Object.fromEntries(
    muscles.map((m) => [m, rules[m] * fit(eligible, m, rules[m]).scale]),
  );
}
export function forecast(
  log: Workout[],
  lib: Exercise[],
  p: Profile,
  t: number,
  rules: Record<string, number>,
): import("./engine.ts").State {
  const state = recovery(log, lib, p, t, rules);
  if (
    !log.some(
      (w) =>
        w.at <= t &&
        w.sets.some((s) => s.side === "Left" || s.side === "Right"),
    )
  )
    return state;
  const side = (key: string) =>
    recovery(
      log.map((w) => ({
        ...w,
        sets: w.sets.filter(
          (s) => !s.side || s.side === "Both" || s.side === key,
        ),
      })),
      lib,
      p,
      t,
      rules,
    );
  const left = side("Left"),
    right = side("Right");
  return state.map((x, i) => ({
    ...(left[i].f > right[i].f ||
    (left[i].f === right[i].f && left[i].last > right[i].last)
      ? left[i]
      : right[i]),
    last: x.last,
    sides: { Left: left[i], Right: right[i] },
  }));
}
export function plates(target: number, bar: number, imperial = false) {
  let left = Math.round((target - bar) * 100) / 200;
  const sizes = imperial
    ? [45, 35, 25, 10, 5, 2.5]
    : [25, 20, 15, 10, 5, 2.5, 1.25];
  const each: number[] = [];
  if (target >= bar && target <= 1500 && bar >= 0)
    for (const size of sizes)
      while (left >= size) {
        left -= size;
        each.push(size);
      }
  return { each, left };
}
export function estimated(s: SetLog) {
  return s.kg > 0 && s.reps >= 1 && s.reps <= 10
    ? s.kg * (s.reps === 1 ? 1 : 1 + s.reps / 30)
    : 0;
}
export function progress(prior: SetLog[]) {
  if (!prior.length) return "";
  const best = prior.reduce((a, b) => (a.kg > b.kg ? a : b));
  if (prior.some((s) => s.rpe > 8))
    return "Repeat the last session and compare effort.";
  return best.reps >= 12 && best.kg > 0
    ? "If form is steady, try the smallest load increase."
    : "If form is steady, try one more rep at the same load.";
}
function csvRecords(source: string) {
  const header = source.split(/\r?\n/, 1)[0].replace(/"(?:""|[^"])*"/g, "");
  const delimiter = header.includes("\t")
    ? "\t"
    : header.includes(";")
      ? ";"
      : ",";
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let closed = false;
  function pushField() {
    if (row.length >= 64 || field.length > 1_024)
      throw Error("Choose a CSV with up to 64 columns and shorter fields.");
    row.push(field.trim());
    field = "";
    closed = false;
  }
  function pushRecord() {
    if (row.length <= 1 && !row[0]) return;
    if (records.length >= 5_001) throw Error("Choose a CSV with up to 5,000 readings.");
    records.push(row);
  }
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (source[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === delimiter) {
      pushField();
    } else if (ch === "\n" || ch === "\r") {
      pushField();
      pushRecord();
      row = [];
      if (ch === "\r" && source[i + 1] === "\n") i++;
    } else if (ch === '"' && !closed && !field.trim()) {
      field = "";
      quoted = true;
    } else if ((!closed && ch !== '"') || (closed && ch === " ")) {
      field += ch;
    } else {
      throw Error("Check the quotes in the wearable file.");
    }
  }
  if (quoted) throw Error("A quoted field is missing its closing quote.");
  pushField();
  pushRecord();
  return records;
}

export function parseDaily(csv: string) {
  if (csv.length > maxWearableCsvBytes) throw Error("Choose a wearable CSV smaller than 1 MB.");
  const [header = [], ...lines] = csvRecords(csv.replace(/^\uFEFF/, "").trim());
  const keys = header.map((x) => x.toLowerCase().replace(/[^a-z]/g, ""));
  const date = keys.findIndex((k) => k === "date" || k === "day");
  const fields = [
    ["steps", ["steps", "stepcount"], 200000],
    ["sleep", ["sleephours", "sleep", "sleeph"], 24],
    [
      "bpm",
      [
        "bpm",
        "restinghr",
        "restingheartrate",
        "restingheartratebpm",
        "heartrate",
      ],
      300,
    ],
  ] as const;
  if (date < 0 || !lines.length)
    throw Error("Include a date column and daily readings.");
  const rows = new Map<string, Entry>();
  for (const cells of lines) {
    if (cells.length !== keys.length)
      throw Error("Every row must have the same columns as the header.");
    const id = cells[date];
    if (
      !/^\d{4}-\d\d-\d\d$/.test(id) ||
      day(+new Date(id + "T12:00")) !== id ||
      id > day()
    )
      throw Error("Use valid dates through today in YYYY-MM-DD format.");
    const e: Entry = rows.get(id) || { day: id };
    for (const [key, aliases, max] of fields) {
      const v = cells[keys.findIndex((k) => aliases.some((a) => a === k))];
      if (!v) continue;
      const number = /^(?:\d+(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?)$/.test(v)
        ? Number(v.replaceAll(",", ""))
        : NaN;
      if (
        !Number.isFinite(number) ||
        number < 0 ||
        number > max ||
        (key === "steps" && !Number.isInteger(number))
      )
        throw Error("Invalid " + key + " on " + id);
      e[key] = number;
    }
    if (Object.keys(e).length > 1) rows.set(id, e);
  }
  if (!rows.size) throw Error("No supported readings found.");
  return [...rows.values()];
}

export const maxWearableCsvBytes = 1_000_000;
