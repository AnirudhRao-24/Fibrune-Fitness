import { Dropdown } from "../../components/Dropdown";
import { useActionDialog } from "../../components/ActionDialog";
import { ArrowLeftRight, Plus, ScanLine, X } from "lucide-react";
import { useMemo, useState } from "react";
import { type PanelProps as Props } from "../../app/panelTypes";
import { Bar } from "../../components/charts";
import { H, muscles, recentWork, type Exercise } from "../../domain/engine";
import {
  calibrated,
  count,
  effective,
  focusOf,
  forecast,
  mealDay,
  routine,
  routines,
  splits,
  type Plan,
} from "../../domain/planning";
import { day } from "../../domain/tracking";
import { draftWorkoutSet, priorWorkingSets } from "../../domain/workoutSets";
import { print } from "../../shared/format";
import { Map2D } from "../body/Map2D";
import { muscleLabel, muscleSearchText } from "../body/regions";

export function WeeklyPlanner({
  d,
  save,
  time,
  lib,
  navigate,
  preview,
  sets,
  change,
}: Props) {
  const { ask } = useActionDialog();
  const [index, setIndex] = useState(0),
    [split, choose] = useState(""),
    [q, search] = useState(""),
    [swap, replace] = useState(-1),
    [gear, equip] = useState("All equipment"),
    [view, show] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => day(time, i)),
    key = days[index],
    plans = d.plans || {},
    plan = plans[key] || routine(""),
    moves = plan.moves;
  const log = useMemo(
    () => effective(d.log, d.entries || [], d.p),
    [d.log, d.entries, d.p],
  );
  const rules = useMemo(
    () => calibrated(d.rules, d.feedback || [], log, time),
    [d.rules, d.feedback, log, time],
  );
  const week = useMemo(
    () => days.map((_, i) => forecast(log, lib, d.p, mealDay(time, i), rules)),
    [log, lib, d.p, rules, time],
  );
  const edit = (p: Plan) => save({ plans: { ...plans, [key]: p } });
  const update = (next: Plan["moves"]) => {
    edit({ ...plan, title: next.length ? "Custom" : "Rest", moves: next });
    replace(-1);
    search("");
  };
  const selected = lib.find((e) => e.name === moves[swap]?.name);
  const weights = useMemo(() => focusOf(moves, lib), [moves, lib]);
  const groups = week[index]
    .filter((s) => weights[s.name])
    .sort((a, b) => a.pct - b.pct);
  const options = lib.filter(
    (e) =>
      (gear === "All equipment" ||
        gear === e.equipment ||
        (gear === "My equipment" && d.p.gear.includes(e.equipment))) &&
      (!selected ||
        (e.name !== selected.name &&
          e.primaryMuscles.some((m) => selected.primaryMuscles.includes(m)))) &&
      (e.name + " " + muscleSearchText(e.primaryMuscles))
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const cost = (e: Exercise) =>
    week[index].reduce((v, s) => v + s.f * (e.weights[s.name] || 0), 0);
  const start = () => {
    const next = moves.flatMap((m) => {
      const exercise = lib.find((entry) => entry.name === m.name);
      if (!exercise) return [];
      const prior = priorWorkingSets(d.log, exercise);
      return Array.from({ length: count(m, plan) }, (_, i) => draftWorkoutSet(m.name, prior, i));
    });
    change([...sets, ...next]);
    navigate(1);
  };
  async function apply(light: boolean) {
    if (!light && !split) return;
    if (
      !light &&
      days.some((k) => plans[k]?.moves.length) &&
      !await ask({ title: "Replace your weekly plan?", message: "This replaces planned workouts for the next seven days.", label: "Replace plan" })
    )
      return;
    const next = { ...plans };
    days.forEach((key, i) => {
      if (light) {
        if (next[key])
          next[key] = {
            ...next[key],
            light: !days.some((k) => plans[k]?.light),
          };
      } else next[key] = routine(splits[split][i]);
    });
    save({ plans: next });
    replace(-1);
    search("");
  }
  return (
    <>
      <div className="sRow">
        <Dropdown
          aria-label="Weekly split"
          value={split}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Choose a split</option>
          {Object.keys(splits).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Dropdown>
        <button disabled={!split} onClick={() => apply(false)}>
          Apply week
        </button>
      </div>
      <div className="days">
        {days.map((k, i) => (
          <button
            key={k}
            aria-label={k}
            aria-pressed={index === i}
            onClick={() => {
              setIndex(i);
              replace(-1);
              search("");
            }}
          >
            <small>
              {new Date(mealDay(time, i)).toLocaleDateString("en", {
                weekday: "short",
              })}
            </small>
            {+k.slice(-2)}
            <i className={plans[k]?.moves.length ? "planned" : ""} />
          </button>
        ))}
      </div>
      <div className="sRow">
        <button className="link" onClick={() => show(!view)}>
          {view ? "Edit session" : "Recovery calendar"}
        </button>
        <button
          className="link"
          disabled={!days.some((k) => plans[k]?.moves.length)}
          onClick={() => apply(true)}
        >
          {days.some((k) => plans[k]?.light)
            ? "Restore sets"
            : "Deload · halve sets"}
        </button>
      </div>
      {view ? (
        <>
          <p>
            Estimated recovery at this time each day, assuming no more workouts.
            Outlines show planned muscles. Dashes mean untracked.
          </p>
          <div className="heatGrid">
            <div className="heatHeader">
              <span>Day</span>
              {days.map((k) => (
                <b key={k}>{+k.slice(-2)}</b>
              ))}
            </div>
            {muscles.map((m, j) => (
              <div key={m}>
                <span>{muscleLabel(m)}</span>
                {week.map((w, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setIndex(i);
                      show(false);
                      replace(-1);
                    }}
                    style={{
                      background: w[j].last
                        ? "hsl(" + w[j].pct + " 45% 24%)"
                        : "#262d27",
                      borderColor: focusOf(plans[days[i]]?.moves || [], lib)[m]
                        ? "var(--lime)"
                        : "transparent",
                    }}
                    title={days[i] + " " + m}
                  >
                    {w[j].last ? w[j].pct : "–"}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="sRow">
            <h3>
              {index ? print(mealDay(time, index)) : "Today"} · {plan.title}
            </h3>
            <Dropdown
              aria-label="Session type"
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  edit(routine(e.target.value));
                  replace(-1);
                  search("");
                }
              }}
            >
              <option value="">Change session</option>
              {[...Object.keys(routines), "Rest"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Dropdown>
          </div>
          {moves.map((m, i) => (
            <div className="sRow movement" key={i}>
              <strong>{m.name}</strong>
              <Dropdown
                aria-label={"Sets for " + m.name}
                value={m.count}
                onChange={(e) =>
                  edit({
                    ...plan,
                    moves: moves.map((x, j) =>
                      i === j ? { ...x, count: +e.target.value } : x,
                    ),
                  })
                }
              >
                {Array.from({ length: 12 }, (_, n) => (
                  <option key={n} value={n + 1}>
                    {plan.light
                      ? Math.ceil((n + 1) / 2) + "/" + (n + 1)
                      : n + 1 + (n ? " sets" : " set")}
                  </option>
                ))}
              </Dropdown>
              <button
                aria-label={"Swap " + m.name}
                onClick={() => {
                  replace(i);
                  search("");
                }}
              >
                <ArrowLeftRight />
              </button>
              <button
                aria-label={"Remove " + m.name}
                onClick={() => update(moves.filter((_, j) => i !== j))}
              >
                <X />
              </button>
            </div>
          ))}
          {selected && (
            <div className="sRow">
              <small>
                Same primary muscle · lowest estimated fatigue first
              </small>
              <button onClick={() => replace(-1)}>Cancel</button>
            </div>
          )}
          <div className="sRow">
            <input
              type="search"
              aria-label="Find movement"
              placeholder={
                selected ? "Filter alternatives" : "Add by exercise or muscle"
              }
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <Dropdown
              aria-label="Equipment"
              value={gear}
              onChange={(e) => equip(e.target.value)}
            >
              {[
                "All equipment",
                ...(d.p.gear.length ? ["My equipment"] : []),
                ...new Set(lib.map((e) => e.equipment)),
              ].map((g) => (
                <option key={g} value={g}>
                  {g === "All equipment"
                    ? "All gear"
                    : g === "My equipment"
                      ? "My gear"
                      : g}
                </option>
              ))}
            </Dropdown>
          </div>
          {(q || selected) && (
            <div className="pickList">
              {options.length ? (
                options
                  .sort((a, b) => cost(a) - cost(b))
                  .slice(0, 24)
                  .map((e) => (
                    <button
                      key={e.name}
                      onClick={() =>
                        update(
                          selected
                            ? moves.map((m, i) =>
                                swap === i ? { ...m, name: e.name } : m,
                              )
                            : [...moves, { name: e.name, count: 3 }],
                        )
                      }
                    >
                      {e.name}
                      <small>{e.equipment}</small>
                      <Plus />
                    </button>
                  ))
              ) : (
                <p>No matches. Try different equipment.</p>
              )}
            </div>
          )}
          {moves.length ? (
            <>
              <div className="sRow">
                <h3>Estimated recovery</h3>
                <button
                  className="link"
                  onClick={() =>
                    preview(
                      {
                        ...lib[0],
                        name: plan.title + " · " + print(mealDay(time, index)),
                        weights,
                        primaryMuscles: groups
                          .filter((x) => weights[x.name] === 1)
                          .map((x) => x.name),
                        secondaryMuscles: groups
                          .filter((x) => weights[x.name] !== 1)
                          .map((x) => x.name),
                      },
                      (mealDay(time, index) - time) / H,
                    )
                  }
                >
                  <ScanLine /> See in 3D
                </button>
              </div>
              <Map2D state={week[index]} weights={weights} />
              {index > 0 &&
                groups.some(
                  (s) =>
                    focusOf(plans[days[index - 1]]?.moves || [], lib)[s.name],
                ) && (
                  <p>
                    Also planned the previous day ·{" "}
                    {groups
                      .filter(
                        (s) =>
                          focusOf(plans[days[index - 1]]?.moves || [], lib)[
                            s.name
                          ],
                      )
                      .map((s) => muscleLabel(s.name))
                      .join(", ")}
                  </p>
                )}
              <p>
                Based on logged workouts only. Weekly sets include direct and
                assisting work over the past seven days.
              </p>
              {groups.map((s) => {
                const rows = recentWork(s.name, d.log, lib, time);
                return (
                  <div className="sRow group" key={s.name}>
                    <span>
                      {muscleLabel(s.name)}
                      <small>
                        {weights[s.name] === 1 ? "Primary" : "Assisting"} ·{" "}
                        {rows.reduce((n, x) => n + x.sets, 0)} sets
                      </small>
                    </span>
                    <Bar
                      value={s.last ? s.pct : 0}
                      blue={weights[s.name] !== 1}
                    />
                    <b>{s.last ? s.pct + "%" : "—"}</b>
                  </div>
                );
              })}
              <button className="primary wide" onClick={start}>
                {sets.length ? "Append to workout" : "Load into Train"} ·{" "}
                {moves.reduce((n, m) => n + count(m, plan), 0)} sets
              </button>
            </>
          ) : (
            <p>
              Choose a split or search for movements to build a custom day.
              Changes save automatically.
            </p>
          )}
        </>
      )}
    </>
  );
}
