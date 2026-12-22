import {
  Activity,
  CalendarRange,
  Camera,
  ChartSpline,
  ChevronRight,
  Disc3,
  Dumbbell,
  Flower2,
  SlidersHorizontal,
  UtensilsCrossed,
  Watch,
} from "lucide-react";
import { day } from "../domain/tracking";
import { CycleJournal } from "../features/health/CycleJournal";
import { Wearables } from "../features/health/Wearables";
import { MealPlanner } from "../features/nutrition/MealPlanner";
import { ProgressPhotos } from "../features/progress/ProgressPhotos";
import { Strength } from "../features/progress/Strength";
import { Readiness } from "../features/recovery/Readiness";
import { RecoveryHistory } from "../features/recovery/RecoveryHistory";
import { GymMode } from "../features/training/GymMode";
import { PlateCalculator } from "../features/training/PlateCalculator";
import { WeeklyPlanner } from "../features/training/WeeklyPlanner";
import type { Data } from "./data";
import { type PanelProps as Props } from "./panelTypes";

const panels = [
  ["Plan week", CalendarRange, WeeklyPlanner],
  ["Readiness", Activity, Readiness],
  ["Gym mode", Dumbbell, GymMode],
  ["Plates", Disc3, PlateCalculator],
  ["Strength", ChartSpline, Strength],
  ["Photos", Camera, ProgressPhotos],
  ["Cycle", Flower2, CycleJournal],
  ["Wearables", Watch, Wearables],
  ["Meal planner", UtensilsCrossed, MealPlanner],
  ["Recovery history", SlidersHorizontal, RecoveryHistory],
] as const;
export const actions = panels.map(([name]) => name);
export function Shelf({
  tab,
  open,
  d,
}: {
  tab: number;
  open: Props["open"];
  d: Data;
}) {
  const ids = [[], [0, 2, 3], [8], [0, 1], [4, 5, 9], [7, 6]][tab];
  if (!ids.length) return null;
  return (
    <div className="toolShelf">
      {ids.map((i) => {
        const [name, Icon] = panels[i];
        return (
          <button key={name} aria-label={name} onClick={() => open(name)}>
            <Icon />
            {name}
            {i === 0 && d.plans?.[day()] && (
              <small>{d.plans[day()].title}</small>
            )}
            <ChevronRight />
          </button>
        );
      })}
    </div>
  );
}
export function Studio({ modal, ...props }: Props & { modal: string }) {
  const Panel = panels.find(([name]) => name === modal)?.[2];
  return Panel ? (
    <div className="studio" key={modal}>
      <Panel {...props} />
    </div>
  ) : null;
}
