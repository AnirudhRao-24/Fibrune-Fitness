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
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";

import logo from "../assets/branding/icon-192.png";
import { clearOldLocalSession } from "./storage/vault";
import { resumeGuest } from "./storage/guestJournal";
import type { SessionAccount } from "./storage/session";
import { SignIn } from "./features/auth/SignIn";
import { ProfileSetup } from "./features/profile/ProfileSetup";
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
    () => !account.record || !!account.record.data.setup,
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
  useEffect(() => {
    let active = true;
    async function restore() {
      let error = "";
      clearOldLocalSession();
      const firebase = firebaseAvailable()
        ? await resumeFirebase().catch(() => {
            error = "Could not restore your sign-in. Please sign in again.";
            return null;
          })
        : null;
      const account =
        firebase ??
        (await resumeGuest().catch(() => {
          error = "Could not open the guest journal. Check your device storage and try again.";
          return null;
        }));
      if (active) {
        if (!account && error) setResumeError(error);
        enter(account);
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, []);
  if (session === undefined) return null;
  if (!session)
    return (
      <SignIn
        initialError={resumeError}
        enter={(account) => {
          setResumeError("");
          enter(account);
        }}
      />
    );
  return (
    <SignedIn
      key={session.provider + ":" + session.id}
      account={session}
      leave={() => {
        window.scrollTo(0, 0);
        enter(null);
      }}
    />
  );
}
const root = document.getElementById("root")!;
if (window.top === window.self) createRoot(root).render(<Gate />);
else root.textContent = "Open Fibrune in its own tab to access your journal.";
