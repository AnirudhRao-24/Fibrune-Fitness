import { z } from "zod";
import { hours, muscles } from "../domain/engine.ts";
import { hasSafeStoredJpeg, maxAvatarLength } from "../shared/images.ts";
import type { RecordSet } from "./session";

export const maxJournalBytes = 48_000_000;
export const maxNameLength = 160;
export const maxNotesLength = 4_000;

const name = z.string().max(maxNameLength);
const label = z.string().max(160);
const number = (min: number, max: number) => z.number().min(min).max(max);
const at = z.number().int().min(0).max(253402300799999);
const day = z.iso.date();
const muscle = z.string().refine((value) => muscles.includes(value));
const unit = z.enum(["g", "units", "tbsp", "ml"]);
const profile = z.object({
  name,
  age: number(0, 130).default(0),
  height: number(0, 350).default(0),
  weight: number(0, 1_000).default(0),
  sex: label.default(""),
  experience: label.default(""),
  goal: label.default(""),
  gear: z.array(label).max(40).default([]),
  notes: z.string().max(maxNotesLength).default(""),
  bodyFat: z.string().max(32).default(""),
  units: z.enum(["Metric", "Imperial"]).default("Metric"),
  sleep: number(0, 24).default(0),
  activity: number(0, 5).default(0),
  offset: number(-5_000, 5_000).default(0),
  protein: number(0, 20).default(0),
  fat: number(0, 20).default(0),
});
const set = z.object({
  name,
  done: z.boolean().optional(),
  side: z.enum(["Both", "Left", "Right"]).optional(),
  reps: number(0, 10_000),
  kg: number(0, 10_000),
  rpe: number(0, 10),
});
const workout = z.object({
  at,
  duration: number(0, 604_800).optional(),
  recordedSleep: number(0, 24).optional(),
  profile: profile.optional(),
  sets: z.array(set).max(250),
});
const food = z.object({
  name,
  portion: label.optional(),
  group: label.optional(),
  source: label.optional(),
  kcal: number(0, 10_000),
  protein: number(0, 1_000),
  carbs: number(0, 1_000),
  fat: number(0, 1_000),
  fiber: number(0, 1_000),
  grams: z.partialRecord(unit, number(0.0001, 100_000)),
});
const item = z.object({ food, qty: number(0, 100_000), unit }).refine(
  ({ food, unit }) => unit === "g" || food.grams[unit] !== undefined,
);
const meal = z.object({
  name,
  at,
  category: label.optional(),
  items: z.array(item.refine(({ qty }) => qty > 0)).max(250),
});
const exercise = z.object({
  name,
  equipment: label,
  pattern: label,
  cues: z.string().max(maxNotesLength),
  primaryMuscles: z.array(muscle).max(muscles.length),
  secondaryMuscles: z.array(muscle).max(muscles.length),
  weights: z.record(muscle, number(0, 5)),
  multiplier: number(0, 5),
});
const entry = z.object({
  day,
  bpm: number(0, 300).optional(),
  weight: number(0, 1_000).optional(),
  waist: number(0, 600).optional(),
  chest: number(0, 600).optional(),
  arms: number(0, 600).optional(),
  thighs: number(0, 600).optional(),
  calves: number(0, 600).optional(),
  bodyFat: number(0, 100).optional(),
  sleep: number(0, 24).optional(),
  quality: number(0, 5).optional(),
  energy: number(0, 5).optional(),
  steps: number(0, 200_000).optional(),
  water: number(0, 30_000).optional(),
  soreness: number(0, 5).optional(),
  region: label.optional(),
  notes: z.string().max(maxNotesLength).optional(),
});
const plan = z.object({
  title: name,
  light: z.boolean().optional(),
  moves: z.array(z.object({ name, count: z.number().int().min(1).max(12) })).max(100),
});
function dictionary<K extends z.ZodType<string, string>, V extends z.ZodType>(
  key: K,
  value: V,
  limit: number,
) {
  return z.record(key, value).refine((object) => Object.keys(object).length <= limit);
}
const data = z.object({
  p: profile,
  avatar: z.string().max(maxAvatarLength).refine(hasSafeStoredJpeg).optional(),
  log: z.array(workout).max(20_000),
  meals: z.array(meal).max(30_000),
  templates: z.array(workout).max(1_000).default([]),
  plates: z.array(meal).max(1_000).default([]),
  custom: z.array(exercise).max(1_000).default([]),
  extra: z.array(food).max(5_000).default([]),
  live: at.default(0),
  restEnd: at.default(0),
  rest: number(0, 3_600).optional(),
  entries: z.array(entry).max(15_000).optional(),
  rules: z.record(muscle, number(0.1, 1_000)).default(hours)
    .transform((rules) => ({ ...hours, ...rules })),
  setup: z.boolean().optional(),
  demo: z.boolean().optional(),
  favorites: z.array(name).max(1_000).optional(),
  favoriteMeals: z.array(at).max(5_000).optional(),
  codes: dictionary(z.string().regex(/^(?:\d{8}|\d{12,14})$/), food, 5_000).optional(),
  plans: dictionary(day, plan, 5_000).optional(),
  feedback: z.array(z.object({
    name: muscle, at, actual: number(0.01, 240), rule: number(0.1, 1_000),
    base: number(0.01, 2_000),
  })).max(5_000).optional(),
  photos: dictionary(day, z.string().max(150_000).refine(hasSafeStoredJpeg), 8).optional(),
  cycles: dictionary(day, z.object({
    start: z.boolean(),
    symptoms: z.string().max(maxNotesLength),
  }), 15_000).optional(),
  mealDraft: z.object({
    name,
    at: at.optional(),
    date: day.optional(),
    category: label.optional(),
    editingAt: at.optional(),
    items: z.array(item).max(250),
  }).optional(),
});
const journal = z.object({ data, draft: z.array(set).max(250) });
const backup = journal.extend({ format: z.literal("Fibrune-2") });

export function validateJournal(value: unknown): RecordSet {
  const result = journal.safeParse(value);
  if (!result.success) throw Error("The journal contains invalid data or exceeds a storage limit.");
  return result.data;
}

export function readJournalJson(text: string): unknown {
  if (text.length > maxJournalBytes) throw Error("This journal is too large to open.");
  return JSON.parse(text, (key, value: unknown) => {
    if (key === "__proto__" || key === "constructor" || key === "prototype")
      throw Error("The journal contains an invalid field.");
    return value;
  });
}

export function readBackup(text: string): RecordSet {
  const result = backup.safeParse(readJournalJson(text));
  if (!result.success) throw Error("This backup contains invalid data or exceeds a storage limit.");
  return { data: result.data.data, draft: result.data.draft };
}
