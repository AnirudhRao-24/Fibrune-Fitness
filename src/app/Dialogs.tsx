import { Dropdown } from "../components/Dropdown";
import { useActionDialog } from "../components/ActionDialog";
import { Plus, ScanLine, Star, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { date, select } from "../components/fields";
import { Checkin } from "../features/journal/Checkin";
import { Recipe } from "../features/nutrition/Recipe";
import { Scanner } from "../features/nutrition/Scanner";
import { Backup } from "../features/profile/Backup";
import { NotificationSettings } from "../features/profile/ReminderSettings";
import { ProfileIdentity } from "../features/profile/ProfileIdentity";
import { Demo } from "../features/training/Demo";
import { muscleLabel } from "../features/body/regions";
import { gear } from "./data";
import { type Workspace } from "./useWorkspace";

import { exercise, food, muscles, outlook } from "../domain/engine";
import { cleanLegacy } from "../storage/legacy";
import { Studio } from "./ToolPanels";
import { Quick } from "./navigation";

export function Dialogs({
  account,
  d,
  go,
  shift,
  modal,
  open,
  sets,
  change,
  items,
  plate,
  search,
  find,
  pinned,
  pinFilter,
  meal,
  title,
  filter,
  limit,
  save,
  lib,
  pantry,
  shown,
  sel,
  breakdown,
  check,
  navigate,
  preview,
  add,
  props,
  favorites,
  error,
  logout,
  reminders,
}: Workspace) {
  const { ask } = useActionDialog();
  const overlay = useRef<HTMLDialogElement>(null);
  const [signingOut, wait] = useState(false);
  useEffect(() => {
    const dialog = overlay.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    if (modal === "Quick actions") overlay.current?.querySelector("input")?.focus();
  }, [modal]);
  return (
    <dialog
      ref={overlay}
      className={modal === "Log out" ? "shade studioOverlay logoutOverlay" : "shade studioOverlay"}
      aria-labelledby="dialog-title"
      onCancel={(event) => { event.preventDefault(); if (!signingOut) open(""); }}
      onMouseDown={(e) => e.target === e.currentTarget && !signingOut && open("")}
    >
      <article className="dialog studioSheet">
        <h2 aria-labelledby="dialog-title">
          <span id="dialog-title">{sel ? muscleLabel(sel.name) : modal}</span>
          <button className="link" aria-label="Close" disabled={signingOut} onClick={() => open("")}>
            <X />
          </button>
        </h2>
        {error && <p className="saveError" role="alert">{error}{" "}
          <button className="link" onClick={() => open("Backup & export")}>Export a backup</button>
        </p>}
        <Studio
          {...props}
          modal={modal}
          sets={sets}
          change={change}
          preview={(e, n) => {
            preview(e);
            shift(n);
          }}
          meal={(a, name) => {
            plate([...items, ...a]);
            if (!meal) title(name);
            open("");
          }}
        />
        {modal === "Daily check-in" && <Checkin {...props} />}
        {modal === "Notifications" && <NotificationSettings {...reminders} />}
        {modal === "Edit profile" && (
          <ProfileIdentity
            name={d.p.name}
            avatar={d.avatar}
            googleAvatar={account.googleAvatar}
            save={(name, avatar) => save({ p: { ...d.p, name }, avatar }, "Profile saved")}
            cancel={() => open("")}
          />
        )}
        {modal === "Log out" && (
          <>
            <p>{account.guest
              ? "Your guest journal stays on this device. Choose Continue as guest to reopen it."
              : "Sign in again to reopen your journal. Fibrune will finish any pending sync before you leave."}</p>
            {signingOut && <p role="status">Logging out…</p>}
            <div className="row">
              <button type="button" autoFocus disabled={signingOut} onClick={() => open("")}>Cancel</button>
              <button type="button" className="primary" disabled={signingOut} onClick={async () => {
                wait(true);
                try { await logout(); } finally { wait(false); }
              }}>Log out</button>
            </div>
          </>
        )}
        {modal === "Scan barcode" && (
          <Scanner
            d={d}
            save={save}
            add={(food) => {
              plate([...items, { food, qty: 100, unit: "g" }]);
              open("");
            }}
          />
        )}
        {modal === "Recipe calculator" && (
          <Recipe
            d={d}
            save={save}
            items={items}
            add={(food) => {
              plate([{ food, qty: 1, unit: "units" }]);
              title(food.name);
              open("");
            }}
          />
        )}
        {modal === "Backup & export" && (
          <Backup
            d={d}
            sets={sets}
            restore={async (data, draft) => {
              await account.save({
                data: {
                  ...cleanLegacy(data),
                  setup: false,
                  live: data.live || 0,
                  restEnd: data.restEnd || 0,
                },
                draft,
              });
              location.reload();
            }}
          />
        )}
        {modal === "Quick actions" && <Quick navigate={navigate} open={open} />}
        {sel && (
          <>
            <h1>{sel.last ? sel.pct + "% estimated recovery" : "No training logged"}</h1>
            {sel.last > 0 && (
              <p>
                Last trained · {date(sel.last)}
                <br />
                {sel.ready > shown
                  ? "Estimated time to 95% · " + outlook(sel.ready, shown)
                  : "95% threshold reached"}
              </p>
            )}
            {sel.last > 0 && sel.sides && (
              <p>
                {["Left", "Right"]
                  .map(
                    (k) =>
                      k +
                      " · " +
                      (sel.sides![k].last
                        ? sel.sides![k].pct + "%"
                        : "Untracked"),
                  )
                  .join(" / ")}
                <br />
                The summary uses the more fatigued side.
              </p>
            )}
            {check?.soreness != null && (
              <p>
                Reported soreness · {check.soreness}/5 on {check.day}
              </p>
            )}
            {breakdown.length > 0 && (
              <section className="workSummary">
                <small>
                  Sets in 7 days ·{" "}
                  {breakdown
                    .filter((x) => x.direct)
                    .reduce((n, x) => n + x.sets, 0)}{" "}
                  direct ·{" "}
                  {breakdown
                    .filter((x) => !x.direct)
                    .reduce((n, x) => n + x.sets, 0)}{" "}
                  assisting
                </small>
                {breakdown.map((x) => (
                  <div key={x.name}>
                    <span>
                      {x.name}
                      <small>
                        {x.direct ? "Primary" : "Assisting"} · Avg RPE{" "}
                        {(x.effort / x.sets).toFixed(1)}
                      </small>
                    </span>
                    <b>
                      {x.sets} {x.sets === 1 ? "set" : "sets"}
                    </b>
                  </div>
                ))}
              </section>
            )}
            <details className="recoverySettings">
              <summary>Recovery settings</summary>
              <p>
                Use the 95% estimate alongside how you feel during warm-ups.
                Sets, reps, effort, sleep and experience affect the estimate.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const hours = Number(new FormData(e.currentTarget).get("hours"));
                  save({ rules: { ...d.rules, [sel.name]: hours } });
                  open("");
                }}
              >
                <label>
                  Personal baseline (hours)
                  <input
                    name="hours"
                    type="number"
                    min="1"
                    max="240"
                    defaultValue={d.rules[sel.name]}
                    required
                  />
                </label>
                <button>Apply recovery window</button>
              </form>
            </details>
            <button
              onClick={() => {
                find(sel.name);
                pinFilter(false);
                limit("All equipment");
                go(1);
                open("Exercise library");
              }}
            >
              Browse exercises
            </button>
          </>
        )}
        {modal === "Exercise library" && (
          <>
            <div className="row">
              <input
                autoFocus
                placeholder="Search movement or muscle"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              {select(["All equipment", ...gear], filter, limit)}
              <button
                aria-pressed={pinned}
                className="fav"
                onClick={() => pinFilter(!pinned)}
              >
                <Star />
                Favorites ({favorites.length})
              </button>
              <button onClick={() => open("Custom exercise")}>Custom</button>
            </div>
            <div className="results exerciseResults">
              {lib
                .filter(
                  (e) =>
                    (!pinned || favorites.includes(e.name)) &&
                    (filter === "All equipment" || filter === e.equipment) &&
                    [e.name, ...Object.keys(e.weights), ...Object.keys(e.weights).map(muscleLabel)]
                      .join(" ")
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                )
                .map((e) => (
                  <div className="exercisePick" key={e.name}>
                    <details>
                      <summary>
                        <strong>{e.name}</strong><small>{e.equipment}</small>
                      </summary>
                      <p>{e.primaryMuscles.map(muscleLabel).join(", ")} · {e.pattern}</p>
                      <Demo ex={e} />
                      <button className="link" onClick={() => preview(e)}>
                        <ScanLine /> View muscles in 3D
                      </button>
                      <div className="row">
                        <button
                          className="fav"
                          aria-pressed={favorites.includes(e.name)}
                          onClick={() => save({
                            favorites: favorites.includes(e.name)
                              ? favorites.filter((name) => name !== e.name)
                              : [...favorites, e.name],
                          })}
                        >
                          <Star />
                          {favorites.includes(e.name) ? "Unpin" : "Pin exercise"}
                        </button>
                      </div>
                    </details>
                    <button className="exerciseAdd" aria-label={"Add " + e.name} onClick={() => add(e.name)}><Plus /></button>
                  </div>
                ))}
              <p className="nothing">
                No matching exercises. Try another search or clear the filters.
              </p>
            </div>
          </>
        )}
        {modal.startsWith("Custom") && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                get = (k: string) => String(f.get(k) || "").trim(),
                name = get("name");
              if (!name || name.length > 160 || [...lib, ...pantry].some((a) => a.name === name))
                return void ask({ title: "Choose a unique name" });
              if (modal === "Custom exercise") {
                save({
                  custom: [
                    ...d.custom,
                    exercise({
                      name,
                      equipment: get("gear"),
                      primaryMuscles: [get("primary")],
                      secondaryMuscles: get("secondary")
                        ? [get("secondary")]
                        : [],
                      cues: get("cues"),
                      pattern: get("pattern"),
                    }),
                  ],
                });
                add(name);
              } else {
                const a = food(
                  name,
                  +get("kcal"),
                  +get("protein"),
                  +get("carbs"),
                  +get("fat"),
                  +get("fiber"),
                  Object.fromEntries(
                    ["units", "ml", "tbsp"]
                      .filter((k) => +get(k) > 0)
                      .map((k) => [k, +get(k)]),
                  ),
                );
                save({ extra: [...d.extra, a] });
                plate([...items, { food: a, qty: 100, unit: "g" }]);
                open("");
              }
            }}
          >
            <input name="name" placeholder="Name" required maxLength={160} />
            {modal === "Custom exercise" ? (
              <>
                {[gear, muscles, ["", ...muscles]].map((opts, i) => (
                  <label key={i}>
                    {["Equipment", "Primary", "Secondary"][i]}
                    <Dropdown name={["gear", "primary", "secondary"][i]}>
                      {opts.map((k) => (
                        <option key={k} value={k}>{i ? muscleLabel(k) : k}</option>
                      ))}
                    </Dropdown>
                  </label>
                ))}
                <input placeholder="Movement pattern" required name="pattern" maxLength={160} />
                <input placeholder="Cues" name="cues" maxLength={4_000} />
              </>
            ) : (
              <>
                <p>
                  Per 100 g. Enter optional gram weights for other portions.
                </p>
                {[
                  "kcal",
                  "protein",
                  "carbs",
                  "fat",
                  "fiber",
                  "units",
                  "ml",
                  "tbsp",
                ].map((k, i) => (
                  <label key={k}>
                    {i >= 5 ? "Grams per " + k : k}
                    <input
                      type="number"
                      min="0"
                      max={i === 0 ? 1000 : i < 5 ? 100 : 100_000}
                      step="any"
                      required={i < 5}
                      name={k}
                    />
                  </label>
                ))}
              </>
            )}
            <button className="primary">Save and add</button>
          </form>
        )}
      </article>
    </dialog>
  );
}
