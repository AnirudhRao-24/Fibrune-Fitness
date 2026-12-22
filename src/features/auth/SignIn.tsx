import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { useState } from "react";
import logo from "../../../assets/branding/icon-192.png";
import { Sculpture } from "../../components/Sculpture";
import { guest, login, type Account } from "../../storage/vault";

export function SignIn({ enter }: { enter: (s: Account) => void }) {
  const [signup, mode] = useState(false),
    [show, reveal] = useState(false),
    [busy, wait] = useState(false),
    [error, note] = useState("");
  const legacy =
    !!localStorage.getItem("myotwin") &&
    !localStorage.getItem("fibrune.imported");
  function switchMode() {
    mode(!signup);
    note("");
    reveal(false);
  }
  async function run(fn: () => Promise<Account>) {
    wait(true);
    note("");
    try {
      enter(await fn());
    } catch (e) {
      note(
        e instanceof Error
          ? e.message
          : "Sign-in failed. Allow browser storage and try again.",
      );
      wait(false);
    }
  }
  return (
    <div className="entry">
      <div className="poster">
        <div className="wordmark">
          <img src={logo} alt="" />
          Fibrune
        </div>
        <Sculpture />
        <div className="posterText">
          <small>FIBRUNE / TRAINING JOURNAL</small>
          <h1>
            Your training.
            <br />
            <em>In motion.</em>
          </h1>
          <p>Track your workouts, nutrition and recovery in one place.</p>
        </div>
      </div>
      <div className="signPanel">
        <div className="signBox">
          <div className="wordmark">
            <img src={logo} alt="" />
            Fibrune
          </div>
          <h2>{signup ? "Create your account" : "Welcome back"}</h2>
          <p>
            {signup
              ? "Save your workouts and recovery history in this browser."
              : "Log in to your Fibrune profile on this device."}
          </p>
          <form
            key={String(signup)}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                email = String(f.get("email")),
                password = String(f.get("password")),
                name = String(f.get("displayName") || "").trim();
              if (signup && !name) return note("Enter a display name.");
              if (signup && password !== f.get("confirm"))
                return note("The passwords don’t match.");
              run(async () => {
                let previous;
                if (signup && f.get("import")) {
                  const data = JSON.parse(
                    localStorage.getItem("myotwin") || "null",
                  );
                  const draft = JSON.parse(
                    localStorage.getItem("fibrune-sets") || "[]",
                  );
                  if (
                    !data?.p?.name ||
                    !Array.isArray(data.log) ||
                    !Array.isArray(data.meals) ||
                    !Array.isArray(draft)
                  )
                    throw Error(
                      "Previous records could not be read. Uncheck the copy option to start fresh.",
                    );
                  previous = {
                    data: {
                      ...data,
                      live: data.live || 0,
                      restEnd: data.restEnd || 0,

                      p: { ...data.p, name },
                    },
                    draft,
                  };
                }
                const account = await login(
                  email,
                  password,
                  signup ? name : undefined,
                  previous,
                );
                if (previous) localStorage.setItem("fibrune.imported", "1");
                return account;
              });
            }}
          >
            {signup && (
              <label>
                Display name
                <input
                  autoComplete="nickname"
                  name="displayName"
                  placeholder="Your name"
                  maxLength={60}
                  required
                />
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                autoComplete="username"
                name="email"
                placeholder="you@example.com"
                maxLength={254}
                required
              />
            </label>
            <label>
              Password
              <span className="secret">
                <input
                  type={show ? "text" : "password"}
                  name="password"
                  minLength={signup ? 10 : 1}
                  maxLength={256}
                  autoComplete={signup ? "new-password" : "current-password"}
                  placeholder={
                    signup ? "At least 10 characters" : "Enter your password"
                  }
                  required
                />
                <button
                  type="button"
                  aria-label={show ? "Hide password" : "Show password"}
                  aria-pressed={show}
                  onClick={() => reveal(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            {signup && (
              <label>
                Confirm password
                <input
                  type={show ? "text" : "password"}
                  name="confirm"
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  required
                />
              </label>
            )}
            {signup && legacy && (
              <label className="old">
                <input type="checkbox" name="import" />
                Copy my previous Fibrune records into this account. The original
                unencrypted browser copy will remain.
              </label>
            )}
            {signup && (
              <small>
                Use a unique password. There’s no email verification or password
                reset for local accounts.
              </small>
            )}
            {error && <div role="alert">{error}</div>}
            <button className="primary" disabled={busy}>
              {busy ? "Please wait…" : signup ? "Create account" : "Log in"}
              <ArrowRight />
            </button>
          </form>
          <div className="swapMode">
            {signup ? "Already registered?" : "New to Fibrune?"}{" "}
            <button disabled={busy} onClick={switchMode}>
              {signup ? "Log in" : "Sign up"}
            </button>
          </div>
          <div className="divider">or</div>
          <button disabled={busy} className="guest" onClick={() => run(guest)}>
            <UserRound />
            Continue as guest
          </button>
          <small className="privacy">
            <LockKeyhole />
            Guest data clears on logout or when this tab closes.
          </small>
        </div>
      </div>
    </div>
  );
}
