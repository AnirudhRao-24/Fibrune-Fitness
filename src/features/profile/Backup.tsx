import { Download } from "lucide-react";
import { useState } from "react";
import type { Data } from "../../app/data";
import { useActionDialog } from "../../components/ActionDialog";
import { total, type SetLog } from "../../domain/engine";
import { maxJournalBytes, readBackup } from "../../storage/journalInput";
import { day } from "../../domain/tracking";
import { androidBridge, isAndroidApp } from "../../shared/androidBridge";
import { spreadsheetCsv as csv } from "../../shared/spreadsheetCsv";

function download(name: string, body: string) {
  const filename = "Fibrune-" + day() + "-" + name;
  if (isAndroidApp()) {
    const bridge = androidBridge();
    if (!bridge) throw Error("Update Android System WebView to export a backup.");
    if (body.length > 16_000_000) throw Error("This backup is too large to export on Android.");
    bridge.postMessage(JSON.stringify({ action: "export", filename, body }));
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
export function Backup({
  d,
  sets,
  restore,
}: {
  d: Data;
  sets: SetLog[];
  restore: (data: Data, draft: SetLog[]) => Promise<void>;
}) {
  const { ask } = useActionDialog();
  const [msg, note] = useState("");
  function exportFile(name: string, body: string) {
    try {
      download(name, body);
      note("");
    } catch (cause) {
      note(cause instanceof Error ? cause.message : "Could not export this file.");
    }
  }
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
            exportFile(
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
                if (file.size > maxJournalBytes) throw Error("This backup is too large to open.");
                const { data, draft } = readBackup(await file.text());
                if (!await ask({ title: "Restore this backup?", message: "It will replace your current journal.", label: "Restore backup" })) return;
                await restore(data, draft);
              } catch (cause) {
                note(cause instanceof Error ? cause.message : "Could not restore this backup.");
              }
            }}
          />
        </label>
      </div>
      <h3>Spreadsheet exports</h3>
      <div className="row">
        <button
          onClick={() =>
            exportFile(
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
            exportFile(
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
            exportFile(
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
