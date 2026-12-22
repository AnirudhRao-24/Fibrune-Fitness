import type { Data } from "../app/data";
import type { SetLog } from "../domain/engine";

export type RecordSet = { data: Data; draft: SetLog[] };

export interface SessionAccount {
  readonly id: string;
  readonly provider: "email" | "guest" | "google" | "firebase-email";
  readonly guest: boolean;
  readonly name: string;
  readonly email: string;
  record?: RecordSet;
  save(record: RecordSet): Promise<void>;
  signOut(discardUnsaved?: boolean): Promise<void>;
}
