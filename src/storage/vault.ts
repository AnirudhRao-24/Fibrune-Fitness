import type { RecordSet, SessionAccount } from "./session";
import { tabSessionKey } from "./session";
import { checkedEmail, checkPassword } from "./credentials";
import { readJournalJson, validateJournal } from "./journalInput";

type Stored = { salt: string; iv: string; body: string };
const prefix = "fibrune.vault.1.";
const enc = new TextEncoder();
function encode(bytes: Uint8Array) {
  let raw = "";
  for (let i = 0; i < bytes.length; i += 16384)
    raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(raw);
}
function decode(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
function random(n: number) {
  return encode(crypto.getRandomValues(new Uint8Array(n)));
}
async function hash(s: string) {
  return encode(
    new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s))),
  );
}
async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: decode(salt), iterations: 600000 },
    key,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export class Account implements SessionAccount {
  readonly provider = "email";
  readonly guest = false;
  record?: RecordSet;
  email = "";
  name = "";
  private salt = "";
  private serialized = "";
  private tail = Promise.resolve();
  private closed = false;
  constructor(readonly id: string, private key?: CryptoKey) {}
  async unlock(stored: Stored | null, name = "", email = "", salt = "") {
    this.email = email;
    this.name = name;
    this.salt = stored?.salt || salt;
    if (stored) {
      const plain = await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: decode(stored.iv),
          additionalData: enc.encode(this.id),
        },
        this.key!,
        decode(stored.body),
      );
      const data = readJournalJson(new TextDecoder().decode(plain)) as {
        email: string; name: string; record?: unknown;
      };
      this.record = data.record ? validateJournal(data.record) : undefined;
      this.email = data.email;
      this.name = data.name;
      this.serialized = JSON.stringify(stored);
    } else await this.write();
    return this;
  }
  private async write(record = this.record) {
    const iv = random(12);
    const plain = enc.encode(
      JSON.stringify({
        email: this.email,
        name: this.name,
        record,
      }),
    );
    const body = encode(
      new Uint8Array(
        await crypto.subtle.encrypt(
          {
            name: "AES-GCM",
            iv: decode(iv),
            additionalData: enc.encode(this.id),
          },
          this.key!,
          plain,
        ),
      ),
    );
    const stored = JSON.stringify({ salt: this.salt, iv, body });
    if ((localStorage.getItem(prefix + this.id) || "") !== this.serialized)
      throw Error(
        "This account changed in another tab. Reload to use the latest saved version.",
      );
    localStorage.setItem(prefix + this.id, stored);
    this.serialized = stored;
  }
  save(record: RecordSet) {
    if (this.closed) return Promise.reject(Error("Session closed."));
    this.tail = this.tail.catch(() => {}).then(async () => {
      await this.write(record);
      this.record = record;
    });
    return this.tail;
  }
  async signOut(discardUnsaved = false) {
    this.closed = true;
    try {
      if (discardUnsaved) await this.tail.catch(() => {});
      else await this.tail;
    } catch (e) {
      this.closed = false;
      throw e;
    }
    this.key = undefined;
    this.record = undefined;
  }
}
export function clearOldLocalSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(tabSessionKey) || "null");
    if (session?.method === "email") sessionStorage.removeItem(tabSessionKey);
  } catch {
    try {
      sessionStorage.removeItem(tabSessionKey);
    } catch {}
  }
}
export async function login(
  email: string,
  password: string,
  name?: string,
  previous?: RecordSet,
) {
  email = checkedEmail(email);
  checkPassword(password, name !== undefined);
  const id = await hash("email:" + email);
  const stored = JSON.parse(
    localStorage.getItem(prefix + id) || "null",
  ) as Stored | null;
  const salt = stored?.salt || random(16);
  if (name !== undefined && stored)
    throw Error("An account already exists for this email. Log in instead.");
  if (name === undefined && !stored)
    throw Error("Check your email address and password, then try again.");
  try {
    const account = new Account(id, await derive(password, salt));
    if (name !== undefined) account.record = previous;
    return await account.unlock(stored, name, email, salt);
  } catch (e) {
    if (e instanceof DOMException && e.name === "OperationError")
      throw Error("Check your email address and password, then try again.");
    throw e;
  }
}
