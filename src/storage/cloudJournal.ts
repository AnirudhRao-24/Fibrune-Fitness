import {
  Bytes,
  connectFirestoreEmulator,
  doc,
  getFirestore,
  runTransaction,
  serverTimestamp,
  setLogLevel,
  Timestamp,
  type Firestore,
} from "firebase/firestore/lite";
import type { FirebaseApp } from "firebase/app";
import { gunzipSync, gzipSync } from "fflate";
import { firestoreEmulatorUrl } from "../features/auth/firebaseConfig";
import type { RecordSet } from "./session";
import { maxJournalBytes, readJournalJson, validateJournal } from "./journalInput";

const partSize = 700_000;
const maxParts = 8;
export const minCloudWriteInterval = 10_500;
const instances = new WeakMap<FirebaseApp, Firestore>();
// Failure handling in Firebase Lite can otherwise log the request body.
setLogLevel("silent");
type Header = {
  version: string;
  digest: string;
  byteLength: number;
  rawLength: number;
  partCount: number;
  updatedAt?: Timestamp;
};

function firestore(app: FirebaseApp) {
  let db = instances.get(app);
  if (!db) {
    db = getFirestore(app);
    const url = firestoreEmulatorUrl();
    if (url) connectFirestoreEmulator(db, url.hostname, Number(url.port));
    instances.set(app, db);
  }
  return db;
}

async function digest(bytes: Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
}

function validateHeader(header: Header) {
  if (
    !/^[0-9a-f-]{36}$/.test(header.version) ||
    !/^[0-9a-f]{64}$/.test(header.digest) ||
    !Number.isInteger(header.rawLength) ||
    header.rawLength < 1 ||
    header.rawLength > maxJournalBytes ||
    (header.updatedAt !== undefined && !(header.updatedAt instanceof Timestamp)) ||
    !Number.isInteger(header.byteLength) ||
    header.byteLength < 1 ||
    header.byteLength > maxParts * partSize ||
    header.partCount !== Math.ceil(header.byteLength / partSize)
  ) throw Error("The cloud journal has an invalid backup manifest.");
  return header;
}

export class CloudJournalConflict extends Error {
  constructor() {
    super("A different version was saved to the cloud.");
  }
}

export class CloudJournal {
  private db: Firestore;

  constructor(app: FirebaseApp, private uid: string) {
    this.db = firestore(app);
  }

  private document(id: string) {
    return doc(this.db, "users", this.uid, "fibruneJournal", id);
  }

  async download(knownVersion?: string | null) {
    const result = await runTransaction(this.db, async (transaction) => {
      const metadata = await transaction.get(this.document("current"));
      if (!metadata.exists()) return null;
      const header = validateHeader(metadata.data() as Header);
      if (header.version === knownVersion) return { header };
      const chunks = await Promise.all(
        Array.from({ length: header.partCount }, (_, index) =>
          transaction.get(this.document("part-" + index)),
        ),
      );
      const bytes = new Uint8Array(header.byteLength);
      for (const [index, chunk] of chunks.entries()) {
        const data = chunk.data()?.data;
        const start = index * partSize;
        const part = data instanceof Bytes ? data.toUint8Array() : undefined;
        if (!part || part.length !== Math.min(partSize, bytes.length - start) ||
            (header.updatedAt && chunk.data()?.version !== header.version))
          throw Error("The cloud journal is missing part of its backup.");
        bytes.set(part, start);
      }
      return { header, bytes };
    });
    if (!result) return null;
    const { header, bytes } = result;
    const savedAt = header.updatedAt?.toMillis();
    if (!bytes) return { version: header.version, savedAt };
    if (await digest(bytes) !== header.digest)
      throw Error("The cloud journal did not pass its integrity check.");
    if (bytes.length < 18 ||
        new DataView(bytes.buffer, bytes.byteOffset).getUint32(bytes.length - 4, true) !== header.rawLength)
      throw Error("The cloud journal has an invalid uncompressed size.");
    const decoded = gunzipSync(bytes, { out: new Uint8Array(header.rawLength) });
    const record = validateJournal(readJournalJson(new TextDecoder("utf-8", { fatal: true }).decode(decoded)));
    return { version: header.version, record, savedAt };
  }

  async upload(record: RecordSet, previous: string | null, version: string) {
    const raw = new TextEncoder().encode(JSON.stringify(validateJournal(record)));
    if (raw.length > maxJournalBytes)
      throw Error("This journal exceeds the cloud backup size limit. Export a local backup.");
    const bytes = new Uint8Array(gzipSync(raw, { level: 9, mtime: 0 }));
    const partCount = Math.ceil(bytes.length / partSize);
    if (partCount > maxParts)
      throw Error("This journal exceeds the cloud backup size limit. Export a local backup.");
    const header: Header = {
      version,
      digest: await digest(bytes),
      byteLength: bytes.length,
      rawLength: raw.length,
      partCount,
    };

    await runTransaction(this.db, async (transaction) => {
      const ref = this.document("current");
      const snapshot = await transaction.get(ref);
      const current = snapshot.exists() ? validateHeader(snapshot.data() as Header) : null;
      if (current?.version === version) return;
      if ((current?.version ?? null) !== previous) throw new CloudJournalConflict();

      for (let index = 0; index < partCount; index++) {
        const start = index * partSize;
        transaction.set(this.document("part-" + index), {
          data: Bytes.fromUint8Array(bytes.subarray(start, start + partSize)),
          version,
        });
      }
      for (let index = partCount; index < (current?.partCount ?? 0); index++)
        transaction.delete(this.document("part-" + index));
      transaction.set(ref, { ...header, updatedAt: serverTimestamp() });
    });
  }
}
