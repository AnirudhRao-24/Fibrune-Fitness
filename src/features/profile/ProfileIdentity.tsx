import { useState } from "react";
import { acceptedImageTypes, createProfileAvatar } from "../../shared/images";
import { ProfileAvatar } from "./ProfileAvatar";

export function ProfileIdentity({ name, avatar, googleAvatar, cancel, save }: {
  name: string;
  avatar?: string;
  googleAvatar?: string;
  cancel: () => void;
  save: (name: string, avatar: string | undefined) => Promise<boolean>;
}) {
  const [displayName, setDisplayName] = useState(name);
  const [photo, setPhoto] = useState(avatar);
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");

  async function choose(file: File) {
    setBusy(true);
    report("");
    try {
      setPhoto(await createProfileAvatar(file));
    } catch (cause) {
      report(cause instanceof Error ? cause.message : "Could not open this photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="profileIdentity" onSubmit={async (event) => {
      event.preventDefault();
      const next = displayName.trim();
      if (busy) return;
      if (!next) {
        report("Enter a display name.");
        return;
      }
      setBusy(true);
      report("");
      try {
        if (await save(next, photo)) cancel();
      } finally {
        setBusy(false);
      }
    }}>
      <div className="profileIdentityPhoto">
        <ProfileAvatar name={displayName} photo={photo ?? googleAvatar} />
        <div>
          <label>
            Profile photo
            <input type="file" accept={acceptedImageTypes} disabled={busy} onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void choose(file);
            }} />
          </label>
          {photo && <button type="button" className="link" disabled={busy} onClick={() => {
            setPhoto(undefined);
            report("");
          }}>{googleAvatar ? "Use Google photo" : "Remove photo"}</button>}
        </div>
      </div>
      <label>
        Display name
        <input maxLength={60} autoComplete="nickname" value={displayName} required disabled={busy}
          onChange={(event) => { setDisplayName(event.target.value); report(""); }} />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="row">
        <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
        <button type="submit" className="primary" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
      </div>
    </form>
  );
}
