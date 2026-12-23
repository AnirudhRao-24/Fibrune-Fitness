import { type Entry } from "../domain/tracking";

import catalog from "../../assets/data/catalog.json";
import {
  exercise,
  hours,
  type Exercise,
  type Food,
  type Meal,
  type Item,
  type Profile,
  type Workout,
} from "../domain/engine";
import { type Extras } from "../domain/planning";

export const seed = catalog.map(exercise),
  gear = ["bodyweight", "barbell", "dumbbell", "cable", "machine"],
  goals = [
    "Hypertrophy",
    "Strength",
    "General fitness",
    "Fat loss",
    "Recomposition",
  ];
export const base: Profile = {
  name: "",
  age: 0,
  height: 0,
  weight: 0,
  experience: "",
  sex: "",
  sleep: 0,
  gear: [],
  goal: "",
  bodyFat: "",
  notes: "",
  units: "Metric",
  activity: 0,
  offset: 0,
  protein: 0,
  fat: 0,
};
export type Data = Extras & {
  avatar?: string;
  mealDraft?: { name: string; items: Item[]; date?: string; category?: string; editingAt?: number };
  favoriteMeals?: number[];
  setup?: boolean;
  entries?: Entry[];
  live: number;
  rest?: number;
  restEnd: number;
  codes?: Record<string, Food>;
  p: Profile;
  favorites?: string[];
  log: Workout[];
  meals: Meal[];
  custom: Exercise[];
  extra: Food[];
  plates: Meal[];
  templates: Workout[];
  rules: typeof hours;
};
export function init(): Data {
  return {
    p: base,
    entries: [],
    live: 0,
    restEnd: 0,
    rest: 90,
    codes: {},
    log: [],
    meals: [],
    custom: [],
    extra: [],
    plates: [],
    templates: [],
    rules: hours,
  };
}
