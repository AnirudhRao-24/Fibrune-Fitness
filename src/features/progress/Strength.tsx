import { Dropdown } from "../../components/Dropdown";
import { useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { Bar, Line } from "../../components/charts";
import { type SetLog } from "../../domain/engine";
import { estimated } from "../../domain/planning";
import { setLimits } from "../../domain/workoutSets";
import { formatMeasurement, print, round, weightFactor, weightUnit } from "../../shared/format";
import { SetRecommendation } from "../training/SetEntry";

export function Strength({ d, lib, open }: Props) {
  const [name, set] = useState(""),
    [side, which] = useState<NonNullable<SetLog["side"]>>("Both");
  const list = [
    ...new Set(d.log.flatMap((w) => w.sets.map((s) => s.name))),
  ].sort();
  if (!list.length)
    return (
      <p>
        Finish your first workout to see personal records and strength trends.
      </p>
    );
  const m = name || list[0],
    ex = lib.find((e) => e.name === m);
  const rows = d.log
    .map((w) => ({ at: w.at, sets: w.sets.filter((s) => s.name === m) }))
    .filter((w) => w.sets.length)
    .sort((a, b) => a.at - b.at);
  const sets = rows.flatMap((w) => w.sets),
    split = sets.some((s) => s.side && s.side !== "Both");
  const selected =
    split && sets.some((s) => (s.side || "Both") === side)
      ? side
      : sets[0].side || "Both";
  const filtered = rows
    .map((w) => ({
      ...w,
      sets: w.sets.filter((s) => (s.side || "Both") === selected),
    }))
    .filter((w) => w.sets.length);
  const unit = " " + weightUnit(d.p.units),
    factor = weightFactor(d.p.units);
  const series = filtered.map((w) => ({
    ...w,
    top: Math.max(...w.sets.map((s) => s.kg)) * factor,
    max: Math.max(...w.sets.map(estimated)) * factor,
    reps: Math.max(...w.sets.map((s) => s.reps)),
  }));
  const quantity = setLimits(ex).quantity;
  const weighted = quantity !== "Minutes" && series.some((x) => x.top > 0),
    canEstimate =
      weighted &&
      quantity === "Reps" &&
      ex?.equipment !== "bodyweight" &&
      series.some((x) => x.max > 0);
  const recent = series.filter((x) => !canEstimate || x.max > 0).slice(-12);
  const vals = recent.map((x) =>
    canEstimate ? x.max : weighted ? x.top : x.reps,
  );
  const u = weighted ? unit : quantity === "Minutes" ? " min" : " " + quantity.toLowerCase();
  return (
    <>
      <Dropdown
        aria-label="Exercise"
        value={m}
        onChange={(e) => {
          set(e.target.value);
          which("Both");
        }}
      >
        {list.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </Dropdown>
      {split && (
        <div className="sRow">
          {(["Both", "Left", "Right"] as const).map((k) => {
            const items = sets.filter((s) => (s.side || "Both") === k);
            return (
              items.length > 0 && (
                <button
                  key={k}
                  aria-pressed={selected === k}
                  onClick={() => which(k)}
                >
                  {k} · {items.length} {items.length === 1 ? "set" : "sets"}
                </button>
              )
            );
          })}
        </div>
      )}
      {split &&
        ["Left", "Right"].every((side) =>
          sets.some((s) => s.side === side),
        ) && (
          <div>
            <small>Side comparison · best logged load or reps</small>
            {["Left", "Right"].map((k) => {
              const metric = (s: SetLog) =>
                sets.some((x) => x.side && x.side !== "Both" && x.kg > 0)
                  ? s.kg * factor
                  : s.reps;
              const best = Math.max(
                ...sets.filter((s) => s.side === k).map(metric),
              );
              const max = Math.max(
                ...sets.filter((s) => s.side && s.side !== "Both").map(metric),
              );
              return (
                <div className="sRow movement" key={k}>
                  <b>{k}</b>
                  <Bar value={(best * 100) / max} blue={k === "Right"} />
                  <b>
                  {round(best)}
                    {sets.some((x) => x.side && x.side !== "Both" && x.kg > 0)
                      ? unit
                    : quantity === "Minutes" ? " min" : " " + quantity.toLowerCase()}
                  </b>
                </div>
              );
            })}
          </div>
        )}
      <h3>
        {canEstimate
          ? "Estimated one-rep max"
          : weighted
            ? "Top load"
            : "Best set"}{" "}
        · {round(vals.at(-1)!)}
        {u}
      </h3>
      <Line values={vals} unit={u} />
      <div className="sRow">
        <small>{print(recent[0].at)}</small>
        <small>{print(recent.at(-1)!.at)}</small>
      </div>
      <p>
        Personal best ·{" "}
        {formatMeasurement(Math.max(...series.map((x) => (weighted ? x.top : x.reps))))}
        {u}
        {canEstimate
          ? " lifted. Trend uses Epley estimates for sets of 1–10 reps."
          : ""}
      </p>
      {ex && (
        <>
          <h3>Next session</h3>
          <SetRecommendation exercise={ex} profile={d.p} log={d.log} side={selected} />
        </>
      )}
      {series
        .slice(-6)
        .reverse()
        .map((x) => (
          <div className="sRow movement" key={x.at}>
            <small>{print(x.at)}</small>
            <span>
              {x.sets
                .map(
                  (s) =>
                    (s.kg ? round(s.kg * factor) + unit + " × " : "") + s.reps,
                )
                .join(" / ")}
            </span>
          </div>
        ))}
      <button onClick={() => open("Plan week")}>Plan next session</button>
    </>
  );
}
