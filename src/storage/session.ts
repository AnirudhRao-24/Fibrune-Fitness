import type { Data } from "../app/data";
import type { SetLog } from "../domain/engine";

export type RecordSet = { data: Data; draft: SetLog[] };

export function needsProfileSetup(record?: RecordSet) {
  if (!record) return true;
  const { data, draft } = record;
  if (data.setup !== true) return false;
  const { age, height, weight, activity } = data.p;
  return !(age > 0 && height > 0 && weight > 0 && activity > 0) &&
    !data.log.length && !data.meals.length && !data.entries?.length && !draft.length;
}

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
  readonly googleAvatar?: string;
  record?: RecordSet;
  sync?: JournalSync;
  save(record: RecordSet): Promise<void>;
  signOut(leaveWithoutWaiting?: boolean): Promise<void>;
}
