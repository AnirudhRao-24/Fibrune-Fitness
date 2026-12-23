import "./styles/dropdown.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "./styles/base.css";
import "./styles/theme.css";
import "./styles/dashboard.css";
import "./styles/account.css";
import "./styles/motion.css";
import "./styles/tools.css";
import "./styles/mobile.css";
import "./styles/profile.css";
import "./styles/studio.css";
import { App } from "./app/App";
import { ActionDialogProvider } from "./components/ActionDialog";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";

import logo from "../assets/branding/icon-192.png";
import { clearOldLocalSession } from "./storage/vault";
import { resumeGuest } from "./storage/guestJournal";
import { needsProfileSetup, type SessionAccount } from "./storage/session";
import { JournalOpenError } from "./storage/firebaseJournal";
import { SignIn } from "./features/auth/SignIn";
import { ProfileSetup } from "./features/profile/ProfileSetup";
import { ReleaseUpdate } from "./features/profile/ReleaseUpdate";
import { clearReminders } from "./features/profile/useReminders";
import { firebaseAvailable } from "./features/auth/firebaseConfig";
import {
  resumeFirebase,
  watchFirebaseSession,
} from "./features/auth/firebaseAuth";

const icon = document.createElement("link");
icon.rel = "icon";
icon.href = logo;
document.head.append(icon);

function SignedIn({
  account,
  leave,
}: {
  account: SessionAccount;
  leave: () => void;
}) {
  const [setup, setSetup] = useState(
    () => needsProfileSetup(account.record),
  );
  useEffect(() => {
    if (
      account.provider === "google" ||
      account.provider === "firebase-email"
    ) {
      return watchFirebaseSession(account.id, leave);
    }
  }, [account, leave]);
  if (setup) {
    return (
      <ProfileSetup
        account={account}
        leave={leave}
        complete={() => {
          window.scrollTo(0, 0);
          setSetup(false);
        }}
      />
    );
  }
  return <App account={account} leave={leave} />;
}

function Gate() {
  const [session, enter] = useState<SessionAccount | null | undefined>(
    undefined,
  );
  const [resumeError, setResumeError] = useState("");
  const [journalFailed, setJournalFailed] = useState(false);
  useEffect(() => {
    let active = true;
    async function restore() {
      let error = "";
      let retryJournal = false;
      clearOldLocalSession();
      const firebase = firebaseAvailable()
        ? await resumeFirebase().catch((cause) => {
            if (cause instanceof JournalOpenError) {
              error = cause.message;
              retryJournal = true;
            } else error = "Could not restore your sign-in. Please sign in again.";
            return null;
          })
        : null;
      const account =
        firebase ??
        (retryJournal ? null : await resumeGuest().catch(() => {
          error = "Could not open the guest journal. Check your device storage and try again.";
          return null;
        }));
      if (active) {
        if (!account && error) setResumeError(error);
        if (!account) clearReminders();
        setJournalFailed(retryJournal);
        enter(account);
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, []);
  if (session === undefined)
    return <main className="setupPage gateLoading"><span className="gateSpinner" role="status" aria-label="Loading" /></main>;
  if (!session)
    return (
      <>
        <SignIn
          initialError={resumeError}
          initialJournalFailure={journalFailed}
          enter={(account) => {
            setResumeError("");
            setJournalFailed(false);
            enter(account);
          }}
        />
        <ReleaseUpdate />
      </>
    );
  return (
    <ActionDialogProvider key={session.provider + ":" + session.id}>
      <SignedIn
        account={session}
        leave={() => {
          clearReminders();
          window.scrollTo(0, 0);
          enter(null);
        }}
      />
    </ActionDialogProvider>
  );
}
const root = document.getElementById("root")!;
if (window.top === window.self) createRoot(root).render(<Gate />);
else root.textContent = "Open Fibrune in its own tab to access your journal.";
