import {
  ArrowUpRight, Box, Dumbbell, Layers3, Map, Maximize, RotateCcw, ScanLine,
} from "lucide-react";
import { lazy, Suspense, useMemo, useRef, useState } from "react";
import type { Workspace } from "../../app/useWorkspace";
import { date } from "../../components/fields";
import { gymRegions, muscleLabel } from "./regions";
import { Map2D } from "./Map2D";
import { outlook, recoveryLabel } from "../../domain/engine";
import { focusOf } from "../../domain/planning";

const Anatomy = lazy(() => import("./Anatomy").then(({ Anatomy }) => ({ default: Anatomy })));

const groups = {
  All: gymRegions,
  Upper: ["chest", "shoulders", "biceps", "triceps", "forearms", "lats", "traps", "middle back", "neck"],
  Core: ["abdominals", "lower back"],
  Lower: ["glutes", "quadriceps", "hamstrings", "calves", "adductors", "abductors"],
};

const motions: Record<string, string> = {
  chest: "Draws your upper arm across your body during presses and flyes.",
  shoulders: "Raises and rotates the upper arm as you press and reach.",
  biceps: "Bends the elbow and turns your palm up during curls.",
  triceps: "Straightens the elbow in presses and extensions.",
  forearms: "Controls your wrists and helps you grip.",
  abdominals: "Bends and rotates the trunk and helps you brace.",
  lats: "Pulls the upper arm down and back during rows and pullups.",
  traps: "Moves and steadies your shoulder blades.",
  "middle back": "Draws the shoulder blades back in rows.",
  "lower back": "Straightens and supports the trunk as you hinge.",
  glutes: "Extends your hips as you stand up or drive forward.",
  quadriceps: "Straightens the knee during squats and leg extensions.",
  hamstrings: "Bends the knee and helps extend your hips.",
  calves: "Raises your heel and helps you push off the floor.",
  neck: "Turns and steadies your head.",
  adductors: "Draws the thigh inward and steadies the hip.",
  abductors: "Draws the thigh outward and helps keep the pelvis level.",
};

export function BodyPage({
  tab, heat, setHeat, offset, shift, focus, showMovement, open, shown, state,
  log, sets, lib, navigate, warm, selection, selectMuscle: select,
}: Workspace) {
  const [draftOverlay, showDraft] = useState(false);
  const [filter, filterGroups] = useState<keyof typeof groups>("All");
  const [flat, setFlat] = useState(false);
  const [gpuUnavailable, setGpuUnavailable] = useState(false);
  const [spread, setSpread] = useState(0);
  const [resetVersion, setResetVersion] = useState(0);
  const viewer = useRef<HTMLElement>(null);
  const activeWeights = useMemo(
    () => focus?.weights ?? (draftOverlay && sets.length
      ? focusOf(sets.map((set) => ({ name: set.name, count: 1 })), lib)
      : undefined),
    [draftOverlay, sets, lib, focus],
  );
  const selected = state.find((muscle) => muscle.name === selection?.region);
  const score = selected?.sides?.[selection?.side || ""] || selected;
  const muscleGroups = groups[filter].map((region) => state.find((group) => group.name === region)!);

  function reset() {
    select(undefined);
    setResetVersion((version) => version + 1);
  }
  function separate(value: number) {
    if (selection) reset();
    setSpread(value);
  }
  function pickFromList(region: string) {
    select({ region });
    if (matchMedia("(max-width: 800px)").matches) {
      viewer.current?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
  }

  return (
    <section className="atlasStudio" hidden={tab !== 0}>
      <section className="atlasStage" data-view={flat ? "2d" : "3d"} aria-label="Interactive body model" ref={viewer}>
        <div className="stageReticle" aria-hidden="true"><span /><span /><span /><span /></div>
        <div className="stageToolbar">
          <div className="segmented" role="group" aria-label="Body view">
            <button aria-pressed={!flat} disabled={gpuUnavailable} onClick={() => setFlat(false)}><Box /> 3D</button>
            <button aria-pressed={flat} onClick={() => setFlat(true)}><Map /> 2D</button>
          </div>
          <button className="stageReset" aria-label="Reset view" title="Reset view" onClick={reset}><Maximize /></button>
        </div>
        {!flat && selection && <div className="muscleBadge" aria-live="polite">
          {muscleLabel(selection.region)}{selection.side ? " · " + selection.side : ""}
        </div>}
        {(tab === 0 || warm) && (
          <Suspense fallback={<div className="stageLoading" role="status">Opening the body model…</div>}>
            {flat ? (
              <div className="studioMap">
                <Map2D state={state} weights={activeWeights} heat={heat} selection={selection} onPick={select} />
              </div>
            ) : (
              <Anatomy state={state} pick={select} selection={selection} heat={heat}
                focus={activeWeights} spread={spread} resetVersion={resetVersion}
                onUnavailable={() => { setGpuUnavailable(true); setFlat(true); }} />
            )}
          </Suspense>
        )}
        <div className="stageDock">
          <p className="stageGesture">
            <ScanLine aria-hidden="true" />
            {flat ? "Select on the map or in the list" : <><span className="mouseHint">Drag to orbit · scroll to zoom</span><span className="touchHint">Drag to orbit · pinch to zoom</span></>}
          </p>
          {!flat && (
            <div className="assemblyControls">
              <button aria-pressed={spread > 0} onClick={() => separate(spread ? 0 : 1)}>
                {spread > 0 ? <RotateCcw /> : <Layers3 />}{spread > 0 ? "Reassemble" : "Separate muscles"}
              </button>
              {spread > 0 && (
                <input type="range" min={0} max={100} value={Math.round(spread * 100)}
                  aria-label="Muscle separation" onChange={(event) => separate(Number(event.target.value) / 100)} />
              )}
            </div>
          )}
        </div>
      </section>
      <aside className="atlasInspector">
        <section className="atlasDetail" aria-label="Selected muscle">
          {selection && score ? (
            <>
              <div className="atlasDetailTop">
                <h2>{muscleLabel(selection.region)}</h2>
                {selection.side && <small>{selection.side} side</small>}
              </div>
              <p>{motions[selection.region]}</p>
              {score.last ? (
                <div className="atlasRecovery">
                  <div><span>Estimated recovery</span><strong>{score.pct}%</strong></div>
                  <progress max={100} value={score.pct} aria-label="Estimated recovery" />
                  <small>{recoveryLabel(score)}{score.ready > shown ? " · " + outlook(score.ready, shown) + " to 95%" : ""}</small>
                </div>
              ) : <small>No workouts logged for this group.</small>}
              <button className="link" onClick={() => open(selection.region)}>Recovery details <ArrowUpRight /></button>
            </>
          ) : focus ? (
            <>
              <h2>{focus.name}</h2>
              <p>Primary · {focus.primaryMuscles.map(muscleLabel).join(", ")}</p>
              {!!focus.secondaryMuscles.length && <p>Assisting · {focus.secondaryMuscles.map(muscleLabel).join(", ")}</p>}
            </>
          ) : (
            <>
              <h2>Explore the body</h2>
              <p>{flat
                ? "Select a muscle on the map or in the list to highlight it and see how it moves."
                : "Select a muscle on the model or in the list to zoom in and see how it moves."}</p>
            </>
          )}
          {focus && <button className="link" onClick={() => { reset(); shift(0); showMovement(undefined); }}>Back to recovery <ArrowUpRight /></button>}
        </section>
        <section className="atlasGroups" aria-label="Muscle groups">
          <div className="atlasGroupTitle">
            <h2>Muscle groups</h2>
            {!focus && <label className="atlasToggle"><input type="checkbox" checked={heat} onChange={(event) => setHeat(event.target.checked)} /> Recovery</label>}
          </div>
          <div className="segmented muscleFilters" role="group" aria-label="Filter muscle groups">
            {(Object.keys(groups) as (keyof typeof groups)[]).map((key) => (
              <button key={key} aria-pressed={filter === key} onClick={() => filterGroups(key)}>{key}</button>
            ))}
          </div>
          <div className="atlasMuscles">
            {muscleGroups.map((group) => {
              const weight = activeWeights?.[group.name];
              return (
                <button key={group.name} aria-pressed={selection?.region === group.name} onClick={() => pickFromList(group.name)}>
                  <span>{muscleLabel(group.name)}</span>
                  {weight ? <i className={weight === 1 ? "primaryDot" : "assistDot"} aria-label={weight === 1 ? "Primary" : "Assisting"} />
                    : !activeWeights && group.last ? <small>{group.pct}%</small> : <ArrowUpRight />}
                </button>
              );
            })}
          </div>
          {!!sets.length && !focus && <label className="atlasToggle"><input type="checkbox" checked={draftOverlay} onChange={(event) => showDraft(event.target.checked)} /> Show muscles in my workout</label>}
          {!!log.length && !focus && (
            <details className="bodyTimeline">
              <summary>Recovery timeline{offset ? " · " + date(shown) : ""}</summary>
              <label>{offset ? date(shown) : "Now"}<input type="range" aria-label="Hours from now" min="-168" max="168" value={offset} onChange={(event) => shift(Number(event.target.value))} /></label>
              {offset !== 0 && <button className="link" onClick={() => shift(0)}>Reset to now</button>}
            </details>
          )}
        </section>
        <button className="primary atlasTrain" onClick={() => navigate(1)}><Dumbbell /> Log workout <ArrowUpRight /></button>
      </aside>
    </section>
  );
}
