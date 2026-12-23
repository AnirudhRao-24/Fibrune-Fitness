import { openDB, type DBSchema, type IDBPTransaction } from "idb";
import { tabSessionKey, type RecordSet, type SessionAccount } from "./session";
import { readJournalJson, validateJournal } from "./journalInput";

type SavedJournal = { revision: number; record: RecordSet };
type GuestAccess = { active: boolean; generation: number };
interface GuestDatabase extends DBSchema {
  journals: { key: "guest"; value: SavedJournal };
  access: { key: "guest"; value: GuestAccess };
}

const stores = ["journals", "access"] as const;
const legacyJournalKey = "fibrune.temporary.1";

async function inGuestDatabase<T>(
  change: (
    transaction: IDBPTransaction<GuestDatabase, typeof stores, "readwrite">,
  ) => Promise<T>,
) {
  const db = await openDB<GuestDatabase>("fibrune-guest-journal", 1, {
    upgrade(database) {
      database.createObjectStore("journals");
      database.createObjectStore("access");
    },
  });
  try {
    const transaction = db.transaction(stores, "readwrite", {
      durability: "strict",
    });
    const [result] = await Promise.all([change(transaction), transaction.done]);
    return result;
  } finally {
    db.close();
  }
}

function legacyGuest(activate: boolean) {
  let session: string | null;
  let journal: string | null;
  try {
    session = sessionStorage.getItem(tabSessionKey);
    journal = sessionStorage.getItem(legacyJournalKey);
  } catch {
    return;
  }
  let active = false;
  try { active = !!session && JSON.parse(session)?.method === "guest"; } catch {}
  if (!active && !(activate && journal)) return;
  return { active, raw: journal };
}

class GuestJournal implements SessionAccount {
  readonly id = "guest";
  readonly guest = true;
  readonly provider = "guest";
  readonly name = "Guest";
  readonly email = "";
  record?: RecordSet;
  private revision: number;
  private tail = Promise.resolve();
  private closed = false;

  constructor(
    private generation: number,
    saved?: SavedJournal,
  ) {
    this.record = saved?.record;
    this.revision = saved?.revision ?? 0;
  }

  save(record: RecordSet) {
    if (this.closed) return Promise.reject(Error("Session closed."));
    this.tail = this.tail.catch(() => {}).then(async () => {
      const revision = this.revision + 1;
      await inGuestDatabase(async (transaction) => {
        const journals = transaction.objectStore("journals");
        const [saved, access] = await Promise.all([
          journals.get("guest"),
          transaction.objectStore("access").get("guest"),
        ]);
        if (!access?.active || access.generation !== this.generation)
          throw Error("Resume Guest mode to save this journal.");
        if ((saved?.revision ?? 0) !== this.revision)
          throw Error(
            "This guest journal changed in another tab. Reopen Fibrune to load the latest version.",
          );
        await journals.put({ revision, record }, "guest");
      });
      this.revision = revision;
      this.record = record;
    });
    return this.tail;
  }

  async signOut(discardUnsaved = false) {
    this.closed = true;
    try {
      if (discardUnsaved) await this.tail.catch(() => {});
      else await this.tail;
      await inGuestDatabase(async (transaction) => {
        const store = transaction.objectStore("access");
        const access = await store.get("guest");
        if (access?.active && access.generation === this.generation)
          await store.put({ ...access, active: false }, "guest");
      });
    } catch (error) {
      this.closed = false;
      throw error;
    }
  }
}

async function openGuest(activate: boolean) {
  const legacy = legacyGuest(activate);
  const result = await inGuestDatabase(async (transaction) => {
    const access = transaction.objectStore("access");
    const session = await access.get("guest");
    if (!session?.active && !activate && !legacy?.active) return null;

    const journals = transaction.objectStore("journals");
    const saved = await journals.get("guest");
    const imported = !saved && legacy?.raw
      ? validateJournal(readJournalJson(legacy.raw))
      : undefined;
    const journal = imported ? { revision: 1, record: imported } : saved;
    if (imported && journal) await journals.put(journal, "guest");
    const generation = session?.active
      ? session.generation
      : (session?.generation ?? 0) + 1;
    if (!session?.active) await access.put({ active: true, generation }, "guest");
    return { account: new GuestJournal(generation, journal), imported };
  });

  // Remove the old session only after the durable transaction has committed.
  if (result && legacy) {
    if (legacy.active) sessionStorage.removeItem(tabSessionKey);
    if (result.imported || !legacy.raw)
      sessionStorage.removeItem(legacyJournalKey);
  }
  return result?.account ?? null;
}

export function resumeGuest() {
  return openGuest(false);
}

export async function startGuest(): Promise<SessionAccount> {
  void navigator.storage?.persist?.().catch(() => {});
  try {
    const account = await openGuest(true);
    if (account) return account;
  } catch (cause) {
    throw new Error(
      "Could not open the guest journal. Check that Fibrune can save data on this device.",
      { cause },
    );
  }
  throw Error("Could not open the guest journal.");
}
