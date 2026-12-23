import { Dropdown } from "../../components/Dropdown";
import { useActionDialog } from "../../components/ActionDialog";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import logo from "../../../assets/branding/icon-192.png";
import { goals, init } from "../../app/data";
import type { Profile } from "../../domain/engine";
import { cleanLegacy } from "../../storage/legacy";
import type { SessionAccount } from "../../storage/session";
import { ActivityLevel } from "./ActivityLevel";
import { MeasurementFields } from "./Measurements";

const goalLabels: Record<string, string> = {
  Hypertrophy: "Build muscle",
  Strength: "Get stronger",
  Recomposition: "Build muscle and lose fat",
};

export function ProfileSetup({
  account,
  complete,
  leave,
}: {
  account: SessionAccount;
  complete: () => void;
  leave: () => void;
}) {
  const { ask } = useActionDialog();
  const [initial] = useState(() => {
    if (account.record) return cleanLegacy(account.record.data);
    const data = init();
    return {
      ...data,
      p: { ...data.p, name: account.guest ? "Guest" : account.name },
    };
  });
  const [draft, edit] = useState(initial.p);
  const [busy, wait] = useState(false);
  const [error, report] = useState("");

  function patch(values: Partial<Profile>) {
    edit((previous) => ({ ...previous, ...values }));
    report("");
  }

  return (
    <main className="setupPage">
      <section className="editor setupCard" aria-labelledby="setup-title">
        <div className="wordmark">
          <img src={logo} alt="" /> Fibrune
        </div>
        <h1 id="setup-title">Set up your fitness profile</h1>
        <p>Enter your basics. You can update them in Profile any time.</p>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            const name = draft.name.trim();
            if (!name) {
              report("Enter a display name.");
              return;
            }
            wait(true);
            report("");
            try {
              await account.save({
                data: { ...initial, p: { ...draft, name }, setup: false },
                draft: account.record?.draft ?? [],
              });
              complete();
            } catch (cause) {
              report(
                cause instanceof Error
                  ? cause.message
                  : "Could not save your profile. Try again.",
              );
              wait(false);
            }
          }}
        >
          <fieldset disabled={busy}>
            <div className="formGrid">
              <label>
                Display name
                <input
                  autoComplete="nickname"
                  maxLength={60}
                  value={draft.name}
                  onChange={(event) => patch({ name: event.target.value })}
                  required
                />
              </label>
              <label>
                Age (years)
                <input
                  type="number"
                  inputMode="numeric"
                  min="18"
                  max="110"
                  value={draft.age || ""}
                  onChange={(event) =>
                    patch({ age: Number(event.target.value) })
                  }
                  required
                />
              </label>
              <MeasurementFields profile={draft} patch={patch} required />
              <ActivityLevel
                value={draft.activity}
                onChange={(activity) => patch({ activity })}
                required
              />
            </div>
            <details className="setupOptions">
              <summary>Training and nutrition preferences (optional)</summary>
              <div className="formGrid">
                <label>
                  Training goal
                  <Dropdown
                    value={draft.goal}
                    onChange={(event) => patch({ goal: event.target.value })}
                  >
                    <option value="">Choose a goal</option>
                    {goals.map((goal) => (
                      <option key={goal} value={goal}>
                        {goalLabels[goal] || goal}
                      </option>
                    ))}
                  </Dropdown>
                </label>
                <label>
                  Training experience
                  <Dropdown
                    value={draft.experience}
                    onChange={(event) =>
                      patch({ experience: event.target.value })
                    }
                  >
                    <option value="">Choose your experience</option>
                    <option>Beginner</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                  </Dropdown>
                </label>
                <label>
                  Usual sleep (hours)
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    max="24"
                    step="any"
                    value={draft.sleep || ""}
                    onChange={(event) =>
                      patch({ sleep: Number(event.target.value) })
                    }
                    onInvalid={(event) => {
                      const details = event.currentTarget.closest("details");
                      if (details) details.open = true;
                    }}
                  />
                </label>
                <label>
                  Sex for calorie estimates
                  <Dropdown
                    value={draft.sex}
                    onChange={(event) => patch({ sex: event.target.value })}
                  >
                    <option value="">Prefer not to say</option>
                    <option>Male</option>
                    <option>Female</option>
                  </Dropdown>
                </label>
              </div>
            </details>
            {error && (
              <p className="saveError" role="alert">
                {error}
              </p>
            )}
            <div className="saveRow">
              <button
                type="button"
                onClick={async () => {
                  if (!await ask({ title: "Log out?", message: "You’ll return to sign-in.", label: "Log out" })) return;
                  wait(true);
                  try {
                    await account.signOut();
                    leave();
                  } catch (cause) {
                    report(
                      cause instanceof Error
                        ? cause.message
                        : "Could not sign out. Try again.",
                    );
                    wait(false);
                  }
                }}
              >
                Back to sign in
              </button>
              <button className="primary" type="submit">
                {busy ? "Please wait…" : "Start using Fibrune"} <ArrowRight />
              </button>
            </div>
          </fieldset>
        </form>
      </section>
    </main>
  );
}
