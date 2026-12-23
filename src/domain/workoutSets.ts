import type { Exercise, Profile, SetLog, Workout } from "./engine.ts";
import { formatMeasurement, weightFactor, weightUnit } from "../shared/format.ts";

export type SetField = "reps" | "kg" | "rpe";
type Movement = Pick<Exercise, "name" | "pattern" | "equipment" | "primaryMuscles">;

const lowerBody = new Set(["quadriceps", "glutes", "hamstrings", "calves", "adductors", "abductors"]);
const smallMuscles = new Set(["biceps", "triceps", "shoulders", "forearms", "neck"]);

export function setLimits(exercise?: Movement) {
  if (exercise?.pattern === "cardio") return { quantity: "Minutes", maxReps: 720, maxKg: 0 } as const;
  if (exercise?.pattern.startsWith("static")) return { quantity: "Holds", maxReps: 30, maxKg: 100 } as const;

  const compound = exercise?.pattern.includes("compound");
  const legs = exercise?.primaryMuscles.some((muscle) => lowerBody.has(muscle));
  const small = !compound && exercise?.primaryMuscles.some((muscle) => smallMuscles.has(muscle));
  let maxKg: number;
  switch (exercise?.equipment) {
    case "dumbbell": maxKg = small ? 80 : compound ? 180 : 120; break;
    case "barbell": maxKg = small ? 140 : compound ? (legs ? 650 : 425) : 260; break;
    case "cable": maxKg = small ? 135 : 275; break;
    case "machine":
      maxKg = small ? 165 : legs && /leg press/i.test(exercise.name) ? 1200 : legs ? 800 : 450;
      break;
    case "bodyweight": maxKg = 180; break;
    default: maxKg = 350;
  }
  return {
    quantity: "Reps",
    maxReps: exercise?.equipment === "bodyweight" ? 150 : compound ? 60 : 50,
    maxKg,
  } as const;
}

function displayMaxKg(kg: number, units: string) {
  return Math.floor(kg * weightFactor(units) * 100) / 100;
}

export function setFieldIssue(
  field: SetField,
  value: number,
  exercise: Movement | undefined,
  units: string,
  draft = false,
) {
  const { quantity, maxReps, maxKg } = setLimits(exercise);
  if (field === "reps") {
    const minutes = quantity === "Minutes";
    const min = minutes ? 0.25 : 1;
    if (draft && value === 0) return;
    if (!Number.isFinite(value) || value < min || value > maxReps || (!minutes && !Number.isInteger(value)))
      return minutes
        ? `Enter 0.25–${maxReps} minutes.`
        : `Enter a whole number from 1 to ${maxReps} ${quantity.toLowerCase()}.`;
  } else if (field === "kg") {
    if (!Number.isFinite(value) || value < 0 || value > maxKg)
      return maxKg
        ? `Enter up to ${formatMeasurement(displayMaxKg(maxKg, units))} ${weightUnit(units)} for this exercise.`
        : "Leave the load at zero for cardio.";
  } else if (!Number.isFinite(value) || value > 10 || value < 1) {
    if (draft && value === 0) return;
    return "Enter an effort from 1 to 10.";
  }
}

const setFields: readonly SetField[] = ["reps", "kg", "rpe"];

export function setIssue(set: SetLog, exercise?: Movement, units = "Metric", draft = false) {
  for (const field of setFields) {
    const issue = setFieldIssue(field, set[field], exercise, units, draft);
    if (issue) return issue;
  }
}

function weightStep(exercise: Movement | undefined, units: string) {
  const dumbbell = exercise?.equipment === "dumbbell";
  return units === "Imperial" ? (dumbbell ? 2.5 : 5) : (dumbbell ? 1 : 2.5);
}

export function setInputs(set: SetLog, exercise: Movement | undefined, units: string) {
  const { quantity, maxReps, maxKg } = setLimits(exercise);
  const factor = weightFactor(units);
  const maxLoad = displayMaxKg(maxKg, units);
  const load = Number((set.kg * factor).toFixed(2));
  return [
    { field: "reps", label: quantity, value: set.reps, min: quantity === "Minutes" ? 0.25 : 1, max: maxReps, step: 1, decimals: quantity === "Minutes" },
    ...(maxKg || set.kg ? [
      { field: "kg", label: maxKg ? `Load (${weightUnit(units)})` : "Extra load", value: set.kg <= maxKg ? Math.min(maxLoad, load) : load, min: 0, max: maxLoad, step: weightStep(exercise, units), decimals: true },
    ] as const : []),
    { field: "rpe", label: "RPE", value: set.rpe, min: 1, max: 10, step: 1, decimals: true },
  ] as const;
}

export function readSetInput(field: SetField, value: string, units: string) {
  const number = Number(value) / (field === "kg" ? weightFactor(units) : 1);
  // Keep impossible entries invalid without exceeding the existing draft format.
  return number < 0 || !Number.isFinite(number) ? 10_000 : Math.min(number, 10_000);
}

const historyAge = 42 * 24 * 60 * 60 * 1000;

function workingSessions(log: Workout[], exercise: Movement, now: number, side?: SetLog["side"]) {
  return log
    .filter(({ at }) => at <= now && at >= now - historyAge)
    .sort((a, b) => b.at - a.at)
    .map((session) => ({
      at: session.at,
      sets: session.sets.filter((set) =>
        set.name === exercise.name && (!side || (set.side || "Both") === side) &&
        !setIssue(set, exercise)),
    }))
    .filter((session) => session.sets.length);
}

export function priorWorkingSets(log: Workout[], exercise: Movement, now = Date.now()) {
  return workingSessions(log, exercise, now)[0]?.sets ?? [];
}

export function draftWorkoutSet(name: string, prior: SetLog[], index: number): SetLog {
  const last = prior[index] ?? prior.at(-1);
  return { name, reps: last?.reps ?? 0, kg: last?.kg ?? 0, side: last?.side, rpe: 0 };
}

type SetTip = { reps: number; kg?: number; effort: string; reason: string };

export function recommendSet(
  exercise: Movement,
  profile: Pick<Profile, "goal" | "experience" | "units">,
  log: Workout[],
  side: SetLog["side"] = "Both",
  now = Date.now(),
): SetTip {
  const limits = setLimits(exercise);
  const [recent, ...older] = workingSessions(log, exercise, now, side);
  const last = recent?.sets.at(-1);
  const effort = "6–7";
  if (limits.quantity === "Minutes")
    return { reps: last?.reps ?? 5, effort: "4–6", reason: last
      ? "Start with your last duration at a manageable pace."
      : "Begin at an easy pace. Include recovery time between harder intervals." };
  if (limits.quantity === "Holds")
    return { reps: last?.reps ?? 1, kg: last?.kg ?? 0, effort, reason: last
      ? "Repeat your last controlled set of holds."
      : "Start with one short, controlled hold and stop before your form changes." };

  const compound = exercise.pattern.includes("compound");
  const strength = profile.goal === "Strength" && compound;
  const experienced = profile.experience === "Intermediate" || profile.experience === "Advanced";
  const low = strength ? (experienced ? 5 : 6) : compound ? 8 : 10;
  const high = strength ? (experienced ? 6 : 8) : compound ? 12 : 15;

  if (!last) {
    const bodyweight = exercise.equipment === "bodyweight";
    const dumbbell = exercise.equipment === "dumbbell";
    const imperial = profile.units === "Imperial";
    const light = compound ? (imperial ? 5 : 2) : (imperial ? 2.5 : 1);
    return {
      reps: bodyweight && /pull[ -]?up|chin[ -]?up|muscle[ -]?up|pistol squat/i.test(exercise.name) ? Math.min(low, 3) : low,
      kg: bodyweight ? 0 : dumbbell ? light / weightFactor(profile.units) : undefined,
      effort,
      reason: bodyweight
        ? "Start without added load. Use an easier variation if needed."
        : dumbbell
          ? "Log the weight of one dumbbell. Go lighter if you can’t control every rep."
          : exercise.equipment === "barbell"
            ? "Start with an unloaded bar you can control, or use a lighter bar."
            : "Start at a light resistance setting you can control.",
    };
  }

  if (last.rpe >= 9)
    return { reps: Math.max(1, Math.min(high, last.reps - 1)), kg: last.kg, effort,
      reason: "Last time was hard. Start with fewer reps or choose a lighter load." };
  if (last.rpe <= 7 && last.reps < high)
    return { reps: last.reps + 1, kg: last.kg, effort,
      reason: "Your last set left room for one more clean rep at the same load." };

  const previous = older.find(({ at }) => recent.at - at >= 20 * 60 * 60 * 1000)?.sets.at(-1);
  const increment = weightStep(exercise, profile.units) / weightFactor(profile.units);
  if (last.rpe <= 7 && last.reps >= high && previous && previous.rpe <= 7 && previous.reps >= high &&
      previous.kg === last.kg && last.kg > 0 && increment <= last.kg * 0.05 &&
      last.kg + increment <= limits.maxKg)
    return { reps: low, kg: last.kg + increment, effort,
      reason: "You reached the top of the rep range twice. Try a small increase only if it’s available and your form stays steady." };

  return { reps: Math.min(last.reps, high), kg: last.kg, effort,
    reason: last.rpe <= 7 && last.reps >= high
      ? "Repeat this set before adding load. Keep a few clean reps in reserve."
      : "Repeat your last load. Keep a few clean reps in reserve." };
}
