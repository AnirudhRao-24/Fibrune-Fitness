import type { Data } from "../../app/data";
import { type Exercise, type State } from "../../domain/engine";
import { type Entry } from "../../domain/tracking";

export type JournalProps = {
  d: Data;
  save: (v: Partial<Data>) => void;
  time: number;
  lib: Exercise[];
  state: State;
  open: (v: string) => void;
  navigate: (n: number) => void;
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
export function storeEntry(d: Data, entry: Entry) {
  return [...(d.entries || []).filter((e) => e.day !== entry.day), entry].sort(
    (a, b) => a.day.localeCompare(b.day),
  );
}
