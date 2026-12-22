import type { Data } from "../../app/data";
import { type Exercise, type State } from "../../domain/engine";
import { type Entry } from "../../domain/tracking";
import { weightFactor } from "../../shared/format";

export type JournalProps = {
  d: Data;
  save: (v: Partial<Data>, success?: string) => Promise<boolean>;
  time: number;
  lib: Exercise[];
  state: State;
  open: (v: string) => void;
  navigate: (n: number) => void;
  profile: (nutrition?: boolean) => void;
  startPlan: (date?: string) => void;
  viewMuscle: (region: string) => void;
};
export const f = (n: number) => Math.round(n).toLocaleString();
export const labels: Record<string, string> = {
  weight: "Weight (kg)",
  waist: "Waist (cm)",
  chest: "Chest (cm)",
  arms: "Arm (cm)",
  thighs: "Thigh (cm)",
  calves: "Calf (cm)",
  bodyFat: "Body fat (%)",
  sleep: "Sleep (hours)",
  quality: "Sleep quality / 5",
  energy: "Energy / 5",
  steps: "Steps",
  water: "Water (ml)",
  soreness: "Soreness / 5",
};
export function entryFactor(field: string, units: string) {
  if (field === "weight") return weightFactor(units);
  if (units === "Imperial" && ["waist", "chest", "arms", "thighs", "calves"].includes(field)) return 1 / 2.54;
  return 1;
}
export function entryLabel(field: string, units: string) {
  const label = labels[field];
  return units === "Imperial" ? label.replace("(kg)", "(lb)").replace("(cm)", "(in)") : label;
}
export function storeEntry(d: Data, entry: Entry) {
  return [...(d.entries || []).filter((e) => e.day !== entry.day), entry].sort(
    (a, b) => a.day.localeCompare(b.day),
  );
}
