import { ArrowRight, Dumbbell } from "lucide-react";
import React from "react";
import type { Workspace } from "../../app/useWorkspace";
import { date } from "../../components/fields";
import { gymRegions, muscleLabel } from "./regions";

const Anatomy = React.lazy(() =>
  import("./Anatomy").then((module) => ({ default: module.Anatomy })),
);

export function BodyPage({
  tab,
  heat,
  offset,
  shift,
  focus,
  showMovement,
  open,
  shown,
  state,
  log,
  navigate,
  warm,
}: Workspace) {
  const tracked = log.length > 0;
  const groups = gymRegions.map((region) =>
    state.find((group) => group.name === region)!,
  );

  return (
    <section className="atlas" hidden={tab !== 0}>
      <section className="viewer" aria-label="Interactive body model">
        <div aria-hidden="true" className="scrollEdges" />
        {(tab === 0 || warm) && (
          <React.Suspense
            fallback={
              <div className="loadBody" role="status">
                Opening body model…
              </div>
            }
          >
            <Anatomy
              state={state}
              pick={open}
              heat={heat}
              focus={focus?.weights}
            />
          </React.Suspense>
        )}
        <div className="timebar">
          {focus ? (
            <div className="exerciseKey">
              <b>{focus.name}</b>
              <span>
                Primary · {focus.primaryMuscles.map(muscleLabel).join(", ")}
              </span>
              {focus.secondaryMuscles.length > 0 && (
                <span>
                  Assisting ·{" "}
                  {focus.secondaryMuscles.map(muscleLabel).join(", ")}
                </span>
              )}
              <button className="link" onClick={() => showMovement(undefined)}>
                Back to recovery
              </button>
            </div>
          ) : (
            <span className="bodyHint">
              Select a muscle to see its recovery.
            </span>
          )}
        </div>
      </section>
      <section className="report">
        <div className="sectionbar">
          <h2>Muscle groups</h2>
        </div>
        <p className="muscleIntro">
          {focus
            ? "See which muscles this exercise works."
            : tracked
              ? "Select a muscle for your recovery estimate."
              : "Log a workout to see recovery by muscle."}
        </p>
        <div className="musclePicker">
          {groups.map((group) => {
            const weight = focus?.weights[group.name];
            return (
              <button
                className="muscle"
                key={group.name}
                onClick={() => open(group.name)}
              >
                <span>{muscleLabel(group.name)}</span>
                {focus
                  ? !!weight && (
                      <b
                        className={
                          weight === 1 ? "primaryMuscle" : "assistingMuscle"
                        }
                        aria-label={weight === 1 ? "Primary" : "Assisting"}
                      >
                        ●
                      </b>
                    )
                  : !!group.last && <b>{group.pct}%</b>}
              </button>
            );
          })}
        </div>
        {tracked && !focus && (
          <details className="bodyTimeline">
            <summary>
              Recovery timeline{offset ? " · " + date(shown) : ""}
            </summary>
            <label>
              {offset ? date(shown) : "Now"}
              <input
                type="range"
                aria-label="Hours from now"
                min="-168"
                max="168"
                value={offset}
                onChange={(event) => shift(Number(event.target.value))}
              />
            </label>
            {offset !== 0 && (
              <button className="link" onClick={() => shift(0)}>
                Reset to now
              </button>
            )}
          </details>
        )}
        <button className="primary train" onClick={() => navigate(1)}>
          <Dumbbell /> Log workout <ArrowRight />
        </button>
      </section>
    </section>
  );
}
