import { Dropdown } from "../../components/Dropdown";
import { useEffect, useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { Bar } from "../../components/charts";
import { type SetLog } from "../../domain/engine";
import { clock } from "../../domain/tracking";
import { setIssue } from "../../domain/workoutSets";
import { SetFeedback, SetInputs, SetRecommendation } from "./SetEntry";
import { SidePicker as Side } from "./SidePicker";

export function GymMode({ sets, change, d, save, open, navigate, lib }: Props) {
  const [t, tick] = useState(Date.now),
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
  const exercise = lib.find((entry) => entry.name === s.name);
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
      {exercise && <SetRecommendation exercise={exercise} profile={d.p} log={d.log}
        side={s.side} apply={s.done ? undefined : update} />}
      <SetInputs set={s} exercise={exercise} units={d.p.units} update={update} steppers />
      <SetFeedback set={s} exercise={exercise} units={d.p.units} />
      <Side s={s} update={update} />
      {remain > 0 && (
        <div role="status" className="sRow">
          <h3>Rest · {clock(remain)}</h3>
          <button onClick={() => save({ restEnd: 0 })}>Skip rest</button>
        </div>
      )}
      <button
        className="primary wide"
        disabled={!s.done && !!setIssue(s, exercise, d.p.units)}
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
      <button className="link" onClick={() => open("Notifications")}>Rest alert settings</button>
      {d.restEnd > 0 && !remain && <p role="status">Rest complete</p>}
      <button className="wide" onClick={() => navigate(1)}>
        Review & finish in Train
      </button>
    </div>
  );
}
