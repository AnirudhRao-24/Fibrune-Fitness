import { ArrowRight, Eye, EyeOff, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import logo from "../../../assets/branding/icon-192.png";
import { Sculpture } from "../../components/Sculpture";
import { startGuest } from "../../storage/guestJournal";
import { JournalOpenError } from "../../storage/firebaseJournal";
import { login } from "../../storage/vault";
import { maxPasswordLength, minNewPasswordLength } from "../../storage/credentials";
import { readJournalJson, validateJournal } from "../../storage/journalInput";
import type { SessionAccount } from "../../storage/session";
import {
  endSignIn,
  firebaseEmailLogin,
  loginWithGoogle,
  resetFirebasePassword,
  resumeFirebase,
} from "./firebaseAuth";
import {
  firebaseAvailable,
  firebaseEmailEnabled,
  googleUnavailableMessage,
} from "./firebaseConfig";
import { GoogleIcon } from "./GoogleIcon";

const latestAttempt = { password: 0, reset: 0 };

function signInMessage(cause: unknown, google = false) {
  const code =
    cause instanceof Error && "code" in cause ? cause.code : undefined;
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google sign-in was closed. Try again when you’re ready.";
    case "auth/popup-blocked":
      return "Allow pop-ups for Fibrune or open this page in a browser tab and try again.";
    case "auth/unauthorized-domain":
      return "Sign-in is unavailable at this address.";
    case "auth/network-request-failed":
      return "Check your internet connection and try again.";
    case "auth/operation-not-allowed":
    case "auth/configuration-not-found":
      return "This sign-in method is unavailable right now.";
    case "auth/email-already-in-use":
      return "Could not create an account. Try signing in or resetting your password.";
    case "auth/account-exists-with-different-credential":
      return "Try the sign-in method you used to create this account.";
    case "auth/invalid-credential":
      if (google) return "Google could not confirm this sign-in. Choose your account again.";
      return "Check your email address and password, then try again.";
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Check your email address and password, then try again.";
    case "auth/weak-password":
      return "Choose a password that meets the minimum requirements.";
    case "auth/too-many-requests":
      return "Please wait a moment before trying to sign in again.";
    default:
      return typeof code === "string"
        ? "We couldn’t sign you in. Please try again."
        : cause instanceof Error
          ? cause.message
          : "We couldn’t sign you in. Please try again.";
  }
}

export function SignIn({
  enter,
  initialError = "",
  initialJournalFailure = false,
}: {
  enter: (session: SessionAccount) => void;
  initialError?: string;
  initialJournalFailure?: boolean;
}) {
  const firebaseEmail = firebaseAvailable() && firebaseEmailEnabled;
  const [signup, mode] = useState(false),
    [cloud, setCloud] = useState(firebaseEmail),
    [show, reveal] = useState(false),
    [busy, wait] = useState(false),
    [error, note] = useState(initialError),
    [journalFailed, setJournalFailed] = useState(initialJournalFailure),
    [status, announce] = useState("");
  const running = useRef(false);
  const portrait = useRef<HTMLDivElement>(null);
  const legacy =
    !!localStorage.getItem("myotwin") &&
    !localStorage.getItem("fibrune.imported");
  function switchMode() {
    mode(!signup);
    note("");
    announce("");
    reveal(false);
  }
  function begin(action?: keyof typeof latestAttempt) {
    if (running.current) return false;
    if (action) {
      const delay = action === "reset" ? 30_000 : 1_500;
      if (Date.now() - latestAttempt[action] < delay) {
        note("Wait a moment before trying again.");
        return false;
      }
      latestAttempt[action] = Date.now();
    }
    running.current = true;
    wait(true);
    note("");
    announce("");
    return true;
  }
  function end() {
    running.current = false;
    wait(false);
  }
  async function run(fn: () => Promise<SessionAccount>, action?: "password" | "google") {
    if (!begin(action === "password" ? action : undefined)) return;
    try {
      enter(await fn());
    } catch (e) {
      note(signInMessage(e, action === "google"));
      if (e instanceof JournalOpenError) setJournalFailed(true);
    } finally {
      end();
      announce("");
    }
  }
  async function reset(form: HTMLFormElement | null) {
    const email = form?.elements.namedItem("email");
    if (!(email instanceof HTMLInputElement) || !email.reportValidity()) return;
    if (!begin("reset")) return;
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
      end();
    }
  }
  return (
    <div className="entry studioEntry">
      <Sculpture anchor={portrait} scene="entry" />
      <div className="poster" ref={portrait}>
        <div className="wordmark">
          <img src={logo} alt="" />
          Fibrune
        </div>
        <div className="posterText">
          <h1>
            Your body,
            <br />
            <em>in focus.</em>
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
              ? "Create an account to start your training journal."
              : "Sign in to open your training journal."}
          </p>
          <button
            type="button"
            disabled={busy}
            className="googleSignIn"
            onClick={() => {
              if (firebaseAvailable()) void run(() => loginWithGoogle(announce), "google");
              else {
                announce("");
                note(googleUnavailableMessage());
              }
            }}
          >
            <GoogleIcon />
            Continue with Google
          </button>
          <button disabled={busy} className="guest" onClick={() => run(async () => {
            announce("Opening your guest journal…");
            await endSignIn();
            return startGuest();
          })}>
            <UserRound /> Continue as guest
          </button>
          <div className="divider">or use email</div>
          {error && <div role="alert">{error}</div>}
          {status && <p role="status">{status}</p>}
          {journalFailed && (
            <button type="button" className="link" disabled={busy} onClick={() => run(async () => {
              announce("Opening your journal…");
              const account = await resumeFirebase();
              if (account) return account;
              setJournalFailed(false);
              throw Error("Your sign-in expired. Please sign in again.");
            })}>Open journal again</button>
          )}
          {!cloud && !firebaseEmail && (
            <p>Open Fibrune from its launcher or in the installed app to create an account.</p>
          )}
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
              void run(async () => {
                announce(signup ? "Creating your account…" : "Signing in…");
                if (!cloud) {
                  await endSignIn();
                  return login(email, password);
                }
                const account = await firebaseEmailLogin(email, password, signup ? name : undefined, announce);
                if (signup && f.get("import") && !account.record) {
                  const previous = validateJournal({
                    data: readJournalJson(localStorage.getItem("myotwin") || "null"),
                    draft: readJournalJson(localStorage.getItem("fibrune-sets") || "[]"),
                  });
                  previous.data.p.name = name;
                  await account.save(previous);
                  localStorage.setItem("fibrune.imported", "1");
                }
                return account;
              }, "password");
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
                  minLength={signup ? minNewPasswordLength : 1}
                  maxLength={maxPasswordLength}
                  autoComplete={signup ? "new-password" : "current-password"}
                  placeholder={
                    signup ? "At least 12 characters" : "Enter your password"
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
                  maxLength={maxPasswordLength}
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  required
                />
              </label>
            )}
            {signup && legacy && (
              <label className="old">
                <input type="checkbox" name="import" />
                Copy my previous records into this journal.
              </label>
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
              {signup ? "Create account" : "Log in"}
              <ArrowRight />
            </button>
          </form>
          {cloud && <div className="swapMode">
            {signup ? "Already registered?" : "New to Fibrune?"}{" "}
            <button disabled={busy} onClick={switchMode}>
              {signup ? "Log in" : "Sign up"}
            </button>
          </div>}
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
              {cloud ? "Use an earlier sign-in" : "Back to email sign-in"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
