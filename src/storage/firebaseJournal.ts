import { openDB, type DBSchema } from "idb";
import type { Auth, User } from "firebase/auth";
import type { RecordSet, SessionAccount } from "./session";

type SavedJournal = { revision: number; record: RecordSet };
interface JournalDatabase extends DBSchema {
  journals: { key: string; value: SavedJournal };
}

function database() {
  return openDB<JournalDatabase>("fibrune-firebase-journal", 1, {
    upgrade(db) {
      db.createObjectStore("journals");
    },
  });
}

export class FirebaseJournal implements SessionAccount {
  readonly guest = false;
  readonly id: string;
  readonly provider: "google" | "firebase-email";
  readonly email: string;
  readonly name: string;
  record?: RecordSet;
  private revision = 0;
  private tail = Promise.resolve();
  private closed = false;

  constructor(
    private auth: Auth,
    user: User,
  ) {
    this.id = user.uid;
    this.provider = user.providerData.some(
      (record) => record.providerId === "google.com",
    )
      ? "google"
      : "firebase-email";
    this.email = user.email || "";
    this.name =
      user.displayName?.trim().slice(0, 60) ||
      this.email.split("@")[0] ||
      "Athlete";
  }

  private get key() {
    return this.auth.app.options.projectId + "/" + this.id;
  }

  async load() {
    const db = await database();
    try {
      const saved = await db.get("journals", this.key);
      this.checkSession();
      this.record = saved?.record;
      this.revision = saved?.revision ?? 0;
      return this;
    } finally {
      db.close();
    }
  }

  private checkSession() {
    if (this.auth.currentUser?.uid !== this.id)
      throw Error("Sign in again to save this journal.");
  }

  save(record: RecordSet) {
    if (this.closed) return Promise.reject(Error("Session closed."));
    this.tail = this.tail
      .catch(() => {})
      .then(async () => {
        this.checkSession();
        const db = await database();
        try {
          const transaction = db.transaction("journals", "readwrite");
          const saved = await transaction.store.get(this.key);
          if (
            this.auth.currentUser?.uid !== this.id ||
            (saved?.revision ?? 0) !== this.revision
          ) {
            await transaction.done;
            this.checkSession();
            throw Error(
              "This journal changed in another tab. Reload to use the latest saved version.",
            );
          }
          const revision = this.revision + 1;
          await Promise.all([
            transaction.store.put({ revision, record }, this.key),
            transaction.done,
          ]);
          this.revision = revision;
          this.record = record;
        } finally {
          db.close();
        }
      });
    return this.tail;
  }

  async signOut(discardUnsaved = false) {
    this.closed = true;
    try {
      if (discardUnsaved) await this.tail.catch(() => {});
      else await this.tail;
      await this.auth.signOut();
    } catch (error) {
      this.closed = false;
      throw error;
    }
  }
}
