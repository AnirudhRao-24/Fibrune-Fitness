import { useEffect, useState } from "react";
import { useActionDialog } from "../../components/ActionDialog";
import type { JournalSync, SyncStatus } from "../../storage/session";

const messages: Record<SyncStatus, string> = {
  checking: "Checking for journal updates…",
  saving: "Syncing your journal…",
  synced: "Your journal is up to date. Sign in on another device to reopen it.",
  offline: "Your changes are saved. Connect to the internet to sync them.",
  error: "Sync couldn’t finish. Try again or export a backup.",
  conflict: "Another device saved a different version. Export your current journal before opening the synced version.",
};

export function CloudSync({ sync }: { sync: JournalSync }) {
  const { ask } = useActionDialog();
  const [status, setStatus] = useState(() => sync.status());
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setStatus(sync.status());
    return sync.subscribe(setStatus);
  }, [sync]);

  async function restore() {
    if (!await ask({
      title: "Open the synced journal?",
      message: "Export your current journal first if you want to keep these changes.",
      label: "Open journal",
    })) return;
    setRestoring(true);
    setError("");
    try {
      await sync.restoreCloudCopy();
    } catch {
      setError("Could not open the synced journal. Check your connection and try again.");
      setRestoring(false);
    }
  }

  return (
    <div>
      <p role="status">{messages[status]}</p>
      {(status === "offline" || status === "error") && (
        <button type="button" onClick={sync.retry}>Retry sync</button>
      )}
      {status === "conflict" && (
        <button type="button" onClick={() => void restore()} disabled={restoring}>
          {restoring ? "Opening journal…" : "Open synced journal"}
        </button>
      )}
      {error && <p className="saveError" role="alert">{error}</p>}
    </div>
  );
}
