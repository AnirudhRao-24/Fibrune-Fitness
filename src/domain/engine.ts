import indian from "../../assets/data/indian.json" with { type: "json" };
import { staples } from "./pantry.ts";

export const hours: Record<string, number> = {
  chest: 84,
  shoulders: 60,
  triceps: 56,
  quadriceps: 90,
  biceps: 48,
  abdominals: 36,
  calves: 36,
  glutes: 90,
  hamstrings: 84,
  lats: 72,
  "middle back": 72,
  "lower back": 72,
  forearms: 48,
  traps: 60,
  adductors: 72,
  abductors: 72,
  neck: 48,
};
export const muscles = Object.keys(hours),
  H = 3600000;
export type Profile = {
  name: string;
  height: number;
  weight: number;
  age: number;
  sex: string;
  experience: string;
  goal: string;
  gear: string[];
  notes: string;
  bodyFat: string;
  units: string;
  sleep: number;
  activity: number;
  offset: number;
  protein: number;
  fat: number;
};
export function hasEnergyEstimate(p: Profile) {
  return (
    (p.sex === "Male" || p.sex === "Female") &&
    [p.age, p.height, p.weight, p.activity].every(
      (value) => Number.isFinite(value) && value > 0,
    )
  );
}
export function hasTargets(p: Profile) {
  return hasEnergyEstimate(p) && p.protein > 0 && p.fat > 0;
}
export function targets(p: Profile) {
  if (!hasEnergyEstimate(p))
    return { bmr: 0, tdee: 0, kcal: 0, protein: 0, fat: 0, carbs: 0 };
  const bmr =
      10 * p.weight +
      6.25 * p.height -
      5 * p.age +
      (p.sex == "Male" ? 5 : -161),
    tdee = bmr * p.activity,
    kcal = tdee + p.offset,
    protein = p.protein > 0 ? p.weight * p.protein : 0,
    fat = p.fat > 0 ? p.weight * p.fat : 0;
  return {
    bmr,
    tdee,
    kcal,
    protein,
    fat,
    carbs: protein && fat ? (kcal - protein * 4 - fat * 9) / 4 : 0,
  };
}
export type Exercise = {
  name: string;
  equipment: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  pattern: string;
  cues: string;
  weights: Record<string, number>;
  multiplier: number;
};
export function exercise(
  e: Omit<Exercise, "weights" | "multiplier">,
): Exercise {
  return {
    ...e,
    weights: Object.fromEntries([
      ...e.secondaryMuscles.map((m) => [m, 0.38]),
      ...e.primaryMuscles.map((m) => [m, 1]),
    ]),
    multiplier:
      e.pattern == "cardio" ? 0.65 : e.pattern.includes("compound") ? 1.1 : 1,
  };
}
export type SetLog = {
  done?: boolean;
  side?: "Both" | "Left" | "Right";
  name: string;
  reps: number;
  kg: number;
  rpe: number;
};
export type Workout = {
  recordedSleep?: number;
  duration?: number;
  at: number;
  sets: SetLog[];
  profile?: Profile;
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function stimulus(
  sets: SetLog[],
  lib: Exercise[] | Map<string, Exercise>,
  kg: number,
) {
  let out: Record<string, number> = {};
  for (const s of sets) {
    const e = Array.isArray(lib)
      ? lib.find((x) => x.name === s.name)
      : lib.get(s.name);
    if (
      !e ||
      ![s.reps, s.kg, s.rpe, kg].every(Number.isFinite) ||
      s.reps <= 0 ||
      s.kg < 0 ||
      s.rpe < 1 ||
      s.rpe > 10 ||
      kg < 0
    )
      throw Error("Invalid working set");
    // RPE captures relative effort. Machine stacks and bodyweight loads are not comparable.
    for (const [m, w] of Object.entries(e.weights))
      out[m] =
        (out[m] || 0) +
        0.46 * Math.sqrt(s.reps / 10) * (s.rpe / 8) ** 2 * w * e.multiplier;
  }
  return out;
}
export function recovery(
  log: Workout[],
  lib: Exercise[],
  p: Profile,
  now: number,
  rules = hours,
) {
  const byName = new Map<string, Exercise>();
  for (const e of lib) if (!byName.has(e.name)) byName.set(e.name, e);
  const events = log
    .filter((s) => s.at <= now)
    .sort((a, b) => a.at - b.at)
    .map((s) => ({
      at: s.at,
      p: s.profile || p,
      sleep: s.recordedSleep ?? ((s.profile || p).sleep || 8),
      d: stimulus(s.sets, byName, (s.profile || p).weight),
    }));
  return muscles.map((name) => {
    const base = Number.isFinite(rules[name])
      ? clamp(rules[name], 1, 240)
      : hours[name];
    // Keep separate curves. A new session must never erase an earlier load.
    const curves: { residual: number; tau: number }[] = [];
    let last = 0;
    for (const e of events) {
      const d = e.d[name];
      if (!d) continue;
      const u = e.p;
      const tau =
        ((H * base) / Math.log(20)) *
        clamp(1 + (8 - e.sleep) * 0.06, 0.8, 1.4) *
        (u.experience === "Beginner"
          ? 1.1
          : u.experience === "Advanced"
            ? 0.94
            : 1) *
        clamp(0.9 + 0.05 * d, 0.9, 1.35);
      last = e.at;
      const residual = -Math.expm1(-d) * Math.exp((last - now) / tau);
      if (residual > 1e-12) curves.push({ residual, tau });
    }
    const fatigue = (delta: number) =>
      1 -
      curves.reduce(
        (remaining, c) =>
          remaining * (1 - c.residual * Math.exp(-delta / c.tau)),
        1,
      );
    const f = clamp(fatigue(0));
    let ready = last;
    if (f > 0.05 + 1e-12) {
      let lo = 0,
        hi = H;
      while (fatigue(hi) > 0.05) hi *= 2;
      while (hi - lo > 1) {
        const mid = (hi + lo) / 2;
        if (fatigue(mid) > 0.05) lo = mid;
        else hi = mid;
      }
      ready = now + Math.ceil(hi);
    }
    const pct = Math.min(ready > now ? 94 : 100, Math.round(100 * (1 - f)));
    return { name, f, pct, last, ready };
  });
}
// Six-hour display buckets avoid implying minute-level accuracy.
export function outlook(ready: number, shown: number) {
  const remaining = (ready - shown) / H;
  if (remaining <= 0) return "95%+";
  const high = Math.ceil(remaining / 6) * 6;
  return high === 6 ? "Within 6h" : high - 6 + "–" + high + "h";
}
export function recentWork(
  name: string,
  log: Workout[],
  lib: Exercise[],
  shown: number,
) {
  const byName = new Map(lib.map((e) => [e.name, e]));
  const rows = new Map<
    string,
    { name: string; direct: boolean; sets: number; effort: number }
  >();
  for (const w of log) {
    if (w.at > shown || w.at <= shown - 168 * H) continue;
    for (const s of w.sets) {
      const ex = byName.get(s.name);
      if (!ex?.weights[name]) continue;
      const row = rows.get(s.name) ?? {
        name: s.name,
        direct: ex.primaryMuscles.includes(name),
        sets: 0,
        effort: 0,
      };
      row.sets++;
      row.effort += s.rpe;
      rows.set(s.name, row);
    }
  }
  return [...rows.values()].sort(
    (a, b) => Number(b.direct) - Number(a.direct) || b.sets - a.sets,
  );
}
type Score = ReturnType<typeof recovery>[number];
export function recoveryLabel(score: Score) {
  return !score.last
    ? "No training logged"
    : score.pct >= 95
      ? "Estimated recovered"
      : score.pct >= 65
        ? "Recovering"
        : "High estimated fatigue";
}
export type State = (Score & { sides?: Record<string, Score> })[];
export function color(f: number) {
  const stops = [
      [195, 198, 184],
      [255, 180, 65],
      [245, 81, 47],
      [151, 4, 36],
    ],
    v = clamp(f) * 3,
    i = Math.min(2, Math.floor(v));
  return (
    "#" +
    stops[i]
      .map((n, j) =>
        Math.round(n + (stops[i + 1][j] - n) * (v - i))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export type Macro = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};
export type Unit = "g" | "units" | "tbsp" | "ml";
export type Food = Macro & {
  portion?: string;
  group?: string;
  source?: string;
  name: string;
  grams: Partial<Record<Unit, number>>;
};
export type Item = { food: Food; qty: number; unit: Unit };
export type Meal = {
  name: string;
  items: Item[];
  at: number;
  category?: string;
};
export function total(items: Item[]) {
  let out: Macro = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const { food, qty, unit } of items) {
    const grams = qty * (unit === "g" ? 1 : (food.grams[unit] ?? NaN));
    if (!Number.isFinite(grams) || grams <= 0) throw Error("Unknown portion");
    for (const k of Object.keys(out) as (keyof Macro)[]) {
      if (!Number.isFinite(food[k]) || food[k] < 0)
        throw Error("Invalid nutrient");
      out[k] += (grams * food[k]) / 100;
    }
  }
  return out;
}
export function food(
  name: string,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  fiber: number,
  grams: Food["grams"] = {},
): Food {
  return { name, kcal, protein, carbs, fat, fiber, grams };
}
export const foods: Food[] = [
  food("Whole egg", 143, 12.6, 0.72, 9.5, 0, { units: 50 }),
  food("Grilled chicken breast", 165, 31, 0, 3.6, 0),
  food("Cooked white rice", 130, 2.7, 28.2, 0.3, 0.4, { tbsp: 10 }),
  food("Olive oil", 884, 0, 0, 100, 0, { tbsp: 13.5, ml: 0.91 }),
  food("Rolled oats", 379, 13, 68, 6.5, 10),
  food("Banana", 89, 1.1, 23, 0.3, 2.6, { units: 118 }),
  food("Whole milk", 61, 3.2, 4.8, 3.3, 0, { ml: 1.03, tbsp: 15.5 }),
  food("Greek yogurt", 59, 10, 3.6, 0.4, 0, { tbsp: 15 }),
  food("Almonds", 579, 21, 22, 50, 12.5, { units: 1.2 }),
  ...staples,
  ...indian,
];
