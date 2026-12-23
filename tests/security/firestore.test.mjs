import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { test } from "node:test";
import { initializeApp, deleteApp } from "firebase/app";
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from "firebase/auth";
import {
  Bytes, collection, connectFirestoreEmulator, doc, getDoc, getDocs,
  getFirestore, serverTimestamp, setDoc, writeBatch,
  setLogLevel,
} from "firebase/firestore/lite";

const projectId = "demo-fibrune-journal";
const denied = { code: "permission-denied" };
setLogLevel("silent");
const account = async (authenticate = true) => {
  const name = randomUUID();
  const app = initializeApp({ apiKey: "demo-emulator-key", projectId }, name);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const user = authenticate
    ? (await createUserWithEmailAndPassword(auth, name + "@example.invalid", "emulator-fixture-only")).user
    : undefined;
  return { app, db, uid: user?.uid };
};

function backup(db, uid, lengths, previousParts = 0, writeParts = true) {
  const version = randomUUID();
  const batch = writeBatch(db);
  const hash = createHash("sha256");
  for (const [index, length] of lengths.entries()) {
    const bytes = new Uint8Array(length);
    hash.update(bytes);
    if (writeParts)
      batch.set(doc(db, "users", uid, "fibruneJournal", "part-" + index), {
        version, data: Bytes.fromUint8Array(bytes),
      });
  }
  for (let index = lengths.length; index < previousParts; index++)
    batch.delete(doc(db, "users", uid, "fibruneJournal", "part-" + index));
  batch.set(doc(db, "users", uid, "fibruneJournal", "current"), {
    version, digest: hash.digest("hex"),
    byteLength: lengths.reduce((n, value) => n + value, 0),
    rawLength: 1, partCount: lengths.length, updatedAt: serverTimestamp(),
  });
  return batch.commit();
}

test("production rules in the local emulator enforce ownership, complete backups and pace", async () => {
  const [owner, stranger, guest] = await Promise.all([account(), account(), account(false)]);
  try {
    const manifest = (db, uid = owner.uid) => doc(db, "users", uid, "fibruneJournal", "current");
    const part = (db) => doc(db, "users", owner.uid, "fibruneJournal", "part-0");
    await assert.rejects(backup(owner.db, owner.uid, [1], 0, false), denied);
    await assert.rejects(setDoc(part(owner.db), {
      version: randomUUID(), data: Bytes.fromUint8Array(Uint8Array.of(1)),
    }), denied);
    await backup(owner.db, owner.uid, [700_000, 1]);
    assert.equal((await getDoc(manifest(owner.db))).data().partCount, 2);
    await assert.rejects(getDoc(manifest(stranger.db)), denied);
    await assert.rejects(getDoc(manifest(guest.db)), denied);
    await assert.rejects(backup(stranger.db, owner.uid, [1]), denied);
    await assert.rejects(getDocs(collection(owner.db, "users", owner.uid, "fibruneJournal")), denied);
    await assert.rejects(backup(owner.db, owner.uid, [1], 2), denied);
    await setTimeout(10_200);
    await backup(owner.db, owner.uid, [1], 2);
    const removed = doc(owner.db, "users", owner.uid, "fibruneJournal", "part-1");
    assert.equal((await getDoc(removed)).exists(), false);
  } finally {
    await Promise.all([owner, stranger, guest].map(({ app }) => deleteApp(app)));
  }
});
