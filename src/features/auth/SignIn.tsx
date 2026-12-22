import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { useState } from "react";
import logo from "../../../assets/branding/icon-192.png";
import { Sculpture } from "../../components/Sculpture";
import { guest, login } from "../../storage/vault";
import type { SessionAccount } from "../../storage/session";
import {
  firebaseEmailLogin,
  loginWithGoogle,
  resetFirebasePassword,
} from "./firebaseAuth";
import {
  firebaseAvailable,
  firebaseEmailEnabled,
  googleUnavailableMessage,
} from "./firebaseConfig";
import { GoogleIcon } from "./GoogleIcon";

function signInMessage(cause: unknown) {
  const code =
    cause instanceof Error && "code" in cause ? cause.code : undefined;
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google sign-in was closed. Try again when you’re ready.";
    case "auth/popup-blocked":
      return "Allow pop-ups for Fibrune or open this page in a browser tab and try again.";
    case "auth/unauthorized-domain":
      return "This address needs to be added to Firebase Authentication’s authorized domains.";
    case "auth/network-request-failed":
      return "Could not reach Firebase. Check your connection and try again.";
    case "auth/operation-not-allowed":
      return "This sign-in method needs to be enabled in Firebase Authentication.";
    case "auth/configuration-not-found":
      return "Open Authentication in the Firebase Console and finish setting up the Google provider.";
    case "auth/email-already-in-use":
    case "auth/account-exists-with-different-credential":
      return "Try the sign-in method you used to create this account.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Check your email address and password, then try again.";
    case "auth/weak-password":
      return "Choose a password that meets the minimum requirements.";
    case "auth/too-many-requests":
      return "Please wait a moment before trying to sign in again.";
    default:
      return typeof code === "string" && code.startsWith("auth/")
        ? "Firebase sign-in could not finish. Check your project settings and try again."
        : cause instanceof Error
          ? cause.message
          : "Sign-in failed. Check your browser storage and try again.";
  }
}

export function SignIn({
  enter,
  initialError = "",
}: {
  enter: (session: SessionAccount) => void;
  initialError?: string;
}) {
  const firebaseEmail = firebaseAvailable() && firebaseEmailEnabled;
  const [signup, mode] = useState(false),
    [cloud, setCloud] = useState(firebaseEmail),
    [show, reveal] = useState(false),
    [busy, wait] = useState(false),
    [error, note] = useState(initialError),
    [status, announce] = useState("");
  const legacy =
    !cloud &&
    !!localStorage.getItem("myotwin") &&
    !localStorage.getItem("fibrune.imported");
  function switchMode() {
    mode(!signup);
    note("");
    announce("");
    reveal(false);
  }
  async function run(fn: () => Promise<SessionAccount>) {
    wait(true);
    note("");
    announce("");
    try {
      enter(await fn());
    } catch (e) {
      note(signInMessage(e));
      wait(false);
    }
  }
  async function reset(form: HTMLFormElement | null) {
    const email = form?.elements.namedItem("email");
    if (!(email instanceof HTMLInputElement) || !email.reportValidity()) return;
    note("");
    announce("");
    wait(true);
    try {
      await resetFirebasePassword(email.value);
      announce(
        "If this address has an account, check your inbox for a reset link.",
      );
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "auth/user-not-found"
      )
        announce(
          "If this address has an account, check your inbox for a reset link.",
        );
      else note(signInMessage(error));
    } finally {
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
              ? cloud
                ? "Create a Firebase account to sign in with email."
                : "Save your workouts and recovery history in this browser."
              : "Log in to your Fibrune profile on this device."}
          </p>
          <button
            type="button"
            disabled={busy}
            className="googleSignIn"
            onClick={() => {
              if (firebaseAvailable()) void run(loginWithGoogle);
              else {
                announce("");
                note(googleUnavailableMessage());
              }
            }}
          >
            <GoogleIcon />
            Continue with Google
          </button>
          <div className="divider">
            {cloud ? "or use email" : "or use a local account"}
          </div>
          {error && <div role="alert">{error}</div>}
          {status && <p role="status">{status}</p>}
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
              if (cloud) {
                void run(() =>
                  firebaseEmailLogin(
                    email,
                    password,
                    signup ? name : undefined,
                  ),
                );
                return;
              }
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
            {signup && !cloud && (
              <small>
                Use a unique password. There’s no email verification or password
                reset for local accounts.
              </small>
            )}
            {cloud && !signup && (
              <button
                className="link resetPassword"
                type="button"
                disabled={busy}
                onClick={(event) => void reset(event.currentTarget.form)}
              >
                Forgot password?
              </button>
            )}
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
          {firebaseEmail && (
            <button
              className="link accountMode"
              type="button"
              disabled={busy}
              onClick={() => {
                setCloud(!cloud);
                mode(false);
                reveal(false);
                note("");
                announce("");
              }}
            >
              {cloud
                ? "Use an existing local account"
                : "Use Firebase email sign-in"}
            </button>
          )}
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
