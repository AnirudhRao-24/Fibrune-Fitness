import type { RecordSet, SessionAccount } from "./session";
type Method = "email" | "guest";
type Credentials = { method: Method; id: string; secret: string };
type Stored = { salt: string; iv: string; body: string };
const tab = "fibrune.session.1",
  temporary = "fibrune.temporary.1",
  prefix = "fibrune.vault.1.";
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
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: decode(salt), iterations: 600000 },
    key,
    256,
  );
  return encode(new Uint8Array(bits));
}
export class Account implements SessionAccount {
  record?: RecordSet;
  email = "";
  name = "";
  private auth: Credentials;
  private key?: CryptoKey;
  private salt = "";
  private serialized = "";
  private tail = Promise.resolve();
  private closed = false;
  get guest() {
    return this.auth.method === "guest";
  }
  get provider() {
    return this.auth.method;
  }
  get id() {
    return this.auth.id;
  }
  constructor(credentials: Credentials) {
    this.auth = credentials;
  }
  async unlock(stored: Stored | null, name = "", email = "", salt = "") {
    this.email = email;
    this.name = name;
    if (this.guest) {
      const prior = sessionStorage.getItem(temporary);
      if (prior) this.record = JSON.parse(prior);
    } else {
      this.salt = stored?.salt || salt;
      this.key = await crypto.subtle.importKey(
        "raw",
        decode(this.auth.secret),
        "AES-GCM",
        false,
        ["encrypt", "decrypt"],
      );
      if (stored) {
        const plain = await crypto.subtle.decrypt(
          {
            name: "AES-GCM",
            iv: decode(stored.iv),
            additionalData: enc.encode(this.id),
          },
          this.key,
          decode(stored.body),
        );
        const data = JSON.parse(new TextDecoder().decode(plain));
        this.record = data.record;
        this.email = data.email;
        this.name = data.name;
        this.serialized = JSON.stringify(stored);
      } else await this.write();
    }
    sessionStorage.setItem(tab, JSON.stringify(this.auth));
    return this;
  }
  private async write(record = this.record) {
    if (this.guest) {
      sessionStorage.setItem(temporary, JSON.stringify(record));
      return;
    }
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
    sessionStorage.removeItem(tab);
    sessionStorage.removeItem(temporary);
  }
}
export async function resume() {
  try {
    const s = JSON.parse(
      sessionStorage.getItem(tab) || "null",
    ) as Credentials | null;
    if (!s) return null;
    const stored = localStorage.getItem(prefix + s.id);
    if (!stored && s.method !== "guest") return null;
    return await new Account(s).unlock(stored ? JSON.parse(stored) : null);
  } catch {
    sessionStorage.removeItem(tab);
    return null;
  }
}
export async function login(
  email: string,
  password: string,
  name?: string,
  previous?: RecordSet,
) {
  email = email.trim().toLowerCase();
  const id = await hash("email:" + email);
  const stored = JSON.parse(
    localStorage.getItem(prefix + id) || "null",
  ) as Stored | null;
  const salt = stored?.salt || random(16);
  const secret = await derive(password, salt);
  if (name !== undefined && stored)
    throw Error("An account already exists in this browser. Log in instead.");
  if (name === undefined && !stored)
    throw Error("Email or password not recognized in this browser.");
  try {
    const account = new Account({ id, method: "email", secret });
    if (name !== undefined) account.record = previous;
    return await account.unlock(stored, name, email, salt);
  } catch (e) {
    if (e instanceof DOMException && e.name === "OperationError")
      throw Error("Email or password not recognized in this browser.");
    throw e;
  }
}
export async function guest() {
  sessionStorage.removeItem(temporary);
  return new Account({ method: "guest", id: "guest", secret: "" }).unlock(
    null,
    "Guest",
  );
}
