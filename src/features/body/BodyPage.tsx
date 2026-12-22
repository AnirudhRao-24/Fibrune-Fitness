import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  Plus,
} from "lucide-react";
import React from "react";
import { type Workspace } from "../../app/useWorkspace";
import { date, fmt } from "../../components/fields";

import { outlook } from "../../domain/engine";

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
  all,
  expand,
  shown,
  state,
  sorted,
  tracked,
  avg,
  ready,
  intake,
  target,
  navigate,
  warm,
}: Workspace) {
  return (
    <section
      className="atlas"
      style={{ display: tab === 0 ? undefined : "none" }}
    >
      <section className="viewer">
        <div aria-hidden="true" className="scrollEdges" />
        {(tab === 0 || warm) && (
          <React.Suspense
            fallback={
              <div className="loadBody" role="status">
                Opening muscle map…
              </div>
            }
          >
            <Anatomy
              state={state}
              pick={open}
              heat={heat}
              shown={shown}
              focus={focus?.weights}
            />
          </React.Suspense>
        )}
        <div className="timebar">
          {focus ? (
            <div className="exerciseKey">
              <b>{focus.name}</b>
              <span>Primary · {focus.primaryMuscles.join(", ")}</span>
              {focus.secondaryMuscles.length > 0 && (
                <span> / Secondary · {focus.secondaryMuscles.join(", ")}</span>
              )}
              <button className="link" onClick={() => showMovement(undefined)}>
                Back to recovery
              </button>
            </div>
          ) : (
            <>
              {heat && (
                <div>
                  Low fatigue <i /> High fatigue
                </div>
              )}
              <label>
                {offset ? date(shown) : "Now"}{" "}
                <input
                  type="range"
                  aria-label="Hours from now"
                  min="-168"
                  max="168"
                  step="1"
                  value={offset}
                  onChange={(e) => shift(+e.target.value)}
                />
              </label>
              {offset !== 0 && (
                <button className="link" onClick={() => shift(0)}>
                  Reset to now
                </button>
              )}
            </>
          )}
        </div>
      </section>
      <section className="report">
        <div className="score">
          <div>
            <small>Estimated recovery</small>
            <div className="big">
              {tracked.length ? (
                <>
                  {avg}
                  <em>%</em>
                </>
              ) : (
                "—"
              )}
            </div>
          </div>
          <div className="status">
            <span>{tracked.length ? "Time to 95%" : "No training logged"}</span>
            <p>
              {tracked.length
                ? ready + " of " + tracked.length + " groups at 95% or higher"
                : "Log a workout to see recovery by muscle."}
            </p>
          </div>
        </div>
        <div className="ruler">
          {Array.from({ length: 60 }, (_, i) => (
            <i
              style={{
                background: i < avg * 0.6 ? "var(--lime)" : "#393c39",
              }}
              key={i}
            />
          ))}
        </div>
        <div className="sectionbar">
          <h2>Muscle groups</h2>
          <button className="link" onClick={() => expand(!all)}>
            {all ? "Show less" : "All 17"}
            <ChevronDown />
          </button>
        </div>
        {(all ? sorted : sorted.slice(0, 6)).map((s) => (
          <button className="muscle" key={s.name} onClick={() => open(s.name)}>
            <i
              style={{
                background:
                  s.pct < 30
                    ? "#f34e43"
                    : s.pct < 60
                      ? "#ff9655"
                      : s.pct < 85
                        ? "#e9bf67"
                        : "#c2c9bb",
              }}
            />
            <span>{s.name}</span>
            <small>{!s.last ? "Untracked" : outlook(s.ready, shown)}</small>
            <b>{s.last ? s.pct + "%" : "—"}</b>
            <ChevronRight />
          </button>
        ))}
        <button className="primary train" onClick={() => navigate(1)}>
          <Dumbbell />
          Log workout
          <ArrowRight />
        </button>
        <div className="sectionbar">
          <h2>Nutrition</h2>
          <button className="link" onClick={() => navigate(2)}>
            <Plus />
            Log meal
          </button>
        </div>
        <div className="fuel">
          {(["kcal", "protein", "carbs", "fat"] as const).map((k) => (
            <div key={k}>
              <small>{k === "kcal" ? "Energy" : k}</small>
              <b>{fmt(intake[k])}</b> <span>{k === "kcal" ? "kcal" : "g"}</span>
              <div>
                <div
                  style={{
                    width:
                      (target[k]
                        ? Math.min(100, (intake[k] / target[k]) * 100)
                        : 0) + "%",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}
