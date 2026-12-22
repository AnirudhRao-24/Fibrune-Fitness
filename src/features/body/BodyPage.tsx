import { ArrowRight, Dumbbell } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import type { Workspace } from "../../app/useWorkspace";
import { date } from "../../components/fields";
import { gymRegions, muscleLabel, type MuscleSelection } from "./regions";
import { outlook, recoveryLabel } from "../../domain/engine";
import { focusOf } from "../../domain/planning";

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
  sets,
  lib,
  navigate,
  warm,
}: Workspace) {
  const [selection, select] = useState<MuscleSelection>();
  const [draftOverlay, showDraft] = useState(false);
  const draftWeights = React.useMemo(
    () =>
      draftOverlay && sets.length
        ? focusOf(
            sets.map((set) => ({ name: set.name, count: 1 })),
            lib,
          )
        : undefined,
    [draftOverlay, sets, lib],
  );
  const activeWeights = focus?.weights ?? draftWeights;
  const viewer = useRef<HTMLElement>(null);
  const selected = state.find((muscle) => muscle.name === selection?.region);
  const score = selected?.sides?.[selection?.side || ""] || selected;
  useEffect(() => {
    if (tab !== 0) select(undefined);
  }, [tab]);
  function pickFromList(region: string) {
    select({ region });
    if (matchMedia("(max-width: 800px)").matches) {
      viewer.current?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  }
  const tracked = log.length > 0;
  const groups = gymRegions.map((region) =>
    state.find((group) => group.name === region)!,
  );

  return (
    <section className="atlas" hidden={tab !== 0}>
      <section
        className="viewer"
        aria-label="Interactive body model"
        ref={viewer}
      >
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
              pick={select}
              selection={selection}
              heat={heat}
              focus={activeWeights}
            />
          </React.Suspense>
        )}
        <div className="timebar">
          {selection && score ? (
            <div className="exerciseKey muscleCameraCard">
              <b>
                {muscleLabel(selection.region)}
                {selection.side ? " · " + selection.side : ""}
              </b>
              <span>
                {recoveryLabel(score)}
                {score.last && score.ready > shown
                  ? " · " + outlook(score.ready, shown) + " to 95%"
                  : ""}
              </span>
              {!!score.last && <span>Last trained {date(score.last)}</span>}
              {focus && (
                <button
                  className="link"
                  onClick={() => {
                    select(undefined);
                    shift(0);
                    showMovement(undefined);
                  }}
                >
                  Back to recovery
                </button>
              )}
              <button className="link" onClick={() => open(selection.region)}>
                Recovery details
              </button>
              <button className="link" onClick={() => select(undefined)}>
                Reset view
              </button>
            </div>
          ) : focus ? (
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
              <button
                className="link"
                onClick={() => {
                  shift(0);
                  showMovement(undefined);
                }}
              >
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
          {!focus && !!offset && <small>Viewing {date(shown)}</small>}
        </div>
        <p className="muscleIntro">
          {focus
            ? "See which muscles this exercise works."
            : tracked
              ? "Select a muscle for your recovery estimate."
              : "Log a workout to see recovery by muscle."}
        </p>
        {!!sets.length && !focus && (
          <label className="heatToggle">
            <input
              type="checkbox"
              checked={draftOverlay}
              onChange={(event) => showDraft(event.target.checked)}
            />{" "}
            Show muscles in my workout
          </label>
        )}
        <div className="musclePicker">
          {groups.map((group) => {
            const weight = activeWeights?.[group.name];
            return (
              <button
                className="muscle"
                key={group.name}
                onClick={() => pickFromList(group.name)}
                aria-pressed={selection?.region === group.name}
              >
                <span>{muscleLabel(group.name)}</span>
                {activeWeights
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
