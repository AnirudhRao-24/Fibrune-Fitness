import type { Data } from "../app/data";
import type { SetLog } from "../domain/engine";

export type RecordSet = { data: Data; draft: SetLog[] };

export const tabSessionKey = "fibrune.session.1";

export type SyncStatus = "checking" | "saving" | "synced" | "offline" | "error" | "conflict";

export interface JournalSync {
  status(): SyncStatus;
  subscribe(listener: (status: SyncStatus) => void): () => void;
  retry(): void;
  restoreCloudCopy(): Promise<void>;
}

export interface SessionAccount {
  readonly id: string;
  readonly provider: "email" | "guest" | "google" | "firebase-email";
  readonly guest: boolean;
  readonly name: string;
  readonly email: string;
  record?: RecordSet;
  sync?: JournalSync;
  save(record: RecordSet): Promise<void>;
  signOut(discardUnsaved?: boolean): Promise<void>;
}
