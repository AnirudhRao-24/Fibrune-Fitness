import test from "node:test";
import assert from "node:assert/strict";
import {
  exercise,
  recovery,
  hasTargets,
  targets,
  foods,
  total,
  color,
  H,
  type Profile,
} from "../../src/domain/engine.ts";
const p = { sleep: 8, weight: 75, gear: ["machine"] } as Profile;
const lib = [
  exercise({
    name: "press",
    primaryMuscles: ["chest"],
    secondaryMuscles: ["triceps"],
    equipment: "machine",
    cues: "",
    pattern: "push",
  }),
];
const w = {
  at: 1,
  sets: Array(5).fill({ name: "press", kg: 60, reps: 10, rpe: 8 }),
};
const run = (n: number, t = 1) => recovery(Array(n).fill(w), lib, p, t);
test("decay, threshold, secondary and future logs", () => {
  const a = run(1);
  assert.ok(a[0].f > a[2].f);
  assert.equal(run(1, 0)[0].pct, 100);
  assert.equal(run(1, a[0].ready)[0].pct, 95);
  assert.ok(run(1, H)[0].f < a[0].f);
});
test("bounded stacking", () => {
  assert.ok(run(2)[0].f > run(1)[0].f);
  assert.ok(run(100)[0].f <= 1);
  assert.equal(color(1), "#970424");
});
test("Empty measurements do not yield goals or invalid recovery", () => {
  const empty = { ...p, weight: 0, sleep: 0 };
  assert.equal(hasTargets(empty), false);
  assert.ok(Number.isFinite(recovery([w], lib, empty, 1)[0].f));
});
test("Calorie estimate is available before setting macro targets", () => {
  const profile = { ...p, sex: "Female", age: 30, height: 168, activity: 1.55, offset: 0, protein: 0, fat: 0 };
  assert.equal(hasTargets(profile), false);
  assert.ok(targets(profile).kcal > 0);
  assert.equal(targets(profile).carbs, 0);
});
test("Explicit zero hours of sleep differs from an unset baseline", () => {
  const baseline = { ...p, sleep: 0 };
  assert.equal(recovery([w], lib, baseline, H)[0].ready, recovery([w], lib, p, H)[0].ready);
  assert.ok(recovery([{ ...w, recordedSleep: 0 }], lib, baseline, H)[0].ready > recovery([w], lib, baseline, H)[0].ready);
});
test("4 eggs and 180 g chicken", () => {
  const t = total([
    { food: foods[0], qty: 4, unit: "units" },
    { food: foods[1], qty: 180, unit: "g" },
  ]);
  assert.equal(t.kcal, 583);
  assert.equal(t.protein, 81);
  assert.throws(() => total([{ food: foods[1], qty: 4, unit: "ml" }]));
});
import { searchFoods, defaultItem } from "../../src/domain/pantry.ts";
test("Indian dishes, regional names and portions", () => {
  assert.equal(new Set(foods.map((f) => f.name)).size, foods.length);
  for (const f of foods) assert.ok(total([defaultItem(f)]).kcal > 0);
  for (const q of ["chapathi", "रोटी", "చపాతీ"])
    assert.equal(searchFoods(foods, q)[0].name, "Chapati/Roti");
  assert.equal(searchFoods(foods, "इडली")[0].name, "Idli");
  assert.equal(
    searchFoods(foods, "masala dosa", "Breakfast")[0].name,
    "Masala dosa",
  );
  const roti = searchFoods(foods, "chapati")[0];
  assert.deepEqual(
    total([{ food: roti, unit: "units", qty: 2 }]),
    total([{ food: roti, unit: "g", qty: 72 }]),
  );
});

import {
  clock,
  day,
  volume,
  previous,
  recipe,
  validBarcode,
} from "../../src/domain/tracking.ts";
test("Barcode length and check digit", () => {
  assert.ok(validBarcode("4006381333931"));
  assert.ok(validBarcode("036000291452"));
  assert.ok(!validBarcode("4006381333939"));
  assert.ok(!validBarcode("22"));
});
test("Cooked recipe preserves batch nutrients across portions", () => {
  const items = [{ food: foods[0], qty: 4, unit: "units" as const }];
  const dish = recipe("Eggs", items, 180, 2);
  assert.equal(dish.grams.units, 90);
  assert.ok(
    Math.abs(
      total([{ food: dish, qty: 2, unit: "units" }]).protein -
        total(items).protein,
    ) < 1e-6,
  );
  assert.throws(() => recipe("Eggs", items, 0, 2));
});
test("Weekly primary sets, history and rest timer", () => {
  const now = Date.now(),
    log = [
      { ...w, at: now - 8 * 24 * H },
      { ...w, at: now },
    ];
  assert.equal(volume(log, lib, now).chest, 5);
  assert.equal(volume(log, lib, now).triceps, 0);
  assert.equal(previous(log, "press").length, 5);

  assert.equal(clock(90_000), "1:30");
  assert.equal(clock(-25), "0:00");
  assert.equal(day(new Date(2026, 0, 1).getTime(), -1), "2025-12-31");
});

import { cleanLegacy } from "../../src/storage/legacy.ts";
import type { Data } from "../../src/app/data";
test("old linked samples are filtered without altering other sessions or meals", () => {
  const at = Date.now();
  function make(name: string, kg: number, count: number, age: number) {
    return {
      at: at - age * H,
      sets: Array(count).fill({ name, kg, reps: 10, rpe: 8 }),
    };
  }
  const recorded = make("Barbell Squat", 75, 3, 1);
  const meal = {
    name: "Lunch",
    at,
    items: foods
      .slice(0, 4)
      .map((food, i) => ({ food, qty: [4, 180, 150, 1][i], unit: "g" })),
  };
  const data = {
    p,
    log: [
      make("Barbell Squat", 85, 4, 18),
      make("Dumbbell Bench Press", 45, 6, 2),
      recorded,
    ],
    meals: [meal, { ...meal, at: at + 1 }],
  } as Data;
  const result = cleanLegacy(data);
  assert.deepEqual(result.log, [recorded]);
  assert.equal(result.meals.length, 1);
  assert.equal(result.meals[0].at, at + 1);
  assert.equal(data.log.length, 3);
  assert.equal(cleanLegacy(result), result);
});
import {
  muscles,
  hours,
  outlook,
  recentWork,
} from "../../src/domain/engine.ts";
test("Across all 17 groups, adding a light session cannot erase a hard one", () => {
  assert.equal(muscles.length, 17);
  for (const m of muscles) {
    const exercises = [
      exercise({ ...lib[0], primaryMuscles: [m], secondaryMuscles: [] }),
    ];
    const hard = { at: 1, sets: Array(10).fill({ ...w.sets[0], rpe: 10 }) };
    const light = { at: 8 * H, sets: [{ ...w.sets[0], rpe: 3 }] };
    const group = (log: (typeof w)[], t: number) =>
      recovery(log, exercises, p, t).find((x) => x.name === m)!;
    const a = group([hard], light.at),
      b = group([light, hard], light.at);
    assert.ok(b.ready >= a.ready, m);
    assert.ok(b.f >= a.f, m);
    assert.ok(group([hard], a.ready - 60000).pct < 95, m);
    assert.equal(group([hard], a.ready).pct, 95, m);
    assert.ok(group([hard], a.ready + hours[m] * H).pct >= 95, m);
    assert.ok(a.ready > group([w], light.at).ready, m);
  }
});
test("Effort and personal windows influence estimates independently", () => {
  const near = { ...w, sets: w.sets.map((s) => ({ ...s, rpe: 10 })) };
  assert.ok(recovery([near], lib, p, 1)[0].ready > run(1)[0].ready);
  const changed = recovery([w], lib, p, 1, { ...hours, chest: 36 });
  assert.ok(changed[0].ready < run(1)[0].ready);
  assert.equal(changed[2].ready, run(1)[2].ready);
  assert.equal(outlook(12 * H, 0), "6–12h");
  assert.equal(outlook(0, 0), "95%+");
});
test("Rolling weekly sets separate assistance and exclude future and old sessions", () => {
  const log = [w, { ...w, at: 169 * H }, { ...w, at: 171 * H }];
  assert.deepEqual(recentWork("chest", log, lib, 170 * H), [
    { name: "press", direct: true, sets: 5, effort: 40 },
  ]);
  assert.equal(recentWork("triceps", log, lib, 170 * H)[0].direct, false);
  assert.deepEqual(recentWork("neck", log, lib, 170 * H), []);
});
import {
  fit,
  forecast,
  calibrated,
  focusOf,
  parseDaily,
  estimated,
  plates,
  routine,
  count,
} from "../../src/domain/planning.ts";
test("Local timing model requires history and lower forward error than the baseline", () => {
  const reports = Array.from({ length: 10 }, (_, i) => ({
    at: 1 + i * 100 * H,
    name: "chest",
    rule: hours.chest,
    base: 60,
    actual: 46 + (i % 3),
  }));
  assert.equal(fit(reports.slice(0, 7), "chest", hours.chest).active, false);
  const result = fit([...reports].reverse(), "chest", hours.chest);
  assert.ok(
    result.active &&
      result.model < result.baseline &&
      result.scale >= 0.65 &&
      result.scale < 1,
  );
  assert.equal(
    fit(
      reports.map((x) => ({ ...x, actual: x.base })),
      "chest",
      hours.chest,
    ).active,
    false,
  );
  assert.equal(fit(reports, "chest", 72).n, 0);
  const log = reports.map((x) => ({ ...w, at: x.at }));
  assert.equal(calibrated(hours, reports, log, 610 * H).chest, hours.chest);
  assert.equal(calibrated(hours, reports, [], 1200 * H).chest, hours.chest);
  assert.ok(calibrated(hours, reports, log, 1200 * H).chest < hours.chest);
});
test("Unilateral work changes just one side and a bilateral set affects both", () => {
  const left = {
    ...w,
    sets: w.sets.map((x) => ({ ...x, side: "Left" as const })),
  };
  const state = forecast([left], lib, p, 1, hours);
  assert.equal(state[0].sides?.Right.last, 0);
  assert.equal(state[0].sides?.Left.f, run(1)[0].f);
  assert.equal(state[0].pct, state[0].sides?.Left.pct);
  const mixed = forecast([left, { ...w, at: 3 }], lib, p, 3, hours);
  assert.ok(
    mixed[0].sides!.Left.f > mixed[0].sides!.Right.f &&
      mixed[0].sides!.Right.f > 0,
  );
});
test("Daily readings parse, combine and reject malformed dates and impossible values", () => {
  assert.deepEqual(
    parseDaily(
      "Date,Steps,Sleep Hours,Resting HR\n2025-02-01,3010,7.5,\n2025-02-01,,,63",
    ),
    [{ day: "2025-02-01", steps: 3010, sleep: 7.5, bpm: 63 }],
  );
  assert.throws(() => parseDaily("date,steps\n2025-02-29,15"));
  assert.throws(() => parseDaily("date,sleep\n2025-01-01,31"));
  assert.deepEqual(parseDaily('date,steps,sleep_hours\n2025-02-01,"8,000",7.5'), [
    { day: "2025-02-01", steps: 8000, sleep: 7.5 },
  ]);
  assert.throws(() => parseDaily("date,steps,sleep_hours\n2025-02-01,8,000,7.5"));
  assert.throws(() => parseDaily('date,steps\n2025-02-01,"8,000'));
});
test("Plate pairs, strength estimates and deload counts", () => {
  assert.deepEqual(plates(100, 20), { each: [25, 15], left: 0 });
  assert.deepEqual(plates(225, 45, true), { each: [45, 45], left: 0 });
  assert.equal(plates(51, 20).left, 0.5);
  assert.equal(estimated(w.sets[0]), 80);
  assert.equal(estimated({ ...w.sets[0], reps: 11 }), 0);
  const plan = routine("Upper");
  assert.equal(count(plan.moves[0], { ...plan, light: true }), 2);
  assert.deepEqual(focusOf([{ name: "press", count: 2 }], lib), {
    chest: 1,
    triceps: 0.38,
  });
});
