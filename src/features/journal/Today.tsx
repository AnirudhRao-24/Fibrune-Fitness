import {
  Activity,
  ArrowRight,
  CalendarDays,
  Check,
  Droplets,
  Dumbbell,
  Footprints,
  Moon,
  Plus,
  ScanLine,
  Utensils,
  Weight,
} from "lucide-react";
import { Sculpture } from "../../components/Sculpture";
import { hasTargets, targets, total } from "../../domain/engine";
import { day } from "../../domain/tracking";
import { f, type JournalProps as Props, storeEntry } from "./entries";

export function Today({ d, save, time, state, open, navigate }: Props) {
  const today = day(time),
    entry = d.entries?.find((e) => e.day === today),
    logs = d.log.filter((w) => day(w.at) >= day(time, -6) && w.at <= time);
  const trained = state.filter((s) => s.last);
  const score = Math.round(
    trained.reduce((sum, s) => sum + s.pct, 0) / Math.max(1, trained.length),
  );
  const food = total(
      d.meals.filter((m) => day(m.at) === today).flatMap((m) => m.items),
    ),
    target = targets(d.p);
  const ready = trained.filter((s) => s.pct >= 95),
    tired = state.filter((s) => s.pct < 95).sort((a, b) => a.pct - b.pct);
  const w = d.log.at(-1),
    water = entry?.water || 0;
  return (
    <div className="daily">
      {!trained.length ? (
        <article className="readiness fresh">
          <div className="orbitArt">
            <Sculpture />
          </div>
          <div>
            <small>Body map</small>
            <h2>Explore your muscles</h2>
            <p>
              Rotate the model or select a muscle. Recovery appears after your
              first workout.
            </p>
            <button className="link" onClick={() => navigate(0)}>
              Explore body <ArrowRight />
            </button>
          </div>
        </article>
      ) : (
        <article className="readiness">
          <div
            className="ring"
            style={{
              background:
                "conic-gradient(var(--lime) " + score + "%,#343934 0)",
            }}
          >
            <div>
              <b>
                {score}
                <em>%</em>
              </b>
              <small>Recovery</small>
            </div>
          </div>
          <div>
            <small>Estimated recovery</small>
            <h2>
              {ready.length} of {trained.length} tracked groups at 95%+
            </h2>
            <p>
              {ready.length
                ? "Estimated at 95% or higher · " +
                  ready
                    .slice(0, 5)
                    .map((s) => s.name)
                    .join(", ") +
                  (ready.length > 5
                    ? " and " + (ready.length - 5) + " more"
                    : "")
                : "No groups at 95% yet."}
            </p>
            <button className="link" onClick={() => navigate(0)}>
              Explore body <ArrowRight />
            </button>
          </div>
        </article>
      )}
      <article className="week">
        <h2>
          <CalendarDays /> Last 7 days <small>{logs.length} sessions</small>
        </h2>
        <div>
          {Array.from({ length: 7 }, (_, i) => {
            const date = day(time, i - 6),
              sessions = logs.filter((w) => day(w.at) === date);
            return (
              <span
                key={date}
                title={date + " · " + sessions.length + " sessions"}
              >
                <small>
                  {new Date(date + "T12:00").toLocaleString("en", {
                    weekday: "short",
                  })}
                </small>
                <b className={sessions.length ? "hit" : ""}>
                  {sessions.length ? <Check /> : Number(date.slice(-2))}
                </b>
              </span>
            );
          })}
        </div>
        <p>
          {w
            ? "Latest · " + w.sets[0].name + " · " + w.sets.length + " sets"
            : "Start your first workout"}
        </p>
        <button className="primary" onClick={() => navigate(1)}>
          <Dumbbell /> {d.live ? "Resume workout" : "Log workout"}
          <ArrowRight />
        </button>
      </article>
      <article>
        <h2>
          <Utensils /> Nutrition{" "}
          <button className="link" onClick={() => navigate(2)}>
            <Plus /> Log meal
          </button>
        </h2>
        {(["kcal", "protein", "carbs", "fat"] as const).map((k) => (
          <div className="meter" key={k}>
            <span>{k === "kcal" ? "Calories" : k}</span>
            <b>
              {f(food[k])}
              {hasTargets(d.p) && <> / {f(target[k])}</>}{" "}
              {k === "kcal" ? "kcal" : "g"}
            </b>
            {target[k] > 0 && <progress value={food[k]} max={target[k]} />}
          </div>
        ))}
        {hasTargets(d.p) ? (
          <p>
            {f(Math.abs(target.kcal - food.kcal))} kcal{" "}
            {food.kcal > target.kcal ? "over target" : "remaining"} ·{" "}
            {f(Math.max(0, target.protein - food.protein))} g protein left
          </p>
        ) : (
          <button className="link" onClick={() => navigate(5)}>
            Set personal targets <ArrowRight />
          </button>
        )}
      </article>
      <article>
        <h2>
          <Activity /> Daily check-in{" "}
          <button className="link" onClick={() => open("Daily check-in")}>
            Update <ArrowRight />
          </button>
        </h2>
        <div className="vitals">
          {[
            [Moon, "Sleep", entry?.sleep, "h"],
            [Footprints, "Steps", entry?.steps, ""],
            [Weight, "Weight", entry?.weight, "kg"],
            [Droplets, "Water", water, "ml"],
          ].map(([Icon, title, value, unit]: any) => (
            <div key={title}>
              <small>
                <Icon />
                {title}
              </small>
              <b>
                {value ?? "—"} <span>{unit}</span>
              </b>
            </div>
          ))}
        </div>
        <button
          onClick={() =>
            save({
              entries: storeEntry(d, {
                ...entry,
                day: today,
                water: water + 250,
              }),
            })
          }
        >
          <Droplets /> Add 250 ml
        </button>
      </article>
      {!!trained.length && (
        <article className="span">
          <h2>
            <ScanLine /> Still recovering
          </h2>
          <div className="recoveryList">
            {tired.length ? (
              tired.map((s) => (
                <button key={s.name} onClick={() => open(s.name)}>
                  {s.name} <b>{s.pct}%</b>
                </button>
              ))
            ) : (
              <p>All tracked groups are estimated at 95% or higher.</p>
            )}
          </div>
        </article>
      )}
    </div>
  );
}
