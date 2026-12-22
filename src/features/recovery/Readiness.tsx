import { type PanelProps as Props } from "../../app/panelTypes";
import { Bar } from "../../components/charts";
import { recentWork } from "../../domain/engine";
import { day } from "../../domain/tracking";
import { round } from "../../shared/format";
import { Map2D } from "../body/Map2D";
import { muscleLabel } from "../body/regions";

export function Readiness({ d, time, state, open, lib, viewMuscle }: Props) {
  const entry = d.entries?.find((x) => x.day === day(time));
  const tracked = state.filter((x) => x.last);
  const rows: [string, string, number | undefined][] = [
    [
      "Sleep",
      entry?.sleep + " h",
      entry?.sleep != null ? (100 * entry.sleep) / (d.p.sleep || 8) : undefined,
    ],
    [
      "Energy",
      entry?.energy + "/5",
      entry?.energy != null ? entry.energy * 20 : undefined,
    ],
    [
      "Soreness",
      entry?.soreness + "/5",
      entry?.soreness != null ? entry.soreness * 20 : undefined,
    ],
    [
      "Estimated recovery",
      tracked.length + " groups",
      tracked.length
        ? tracked.reduce((n, x) => n + x.pct, 0) / tracked.length
        : undefined,
    ],
  ];
  return (
    <>
      <h3>How do you feel today?</h3>
      <p>
        Compare your check-in with recent training. Sleep is shown against{" "}
        {d.p.sleep || 8} hours. A longer soreness bar means more discomfort.
      </p>
      {rows.map(([label, text, v]) => (
        <div key={label} className="group sRow">
          <span>{label}</span>
          <Bar value={v ?? 0} blue={label === "Soreness"} />
          <b>
            {v == null
              ? "—"
              : label === "Estimated recovery"
                ? round(v) + "%"
                : text}
          </b>
        </div>
      ))}
      <button className="primary wide" onClick={() => open("Daily check-in")}>
        {entry ? "Update check-in" : "Log how you feel"}
      </button>
      <Map2D state={state} onPick={({ region }) => viewMuscle(region)} />
      <h3>Weekly muscle load</h3>
      <p>
        Lime shows direct sets. Blue shows assisting sets. Bars are relative to
        your busiest muscle group.
      </p>
      <Volume lib={lib} d={d} time={time} state={state} viewMuscle={viewMuscle} />
      <button onClick={() => open("Plan week")}>
        See recovery calendar in Plan week
      </button>
    </>
  );
}
function Volume({
  d,
  time,
  state,
  viewMuscle,
  lib,
}: Pick<Props, "lib" | "d" | "time" | "state" | "viewMuscle">) {
  const rows = state
    .map((s) => {
      const work = recentWork(s.name, d.log, lib, time),
        sum = (flag: boolean) =>
          work.filter((x) => x.direct === flag).reduce((n, x) => n + x.sets, 0);
      return { name: s.name, a: sum(true), b: sum(false) };
    })
    .filter((x) => x.a + x.b)
    .sort((x, y) => y.a + y.b - x.a - x.b);
  return rows.length ? (
    <>
      {rows.map((x) => (
        <button
          key={x.name}
          className="group sRow wide"
          onClick={() => viewMuscle(x.name)}
        >
          <span>{muscleLabel(x.name)}</span>
          <div className="sBar">
            <i style={{ width: (x.a * 100) / (rows[0].a + rows[0].b) + "%" }} />
            <i
              style={{
                background: "#96caff",
                width: (x.b * 100) / (rows[0].a + rows[0].b) + "%",
              }}
            />
          </div>
          <b>
            {x.a} + {x.b}
          </b>
        </button>
      ))}
    </>
  ) : (
    <p>Log a workout to see your past seven days.</p>
  );
}
