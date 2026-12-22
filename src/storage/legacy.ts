import type { Data } from "../app/data";
import { H } from "../domain/engine.ts";
// Match the old release's paired, timestamp-linked sample workouts only.
export function cleanLegacy(data: Data & { demo?: boolean }): Data {
  const [first, second] = data.log;
  const sample = (
    w: Data["log"][number],
    name: string,
    load: number,
    n: number,
  ) =>
    !w.profile &&
    !w.duration &&
    w.sets.length === n &&
    w.sets.every(
      (s) => s.name === name && s.kg === load && s.reps === 10 && s.rpe === 8,
    );
  const seeded =
    first &&
    second &&
    second.at - first.at === 16 * H &&
    sample(first, "Barbell Squat", 85, 4) &&
    sample(second, "Dumbbell Bench Press", 45, 6);
  const oldProfile =
    data.p.age === 28 &&
    data.p.height === 178 &&
    data.p.weight === 76 &&
    data.p.sleep === 8 &&
    data.p.activity === 1.5 &&
    data.p.protein === 1.8 &&
    data.p.fat === 0.9 &&
    data.p.experience === "Intermediate" &&
    data.p.goal === "Hypertrophy" &&
    data.p.sex === "Male";
  if (!seeded && !data.demo && !(data.setup && oldProfile)) return data;
  const next = { ...data };
  if (seeded) {
    next.log = data.log.slice(2);
    const m = data.meals[0];
    if (
      m?.at === second.at + 2 * H &&
      m.name === "Lunch" &&
      m.items.map((i) => i.qty).join(",") === "4,180,150,1" &&
      m.items.map((i) => i.food.name).join("|") ===
        "Whole egg|Grilled chicken breast|Cooked white rice|Olive oil"
    )
      next.meals = data.meals.slice(1);
  }
  if (oldProfile && (data.demo || data.setup || seeded)) {
    next.p = {
      ...data.p,
      age: 0,
      height: 0,
      weight: 0,
      sex: "",
      sleep: 0,
      gear: [],
      experience: "",
      goal: "",
      activity: 0,
      protein: 0,
      fat: 0,
    };
  }
  delete next.demo;
  return next;
}
