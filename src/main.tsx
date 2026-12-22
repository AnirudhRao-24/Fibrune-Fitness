import "./styles/dropdown.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "./styles/base.css";
import "./styles/theme.css";
import "./styles/dashboard.css";
import "./styles/account.css";
import "./styles/motion.css";
import "./styles/tools.css";
import "./styles/mobile.css";
import { App } from "./app/App";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";

import logo from "../assets/branding/icon-192.png";
import { Account, resume } from "./storage/vault";
import { SignIn } from "./features/auth/SignIn";
import { ProfileSetup } from "./features/profile/ProfileSetup";

const icon = document.createElement("link");
icon.rel = "icon";
icon.href = logo;
document.head.append(icon);

function SignedIn({ account, leave }: { account: Account; leave: () => void }) {
  const [setup, setSetup] = useState(() => !account.record || !!account.record.data.setup);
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
  const [session, enter] = useState<Account | null | undefined>(undefined);
  useEffect(() => {
    resume().then(enter);
  }, []);
  if (session === undefined) return null;
  if (!session) return <SignIn enter={enter} />;
  return (
    <SignedIn
      account={session}
      leave={() => {
        window.scrollTo(0, 0);
        enter(null);
      }}
    />
  );
}
createRoot(document.getElementById("root")!).render(<Gate />);
