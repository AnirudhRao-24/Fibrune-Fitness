import { Dropdown } from "../../components/Dropdown";
import {
  ArrowRight,
  Check,
  Database,
  Dumbbell,
  LogOut,
  ShieldCheck,
  UserRound,
  Utensils,
} from "lucide-react";
import { useState } from "react";
import notices from "../../../licenses/Attribution.txt?raw";
import { hasEnergyEstimate, hasTargets, targets, type Profile } from "../../domain/engine";
import type { Account } from "../../storage/vault";
import { ActivityLevel } from "./ActivityLevel";
import { MeasurementFields } from "./Measurements";

const groups = ["Personal", "Training", "Nutrition", "Account"];
const icons = [UserRound, Dumbbell, Utensils, ShieldCheck];
export function ProfilePage({
  p,
  initialSection,
  account,
  logout,
  backup,
  commit,
  gear,
  goals,

}: {
  p: Profile;
  initialSection: number;
  account: Account;
  logout: () => void;
  backup: () => void;
  commit: (p: Profile) => void;
  gear: string[];
  goals: string[];

}) {
  const [tab, select] = useState(initialSection),
    [draft, edit] = useState({ ...p, name: p.name }),
    [message, note] = useState("");
  const target = targets(draft);
  function patch(x: Partial<Profile>) {
    edit({ ...draft, ...x });
    note("");
  }
  function choices(key: keyof Profile, title: string, options: string[]) {
    return (
      <label>
        {title}
        <Dropdown
          value={String(draft[key])}
          onChange={(e) => patch({ [key]: e.target.value })}
        >
          <option value="">Choose…</option>
          {options.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Dropdown>
      </label>
    );
  }
  function numeric(
    key: keyof Profile,
    title: string,
    min: number,
    max: number,
  ) {
    return (
      <label>
        {title}
        <input
          type="number"
          placeholder={key === "offset" ? "No adjustment" : "Optional"}
          step={key === "age" ? 1 : "any"}
          min={min}
          max={max}
          defaultValue={
            !draft[key] ? "" : Number(draft[key])
          }
          onChange={(e) =>
            patch({
              [key]:
                key === "bodyFat"
                  ? e.target.value
                  : Number(e.target.value),
            })
          }
        />
      </label>
    );
  }
  return (
    <div className="settings">
      <aside className="identity">
        <div className="portrait">
          {p.name
            .split(/\s+/)
            .map((s) => s[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()}
        </div>
        <div className="who">
          <h2>{p.name}</h2>
          <p>{account.guest ? "Temporary guest session" : account.email}</p>
        </div>
        <div className="prefNav">
          {groups.map((s, i) => {
            const Icon = icons[i];
            return (
              <button
                key={s}
                aria-pressed={i === tab}
                onClick={() => select(i)}
              >
                <Icon />
                {s}
              </button>
            );
          })}
        </div>
        <button className="exit" onClick={logout}>
          <LogOut />
          Log out
        </button>
      </aside>
      <article className="editor">
        {account.guest && (
          <p className="intro">
            Guest changes stay in this tab. Export a backup before you log out.
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.name.trim()) {
              select(0);
              note("Enter a display name.");
              return;
            }
            if (target.carbs < 0 || !Number.isFinite(target.carbs)) {
              select(2);
              note(
                "Check your activity level, calorie adjustment and macro targets.",
              );
              return;
            }
            commit({ ...draft, name: draft.name.trim() });
          }}
        >
          <section hidden={tab !== 0} onInvalidCapture={() => select(0)}>
            <h2>Personal details</h2>
            <p>Body measurements are used to estimate your daily targets.</p>
            <div className="formGrid">
              <label className="full">
                Display name
                <input
                  maxLength={60}
                  autoComplete="nickname"
                  value={draft.name}
                  required
                  onChange={(e) => patch({ name: e.target.value })}
                />
              </label>
              {numeric("age", "Age (years)", 18, 110)}
              {choices("sex", "Sex for calorie estimate", ["Male", "Female"])}
              {numeric("bodyFat", "Body fat (% optional)", 1, 99)}
              <MeasurementFields profile={draft} patch={patch} />
            </div>
          </section>
          <section hidden={tab !== 1} onInvalidCapture={() => select(1)}>
            <h2>Training preferences</h2>
            <p>Save your training preferences and available equipment.</p>
            <div className="formGrid">
              {choices("goal", "Training goal", goals)}
              {choices("experience", "Experience", [
                "Beginner",
                "Intermediate",
                "Advanced",
              ])}
              {numeric("sleep", "Usual sleep (hours)", 1, 24)}
              <label>
                Training notes
                <input
                  placeholder="Preferences or limitations"
                  value={draft.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                />
              </label>
            </div>
            <h3>Available equipment</h3>
            <div className="equipment">
              {gear.map((g) => (
                <label key={g}>
                  <input
                    type="checkbox"
                    checked={draft.gear.includes(g)}
                    onChange={(e) =>
                      patch({
                        gear: e.target.checked
                          ? [...draft.gear, g]
                          : draft.gear.filter((a) => a !== g),
                      })
                    }
                  />
                  {g}
                </label>
              ))}
            </div>
          </section>
          <section hidden={tab !== 2} onInvalidCapture={() => select(2)}>
            <h2>Nutrition targets</h2>
            <p>
              Estimated resting energy is multiplied by your activity factor.
              Adjust the result using the daily calorie offset.
            </p>
            <div className="formGrid">
              <ActivityLevel value={draft.activity} onChange={(activity) => patch({ activity })} />
              {numeric("offset", "Daily offset (kcal)", -800, 800)}
              {numeric("protein", "Protein (g/kg)", 0.1, 4)}
              {numeric("fat", "Fat (g/kg)", 0.1, 3)}
            </div>
            <details className="setupOptions">
              <summary>Custom activity factor</summary>
              <div className="formGrid">
                <label>
                  Activity factor (1–2.5)
                  <input
                    type="number"
                    step="any"
                    min="1"
                    max="2.5"
                    value={draft.activity || ""}
                    onChange={(event) => patch({ activity: Number(event.target.value) })}
                    onInvalid={(event) => {
                      const details = event.currentTarget.closest("details");
                      if (details) details.open = true;
                    }}
                  />
                </label>
              </div>
            </details>
            {hasEnergyEstimate(draft) && (
              <p>
                Resting energy · {Math.round(target.bmr)} kcal
                <br />
                Estimated maintenance · {Math.round(target.tdee)} kcal
              </p>
            )}
          </section>
          <section hidden={tab !== 3}>
            <h2>Account & data</h2>
            <p>
              {account.guest
                ? "Guest data is temporary. Download a backup before logging out, then sign up and restore it to your new account."
                : "Your account and encrypted records are stored only in this browser. Clearing browser data or losing your password can make them inaccessible. Keep a private backup."}
            </p>
            <button type="button" onClick={backup}>
              <Database />
              Backup & export
            </button>
            <p>
              <a
                href={
                  "data:text/plain;charset=utf-8," + encodeURIComponent(notices)
                }
                download="Fibrune-notices.txt"
              >
                Download legal notices
              </a>
            </p>
          </section>
          {tab !== 3 && (
            <>
              {hasEnergyEstimate(draft) ? (
                <div className="targetPreview">
                  <small>Daily targets</small>
                  <div>
                    {(["kcal", "protein", "carbs", "fat"] as const).filter((key) => key === "kcal" || target[key] > 0).map((k) => (
                      <span key={k}>
                        <b>
                          {Math.round(target[k])}
                          {k === "kcal" ? "" : " g"}
                        </b>
                        {k === "kcal" ? "Calories" : k}
                      </span>
                    ))}
                  </div>
                  {!hasTargets(draft) && <p>Add optional protein and fat targets in Nutrition.</p>}
                </div>
              ) : (
                <p className="targetHint">
                  For a calorie estimate, enter age, sex, height and weight
                  under Personal and activity level under Nutrition.
                </p>
              )}
              {message && <p role="status">{message}</p>}
              <div className="saveRow">
                {tab < 2 && (
                  <button type="button" onClick={() => select(tab + 1)}>
                    {groups[tab + 1]}
                    <ArrowRight />
                  </button>
                )}
                <button className="primary">
                  <Check />
                  Save changes
                </button>
              </div>
            </>
          )}
        </form>
      </article>
    </div>
  );
}
