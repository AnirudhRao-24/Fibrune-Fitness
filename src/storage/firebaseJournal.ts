import { openDB, type DBSchema } from "idb";
import type { Auth, User } from "firebase/auth";
import { CloudJournal, CloudJournalConflict, minCloudWriteInterval } from "./cloudJournal";
import type { JournalSync, RecordSet, SessionAccount, SyncStatus } from "./session";

type SavedJournal = {
  revision: number;
  record: RecordSet;
  cloudVersion?: string | null;
  pending?: string;
  uploadedAt?: number;
};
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

function deadline<T>(request: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(Error("Journal sync timed out.")), milliseconds);
    void request.then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}

export class FirebaseJournal implements SessionAccount {
  readonly guest = false;
  readonly id: string;
  readonly provider: "google" | "firebase-email";
  readonly email: string;
  readonly name: string;
  record?: RecordSet;
  private cloud: CloudJournal;
  private revision = 0;
  private tail = Promise.resolve();
  private closed = false;
  private state: SyncStatus = "checking";
  private timer?: number;
  private inFlight?: Promise<void>;
  private nextUploadAt = 0;
  private listeners = new Set<(status: SyncStatus) => void>();

  readonly sync: JournalSync = {
    status: () => this.state,
    subscribe: (listener) => {
      this.listeners.add(listener);
      return () => { this.listeners.delete(listener); };
    },
    retry: () => { void this.flush(); },
    restoreCloudCopy: () => this.restoreCloudCopy(),
  };

  constructor(private auth: Auth, user: User) {
    this.id = user.uid;
    this.provider = user.providerData.some((record) => record.providerId === "google.com")
      ? "google"
      : "firebase-email";
    this.email = user.email || "";
    this.name = user.displayName?.trim().slice(0, 60) || this.email.split("@")[0] || "Athlete";
    this.cloud = new CloudJournal(this.auth.app, this.id);
  }

  private get key() {
    return this.auth.app.options.projectId + "/" + this.id;
  }

  private report(state: SyncStatus) {
    this.state = state;
    for (const listener of this.listeners) listener(state);
  }

  private checkSession() {
    if (this.auth.currentUser?.uid !== this.id)
      throw Error("Sign in again to save this journal.");
  }

  private async read() {
    const db = await database();
    try {
      return await db.get("journals", this.key);
    } finally {
      db.close();
    }
  }

  private async update(
    change: (saved: SavedJournal | undefined) => SavedJournal | undefined,
    keepCopy = false,
  ) {
    this.checkSession();
    const db = await database();
    try {
      const transaction = db.transaction("journals", "readwrite", { durability: "strict" });
      const [next] = await Promise.all([
        (async () => {
          const saved = await transaction.store.get(this.key);
          this.checkSession();
          const next = change(saved);
          if (!next) return;
          if (keepCopy && saved)
            await transaction.store.put(saved, this.key + "/preserved/" + crypto.randomUUID());
          await transaction.store.put(next, this.key);
          return next;
        })(),
        transaction.done,
      ]);
      return next;
    } finally {
      db.close();
    }
  }

  async load() {
    let saved = await this.read();
    this.checkSession();

    if (saved && !saved.pending && saved.cloudVersion === undefined) {
      // Existing Firebase accounts previously stored their journals on device only.
      saved = (await this.update((current) =>
        current && current.cloudVersion === undefined && !current.pending
          ? { ...current, pending: crypto.randomUUID() }
          : current,
      )) ?? saved;
    }

    if (!saved?.pending) {
      try {
        const cloud = await deadline(this.cloud.download(saved?.cloudVersion), 10_000);
        const record = cloud?.record;
        if (record) {
          const revision = saved?.revision ?? 0;
          saved = await this.update((current) =>
            current?.pending || (current?.revision ?? 0) !== revision
              ? current
              : { revision: revision + 1, record, cloudVersion: cloud.version, uploadedAt: cloud.savedAt },
          );
        } else if (!cloud && saved?.cloudVersion) {
          this.report("conflict");
        }
      } catch (cause) {
        if (!saved) {
          throw new Error(
            "Could not open your journal. Check your internet connection and sign in again.",
            { cause },
          );
        }
        this.report(navigator.onLine ? "error" : "offline");
      }
    }

    this.checkSession();
    this.record = saved?.record;
    this.revision = saved?.revision ?? 0;
    this.nextUploadAt = Math.min(Date.now(), saved?.uploadedAt ?? 0) + minCloudWriteInterval;
    if (saved?.pending) this.schedule();
    else if (this.state === "checking") this.report("synced");
    window.addEventListener("online", this.onOnline);
    document.addEventListener("visibilitychange", this.onVisibility);
    return this;
  }

  private onOnline = () => { void this.flush(); };
  private onVisibility = () => {
    if (document.hidden && this.state === "saving") void this.flush();
  };

  private schedule(delay = 900) {
    if (this.closed || this.state === "conflict") return;
    window.clearTimeout(this.timer);
    if (!navigator.onLine) {
      this.report("offline");
      return;
    }
    this.report("saving");
    this.timer = window.setTimeout(() => { void this.flush(); }, Math.max(delay, this.nextUploadAt - Date.now()));
  }

  save(record: RecordSet) {
    if (this.closed) return Promise.reject(Error("Session closed."));
    this.tail = this.tail.catch(() => {}).then(async () => {
      const next = await this.update((saved) => {
        if ((saved?.revision ?? 0) !== this.revision)
          throw Error("This journal changed in another tab. Reopen Fibrune to load the latest version.");
        return {
          revision: this.revision + 1,
          record,
          cloudVersion: saved?.cloudVersion ?? null,
          uploadedAt: saved?.uploadedAt,
          pending: crypto.randomUUID(),
        };
      });
      this.revision = next!.revision;
      this.record = record;
      this.schedule();
    });
    return this.tail;
  }

  private flush() {
    window.clearTimeout(this.timer);
    if (this.state === "conflict") return Promise.resolve();
    if (!navigator.onLine) {
      this.report("offline");
      return Promise.resolve();
    }
    if (this.inFlight) return this.inFlight;
    if (Date.now() < this.nextUploadAt) {
      this.schedule();
      return Promise.resolve();
    }
    this.inFlight = this.uploadPending().finally(() => { this.inFlight = undefined; });
    return this.inFlight;
  }

  private async uploadPending() {
    try {
      this.checkSession();
      const saved = await this.read();
      const version = saved?.pending;
      if (!saved || !version) {
        if (this.state === "error" || this.state === "offline") {
          const remote = await this.cloud.download(saved?.cloudVersion);
          if ((remote?.version ?? null) !== (saved?.cloudVersion ?? null)) {
            this.report("conflict");
            return;
          }
        }
        this.report("synced");
        return;
      }
      this.report("saving");
      await this.cloud.upload(saved.record, saved.cloudVersion ?? null, version);
      const uploadedAt = Date.now();
      this.nextUploadAt = uploadedAt + minCloudWriteInterval;
      const next = await this.update((current) => {
        if (!current || current.cloudVersion !== saved.cloudVersion) return current;
        return {
          ...current,
          cloudVersion: version,
          uploadedAt,
          pending: current.pending === version ? undefined : current.pending,
        };
      });
      if (next?.pending) this.schedule();
      else this.report("synced");
    } catch (cause) {
      this.report(
        cause instanceof CloudJournalConflict ? "conflict" : navigator.onLine ? "error" : "offline",
      );
    }
  }

  private async restoreCloudCopy() {
    const remote = await deadline(this.cloud.download(), 10_000);
    if (!remote?.record) throw Error("There is no synced journal to restore.");
    const record = remote.record;
    await this.update((saved) => ({
      revision: (saved?.revision ?? 0) + 1,
      record,
      cloudVersion: remote.version,
    }), true);
    window.location.reload();
  }

  async signOut(discardUnsaved = false) {
    this.closed = true;
    try {
      if (discardUnsaved) await this.tail.catch(() => {});
      else await this.tail;
      await deadline(this.flush(), 4_000).catch(() => {});
      if (!discardUnsaved && (await this.read())?.pending)
        throw Error("Your journal is still syncing. Export a backup before leaving.");
      await this.auth.signOut();
      const db = await database();
      try {
        const transaction = db.transaction("journals", "readwrite");
        const keys = await transaction.store.getAllKeys(
          IDBKeyRange.bound(this.key + "/preserved/", this.key + "/preserved/\uffff"),
        );
        await Promise.all([
          ...[this.key, ...keys].map((key) => transaction.store.delete(key)),
          transaction.done,
        ]);
      } finally {
        db.close();
      }
      window.clearTimeout(this.timer);
      window.removeEventListener("online", this.onOnline);
      document.removeEventListener("visibilitychange", this.onVisibility);
    } catch (error) {
      this.closed = false;
      throw error;
    }
  }
}
