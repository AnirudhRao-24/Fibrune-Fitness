import { Download } from "lucide-react";
import { useState } from "react";
import catalog from "../../../assets/data/catalog.json";
import { type Data } from "../../app/data";
import {
  exercise,
  muscles,
  recovery,
  targets,
  total,
  type Food,
  type SetLog,
} from "../../domain/engine";
import { day } from "../../domain/tracking";

function download(name: string, body: string) {
  const filename = "Fibrune-" + day() + "-" + name;
  const android = (window as Window & {
    FibruneAndroid?: { save: (file: string, data: string) => void };
  }).FibruneAndroid;
  if (android) {
    android.save(filename, body);
    return;
  }
  const a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([body], {
        type: name.endsWith("json") ? "application/json" : "text/csv",
      }),
    );
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function csv(rows: unknown[][]) {
  return rows
    .map((row) =>
      row
        .map((x) => {
          const s = String(x ?? "");
          return (
            '"' +
            (/^[\s]*[=+@-]/.test(s) ? "'" : "") +
            s.replaceAll('"', '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
}
export function Backup({
  d,
  sets,
  restore,
}: {
  d: Data;
  sets: SetLog[];
  restore: (data: Data, draft: SetLog[]) => Promise<void>;
}) {
  const [msg, note] = useState("");
  return (
    <>
      <p>
        Backups include your profile, training, plans, check-ins, photos, cycle
        entries, recipes and draft. Files are unencrypted. Store them privately.
      </p>
      <div className="row">
        <button
          className="primary"
          onClick={() =>
            download(
              "backup.json",
              JSON.stringify({
                format: "Fibrune-2",
                data: d,
                draft: sets,
              }),
            )
          }
        >
          <Download /> Full backup
        </button>
        <label className="upload">
          Restore JSON
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              try {
                const {
                  format,
                  data: v,
                  draft,
                } = JSON.parse(await file.text());
                if (
                  format !== "Fibrune-2" ||
                  typeof v?.p?.name !== "string" ||
                  !Array.isArray(v.p.gear) ||
                  !v.p.gear.every((g: unknown) => typeof g === "string") ||
                  !Object.values(targets(v.p)).every(Number.isFinite) ||
                  !Number.isFinite(targets(v.p).kcal) ||
                  ![
                    v.log,
                    v.meals,
                    v.templates,
                    v.plates,
                    v.custom,
                    v.extra,
                    draft,
                    v.entries || [],
                  ].every(Array.isArray) ||
                  muscles.some((m) => !(v.rules[m] > 0))
                )
                  throw Error();
                if (
                  v.entries?.some(
                    (e: any) =>
                      typeof e.day !== "string" ||
                      Object.values(e).some(
                        (a) => typeof a !== "number" && typeof a !== "string",
                      ),
                  )
                )
                  throw Error();
                if (
                  v.log.some(
                    (w: any) => !Number.isFinite(w.at) || !w.sets.length,
                  ) ||
                  v.templates.some((w: any) => !w.sets.length)
                )
                  throw Error();
                for (const item of [
                  ...v.extra,
                  ...Object.values(v.codes || {}),
                ] as Food[]) {
                  if (typeof item.name !== "string" || !item.grams)
                    throw Error();
                  total([{ food: item, qty: 100, unit: "g" }]);
                }
                for (const e of v.custom)
                  if (
                    typeof e.name !== "string" ||
                    typeof e.cues !== "string" ||
                    !Array.isArray(e.primaryMuscles) ||
                    !Array.isArray(e.secondaryMuscles) ||
                    !e.weights
                  )
                    throw Error();
                const lib = [...catalog.map(exercise), ...v.custom];
                for (const w of [...v.log, ...v.templates, { sets: draft }])
                  if (
                    !Array.isArray(w.sets) ||
                    w.sets.some(
                      (s: SetLog) => !lib.some((e) => e.name === s.name),
                    )
                  )
                    throw Error();
                const validDay = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k);
                if (
                  v.feedback &&
                  (!Array.isArray(v.feedback) ||
                    v.feedback.some(
                      (x: any) =>
                        !muscles.includes(x.name) ||
                        ![x.actual, x.at, x.rule, x.base].every(
                          Number.isFinite,
                        ) ||
                        x.actual <= 0 ||
                        x.actual > 240 ||
                        x.base <= 0,
                    ))
                )
                  throw Error();
                for (const [key, p] of Object.entries(v.plans || {}) as [
                  string,
                  any,
                ][]) {
                  if (
                    !validDay(key) ||
                    typeof p.title !== "string" ||
                    !Array.isArray(p.moves) ||
                    p.moves.some(
                      (x: any) =>
                        !lib.some((e) => e.name === x.name) ||
                        !Number.isInteger(x.count) ||
                        x.count < 1 ||
                        x.count > 12,
                    )
                  )
                    throw Error();
                }
                for (const [key, p] of Object.entries(v.photos || {}))
                  if (
                    !validDay(key) ||
                    typeof p !== "string" ||
                    !p.startsWith("data:image/jpeg;base64,") ||
                    p.length > 150000
                  )
                    throw Error();
                for (const [key, p] of Object.entries(v.cycles || {}) as [
                  string,
                  any,
                ][])
                  if (
                    !validDay(key) ||
                    typeof p.start !== "boolean" ||
                    typeof p.symptoms !== "string"
                  )
                    throw Error();
                recovery(v.log, lib, v.p, Date.now(), v.rules);
                for (const m of [...v.meals, ...v.plates]) total(m.items);
                if (v.mealDraft) {
                  if (typeof v.mealDraft.name !== "string" || !Array.isArray(v.mealDraft.items) ||
                      v.mealDraft.items.some((item: { qty: number }) => !Number.isFinite(item.qty) || item.qty < 0)) throw Error();
                  total(v.mealDraft.items.map((item: { qty: number }) => ({ ...item, qty: item.qty || 1 })));
                }
                if (
                  !confirm(
                    "Replace the current local profile, logs and draft with this backup?",
                  )
                )
                  return;
                await restore(v, draft);
              } catch {
                note(
                  "Restore failed. Check the Fibrune backup and available storage.",
                );
              }
            }}
          />
        </label>
      </div>
      <h3>Spreadsheet exports</h3>
      <div className="row">
        <button
          onClick={() =>
            download(
              "training.csv",
              csv([
                [
                  "Date",
                  "Exercise",
                  "Reps or minutes",
                  "kg",
                  "RPE",
                  "Session seconds",
                ],
                ...d.log.flatMap((w) =>
                  w.sets.map((s) => [
                    new Date(w.at).toISOString(),
                    s.name,
                    s.reps,
                    s.kg,
                    s.rpe,
                    w.duration,
                  ]),
                ),
              ]),
            )
          }
        >
          Training CSV
        </button>
        <button
          onClick={() =>
            download(
              "nutrition.csv",
              csv([
                [
                  "Date",
                  "Meal",
                  "Food",
                  "Quantity",
                  "Unit",
                  "kcal",
                  "Protein",
                  "Carbs",
                  "Fat",
                  "Fiber",
                ],
                ...d.meals.flatMap((m) =>
                  m.items.map((i) => [
                    new Date(m.at).toISOString(),
                    m.name,
                    i.food.name,
                    i.qty,
                    i.unit,
                    ...Object.values(total([i])),
                  ]),
                ),
              ]),
            )
          }
        >
          Meals CSV
        </button>
        <button
          onClick={() => {
            const a = d.entries || [],
              keys = [...new Set(a.flatMap((e) => Object.keys(e)))];
            download(
              "checkins.csv",
              csv([
                keys,
                ...a.map((e) => keys.map((k) => e[k as keyof typeof e])),
              ]),
            );
          }}
        >
          Check-ins CSV
        </button>
      </div>
      <p>{msg}</p>
    </>
  );
}
