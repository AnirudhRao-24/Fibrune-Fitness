import {
  type Exercise,
  type Item,
  type Workout,
  food,
  muscles,
  total,
} from "./engine.ts";

export type Entry = {
  day: string;
  bpm?: number;
  weight?: number;
  waist?: number;
  chest?: number;
  arms?: number;
  thighs?: number;
  calves?: number;
  bodyFat?: number;
  sleep?: number;
  quality?: number;
  energy?: number;
  steps?: number;
  water?: number;
  soreness?: number;
  region?: string;
  notes?: string;
};
export function day(at = Date.now(), offset = 0) {
  const d = new Date(at);
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function volume(log: Workout[], lib: Exercise[], at: number) {
  const counts: Record<string, number> = Object.fromEntries(
    muscles.map((m) => [m, 0]),
  );
  for (const w of log)
    if (w.at <= at && day(w.at) >= day(at, -6))
      for (const s of w.sets) {
        const ex = lib.find((e) => e.name === s.name);
        for (const m of ex?.primaryMuscles || []) counts[m]++;
      }
  return counts;
}
export function previous(log: Workout[], name: string) {
  const session = [...log]
    .reverse()
    .find((w) => w.sets.some((s) => s.name === name));
  return session?.sets.filter((s) => s.name === name) || [];
}
export function recipe(
  name: string,
  items: Item[],
  yieldGrams: number,
  serves: number,
) {
  if (!name.trim() || !items.length || !(yieldGrams > 0 && serves > 0))
    throw Error("Missing recipe details");
  const t = total(items),
    scale = 100 / yieldGrams;
  return {
    ...food(
      name.trim(),
      t.kcal * scale,
      t.protein * scale,
      t.carbs * scale,
      t.fat * scale,
      t.fiber * scale,
      { units: yieldGrams / serves },
    ),
    portion: "serving",
    group: "Recipes",
  };
}
export function validBarcode(code: string) {
  return (
    /^(?:\d{8}|\d{12,14})$/.test(code) &&
    [...code]
      .reverse()
      .reduce((a, v, i) => a + Number(v) * (i % 2 ? 3 : 1), 0) %
      10 ===
      0
  );
}
export function clock(ms: number) {
  const n = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}
