import { Dropdown } from "../../components/Dropdown";
import { useActionDialog } from "../../components/ActionDialog";
import { Play, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { type Data } from "../../app/data";
import { type SetLog } from "../../domain/engine";
import { clock } from "../../domain/tracking";

type Save = (v: Partial<Data>) => void;
export function Live({
  d,
  save,
  sets,
}: {
  d: Data;
  save: Save;
  sets: SetLog[];
}) {
  const { ask } = useActionDialog();
  const [t, tick] = useState(Date.now);
  useEffect(() => {
    if (!d.live) return;
    const i = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(i);
  }, [d.live]);
  return (
    <div className="session">
      <div className="row">
        <Timer />
        <strong>{d.live ? clock(t - d.live) : "Live session"}</strong>
        {d.live ? (
          <>
            <span>
              {sets.filter((s) => s.done).length} / {sets.length} sets
            </span>
            <button
              onClick={async () => {
                if (await ask({ title: "Stop the workout timer?", message: "Your current draft will be kept.", label: "Stop timer" }))
                  save({ live: 0, restEnd: 0 });
              }}
            >
              Stop timer
            </button>
          </>
        ) : (
          <button
            className="primary"
            onClick={() => {
              const at = Date.now();
              tick(at);
              save({ live: at, restEnd: 0 });
            }}
          >
            <Play /> Start workout
          </button>
        )}
      </div>
      {d.live > 0 && (
        <div className="row">
          <label>
            Rest{" "}
            <Dropdown
              aria-label="Rest seconds"
              value={d.rest || 90}
              onChange={(e) => save({ rest: +e.target.value })}
            >
              {[15, 30, 45, 60, 90, 120, 180, 240].map((n) => (
                <option key={n} value={n}>
                  {n}s
                </option>
              ))}
            </Dropdown>
          </label>
          {d.restEnd > t ? (
            <>
              <b>{clock(d.restEnd - Date.now())}</b>
              <button onClick={() => save({ restEnd: 0 })}>Skip rest</button>
            </>
          ) : (
            <button
              onClick={() =>
                save({ restEnd: Date.now() + (d.rest || 90) * 1000 })
              }
            >
              {d.restEnd ? "Rest complete · Restart" : "Start rest"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
