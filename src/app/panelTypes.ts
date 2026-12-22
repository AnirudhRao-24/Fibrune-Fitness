import {
  type Exercise,
  type Item,
  type SetLog,
  type State,
} from "../domain/engine";
import type { Data } from "./data";

export type PanelProps = {
  d: Data;
  save: (patch: Partial<Data>, success?: string) => Promise<boolean>;
  time: number;
  lib: Exercise[];
  state: State;
  open: (s: string) => void;
  viewMuscle: (region: string) => void;
  navigate: (i: number) => void;
  sets: SetLog[];
  change: (s: SetLog[]) => void;
  preview: (e: Exercise, offset: number) => void;
  meal: (a: Item[], name: string) => void;
};
