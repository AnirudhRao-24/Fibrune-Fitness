import { Dropdown } from "../../components/Dropdown";
import { useEffect, useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { Bar } from "../../components/charts";
import { type SetLog } from "../../domain/engine";
import { progress } from "../../domain/planning";
import { clock, previous } from "../../domain/tracking";
import { SidePicker as Side } from "./SidePicker";

export function GymMode({ sets, change, d, save, open, navigate, lib }: Props) {
  const [permission, ask] = useState(
      "Notification" in window ? Notification.permission : "denied",
    ),
    [t, tick] = useState(Date.now),
    [index, set] = useState(
      Math.max(
        0,
        sets.findIndex((s) => !s.done),
      ),
    );
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 400);
    return () => clearInterval(id);
  }, []);
  const s = sets[index],
    remain = Math.max(0, d.restEnd - t),
    n = sets.filter((x) => x.done).length;
  const imp = d.p.units === "Imperial",
    factor = imp ? 2.20462 : 1;
  const update = (patch: Partial<SetLog>) =>
    change(sets.map((x, i) => (i === index ? { ...x, ...patch } : x)));
  if (!s)
    return (
      <>
        <p>
          Choose movements for your workout first. Gym mode shows one set at a
          time and counts down your rest.
        </p>
        <button
          className="primary"
          onClick={() => {
            navigate(1);
            open("Exercise library");
          }}
        >
          Add exercise
        </button>
        <button onClick={() => open("Plan week")}>Load a plan</button>
      </>
    );
  return (
    <div className="gymUI">
      <div className="sRow">
        <small>
          {n} of {sets.length} completed
        </small>
        <strong>{d.live ? clock(t - d.live) : "Draft"}</strong>
      </div>
      <Bar value={(n * 100) / sets.length} />
      <Dropdown
        aria-label="Current set"
        value={index}
        onChange={(e) => set(+e.target.value)}
      >
        {sets.map((x, i) => (
          <option key={i} value={i}>
            {x.done ? "✓ " : ""}
            {i + 1} · {x.name}
          </option>
        ))}
      </Dropdown>
      <h3>{s.name}</h3>
      {lib.find((x) => x.name === s.name)?.pattern !== "cardio" && (
        <p>
          {progress(
            previous(d.log, s.name).filter(
              (x) => (x.side || "Both") === (s.side || "Both"),
            ),
          )}
        </p>
      )}
      {(["reps", "kg", "rpe"] as const).map((k) => {
        const label =
            k === "reps"
              ? lib.find((e) => e.name === s.name)?.pattern === "cardio"
                ? "Minutes"
                : "Reps"
              : k === "kg"
                ? imp
                  ? "lb"
                  : "kg"
                : "Effort / 10",
          v = k === "kg" ? +(s.kg * factor).toFixed(2) : s[k],
          step = k === "kg" ? (imp ? 5 : 2.5) : 1;
        const input = (a: number) =>
          update({
            [k]:
              Math.min(
                k === "rpe" ? 10 : k === "reps" ? 1000 : 1500,
                Math.max(0, a),
              ) / (k === "kg" ? factor : 1),
          });
        return (
          <div className="sRow" key={k}>
            <strong>{label}</strong>
            <button
              disabled={s.done}
              aria-label={"Decrease " + label}
              onClick={() => input(v - step)}
            >
              −
            </button>
            <input
              aria-label={label}
              type="number"
              disabled={s.done}
              placeholder="0"
              value={v || ""}
              onChange={(e) => input(+e.target.value)}
            />
            <button
              disabled={s.done}
              aria-label={"Increase " + label}
              onClick={() => input(v + step)}
            >
              +
            </button>
          </div>
        );
      })}
      <Side s={s} update={update} />
      {remain > 0 && (
        <div role="status" className="sRow">
          <h3>Rest · {clock(remain)}</h3>
          <button onClick={() => save({ restEnd: 0 })}>Skip rest</button>
        </div>
      )}
      <button
        className="primary wide"
        disabled={!s.done && (!s.reps || !s.rpe || s.rpe < 1)}
        onClick={() => {
          update({ done: !s.done });
          save({
            live: d.live || Date.now(),
            restEnd: s.done ? 0 : Date.now() + (d.rest || 90) * 1000,
          });
          const next = sets.findIndex((x, i) => i !== index && !x.done);
          if (!s.done && next >= 0) set(next);
        }}
      >
        {s.done ? "Undo set" : "Complete set"}
      </button>
      {permission === "default" && (
        <button
          onClick={async () => ask(await Notification.requestPermission())}
        >
          Enable rest notifications
        </button>
      )}
      {d.restEnd > 0 && !remain && <p role="status">Rest complete</p>}
      <button className="wide" onClick={() => navigate(1)}>
        Review & finish in Train
      </button>
    </div>
  );
}
