import { Check, Dumbbell, Plus, ScanLine, Star, Trash2, X } from "lucide-react";
import React, { useState } from "react";
import { type Workspace } from "../../app/useWorkspace";
import { date, num } from "../../components/fields";
import { clock, day, logTime, previous } from "../../domain/tracking";
import { Demo } from "./Demo";
import { Live } from "./Live";
import { SidePicker as Side } from "./SidePicker";

import { progress } from "../../domain/planning";
import { muscleLabel } from "../body/regions";
import { formatMeasurement } from "../../shared/format";
import { validSets, WorkoutCorrection } from "./WorkoutCorrection";

export function TrainPage({
  d,
  open,
  sets,
  change,
  tell,
  save,
  p,
  log,
  lib,
  factor,
  navigate,
  preview,
  add,
  finishSets,
  favorites,
  remove,
  pending,
  startPlan,
}: Workspace) {
  const [workoutDate, setWorkoutDate] = useState(day());
  const [editing, edit] = useState<number>();
  return (
    <div className="dashboard trainingBoard">
      <article className="workPanel">
        <h2>
          <Dumbbell />
          Workout logger
          <small className="libraryCount">{lib.length} exercises</small>
        </h2>
        <div className="sessionBand">
          <div><strong>{new Set(sets.map((entry) => entry.name)).size}</strong><small>Exercises</small></div>
          <div><strong>{sets.length}</strong><small>Sets in draft</small></div>
          <div><strong>{sets.filter((entry) => entry.done).length}</strong><small>Completed</small></div>
        </div>
        {!sets.length && (
          <p>
            Choose an exercise, enter your sets and finish to save. Start the
            timer for live tracking.
          </p>
        )}
        {favorites.length > 0 && (
          <div className="pins">
            {favorites.map((name) => (
              <button key={name} onClick={() => add(name)}>
                <Star />
                {name}
                <Plus />
              </button>
            ))}
          </div>
        )}
        <Live d={d} save={save} sets={sets} />
        {!sets.length && !d.live && !!d.plans?.[day()]?.moves.length && (
          <button className="primary" onClick={() => startPlan()}>
            Start today’s workout
          </button>
        )}
        {sets.length > 0 && (
          <small className="setHint">
            Reps and effort (RPE 1–10) are required. Leave weight blank for
            bodyweight sets.
          </small>
        )}
        {sets.map((s, i) => {
          const e = lib.find((x) => x.name === s.name)!;
          const prior = previous(log, s.name);
          return (
            <React.Fragment key={i}>
              {sets[i - 1]?.name !== s.name && (
                <details>
                  <summary>{s.name}</summary>
                  <p>
                    {e.primaryMuscles.map(muscleLabel).join(", ")} ·{" "}
                    {e.equipment} · {e.pattern}
                  </p>
                  <Demo ex={e} />
                  <button className="link" onClick={() => preview(e)}>
                    <ScanLine /> View muscles in 3D
                  </button>
                </details>
              )}
              {prior.length > 0 && sets[i - 1]?.name !== s.name && (
                <p className="prior">
                  Last ·{" "}
                  {prior
                    .map(
                      (a) =>
                        +(a.kg * factor).toFixed(1) +
                        (factor === 1 ? " kg" : " lb") +
                        " × " +
                        a.reps,
                    )
                    .join(" / ")}
                </p>
              )}
              <div className="setMeta">
                <Side
                  s={s}
                  update={(patch) =>
                    change(
                      sets.map((a, j) => (j === i ? { ...a, ...patch } : a)),
                    )
                  }
                />
                {i === 0 || sets[i - 1].name !== s.name ? (
                  <small>
                    {e.pattern !== "cardio" &&
                      progress(
                        prior.filter(
                          (a) => (a.side || "Both") === (s.side || "Both"),
                        ),
                      )}
                  </small>
                ) : null}
              </div>
              <div className={"fields " + (s.done ? "complete" : "")}>
                {d.live ? (
                  <button
                    className="done"
                    aria-label={"Complete set " + (i + 1)}
                    aria-pressed={!!s.done}
                    onClick={() => {
                      if (
                        !s.done &&
                        (!(s.reps > 0) || s.kg < 0 || s.rpe < 1 || s.rpe > 10)
                      )
                        return tell("Enter a valid set first.");
                      change(
                        sets.map((a, j) =>
                          i === j ? { ...s, done: !s.done } : a,
                        ),
                      );
                      save({
                        restEnd: s.done
                          ? 0
                          : Date.now() + (d.rest || 90) * 1000,
                      });
                    }}
                  >
                    {s.done ? <Check /> : i + 1}
                  </button>
                ) : (
                  <b>#{i + 1}</b>
                )}
                {(["reps", "kg", "rpe"] as const).map((k) => (
                  <label key={k}>
                    {k === "kg"
                      ? factor === 1
                        ? "kg"
                        : "lb"
                      : k === "reps" && e.pattern === "cardio"
                        ? "minutes"
                        : k}
                    {num(
                      k === "kg" ? +(s.kg * factor).toFixed(2) : s[k],
                      (v) =>
                        change(
                          sets.map((a, j) =>
                            j === i
                              ? { ...a, [k]: k === "kg" ? v / factor : v }
                              : a,
                          ),
                        ),
                      k === "kg" ? 0 : 1,
                      k === "rpe" ? 10 : 1000,
                    )}
                  </label>
                ))}
                <button
                  title="Duplicate set"
                  onClick={() =>
                    change([
                      ...sets.slice(0, i + 1),
                      { ...s, done: false },
                      ...sets.slice(i + 1),
                    ])
                  }
                >
                  <Plus />
                </button>
                <button
                  title="Remove"
                  onClick={() => change(sets.filter((_, j) => i !== j))}
                >
                  <X />
                </button>
              </div>
            </React.Fragment>
          );
        })}
        {d.live > 0 && (
          <p>
            Check off each completed set to start rest. Only checked sets are
            saved in live mode.
          </p>
        )}
        {!!sets.length && (
          <div className="row">
            {!d.live && (
              <label>
                Workout date{" "}
                <input
                  type="date"
                  required
                  value={workoutDate}
                  max={day()}
                  onChange={(event) => setWorkoutDate(event.target.value)}
                />
              </label>
            )}
            <button onClick={() => open("Exercise library")}>
              <Plus />
              Exercise
            </button>
            <button
              disabled={!sets.length}
              onClick={() => {
                void save(
                  {
                    templates: [
                      ...d.templates,
                      {
                        at: Date.now(),
                        sets: sets.map((s) => ({ ...s, done: false })),
                      },
                    ],
                  },
                  "Template saved",
                );
              }}
            >
              Save template
            </button>
            <button
              className="primary"
              disabled={!finishSets.length || pending}
              onClick={() => {
                if (!validSets(finishSets))
                  return tell("Check reps, load and RPE (1–10).");
                if (
                  d.live &&
                  finishSets.length < sets.length &&
                  !confirm(
                    "Log completed sets only and discard the unchecked sets?",
                  )
                )
                  return;
                const now = Date.now();
                const at = d.live ? now : logTime(workoutDate, now);
                if (at === undefined)
                  return tell("Choose a valid workout date.");
                const duration = d.live ? Math.round((now - d.live) / 1000) : 0;
                const records = [
                  ...new Set(
                    finishSets
                      .filter(
                        (s) =>
                          s.kg > 0 &&
                          log.some((w) =>
                            w.sets.some((a) => a.name === s.name),
                          ) &&
                          log.every((w) =>
                            w.sets.every(
                              (a) => a.name !== s.name || a.kg < s.kg,
                            ),
                          ),
                      )
                      .map((s) => s.name),
                  ),
                ];
                navigate(3);
                void save(
                  {
                    log: [
                      ...log,
                      {
                        sets: finishSets.map((s) => ({
                          ...s,
                          done: false,
                        })),
                        at,
                        profile: p,
                        duration,
                      },
                    ].sort((a, b) => a.at - b.at),
                    live: 0,
                    restEnd: 0,
                  },
                  "Workout saved · " +
                    finishSets.length +
                    " sets" +
                    (duration ? " · " + clock(duration * 1000) : "") +
                    (records.length
                      ? " · Load record: " + records.join(", ")
                      : ""),
                  [],
                );
              }}
            >
              Finish workout
            </button>
          </div>
        )}
      </article>
      <aside>
        <article>
          <h2>Templates</h2>
          {!d.templates.length && <p>Save a session to reuse its sets here.</p>}
          {d.templates.map((w, i) => (
            <button key={i} onClick={() => change([...sets, ...w.sets])}>
              <Plus />
              {w.sets[0].name} · {w.sets.length} sets
            </button>
          ))}
        </article>
        <article>
          <h2>Training history</h2>
          {!log.length && <p>Your completed workouts will appear here.</p>}
          {[...log].reverse().map((w) => (
            <details key={w.at}>
              <summary>
                {date(w.at)} · {w.sets.length} sets
              </summary>
              <div className="row">
                <button onClick={() => edit(w.at)}>Edit workout</button>
                <button
                  onClick={() =>
                    change([
                      ...sets,
                      ...w.sets.map((s) => ({ ...s, done: false })),
                    ])
                  }
                >
                  Repeat session
                </button>
                <button onClick={() => remove(w)} aria-label="Remove workout">
                  <Trash2 />
                  Remove
                </button>
                {!!w.duration && <small>{clock(w.duration * 1000)}</small>}
              </div>
              {editing === w.at && (
                <WorkoutCorrection
                  workout={w}
                  log={log}
                  feedback={d.feedback}
                  units={p.units}
                  library={lib}
                  close={() => edit(undefined)}
                  save={save}
                />
              )}
              {w.sets.map((s, j) => (
                <p key={j}>
                  {s.name} · {s.reps}{" "}
                  {lib.find((e) => e.name === s.name)?.pattern === "cardio"
                    ? "min"
                    : "reps"}{" "}
                  · {formatMeasurement(s.kg * factor)}{" "}
                  {factor === 1 ? "kg" : "lb"} · RPE {s.rpe}
                  {s.side && s.side !== "Both" ? " · " + s.side : ""}
                </p>
              ))}
            </details>
          ))}
        </article>
      </aside>
    </div>
  );
}
