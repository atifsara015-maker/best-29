/**
 * Shared Member Passcode helpers (WebCrypto only, so they run on the edge server).
 * The passcode is stored as a salted PBKDF2 hash. Unlock tokens are HMAC-signed with the
 * stored hash itself, so changing the passcode automatically invalidates every old token.
 */

export const PASSCODE_MIN = 6;
export const PASSCODE_MAX = 64;
export const UNLOCK_COOKIE = "best29_member_view";
export const UNLOCK_DAYS = 7;
const ITERATIONS = 100_000;
const enc = new TextEncoder();

function toB64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes));
}
function fromB64(s: string) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
function toHex(buf: ArrayBuffer) {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Length-independent constant-time string comparison. */
export function safeEqual(a: string, b: string) {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function derive(passcode: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(passcode), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    256,
  );
  return toB64(new Uint8Array(bits));
}

export async function hashPasscode(passcode: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERATIONS}$${toB64(salt)}$${await derive(passcode, salt, ITERATIONS)}`;
}

export async function verifyPasscode(passcode: string, stored: string): Promise<boolean> {
  const [scheme, iter, salt, hash] = stored.split("$");
  if (scheme !== "pbkdf2" || !iter || !salt || !hash) return false;
  const candidate = await derive(passcode, fromB64(salt), Number(iter));
  return safeEqual(candidate, hash);
}

async function sign(secret: string, message: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
}

/** Creates an unlock token valid until `expiresAt` (ms), bound to the current passcode hash. */
export async function createUnlockToken(storedHash: string, expiresAt: number) {
  return `${expiresAt}.${await sign(storedHash, `best29-member-view|${expiresAt}`)}`;
}

export async function verifyUnlockToken(token: string | undefined, storedHash: string | null, now = Date.now()) {
  if (!token || !storedHash) return false;
  const [exp, sig] = token.split(".");
  const expiresAt = Number(exp);
  if (!sig || !Number.isFinite(expiresAt) || expiresAt <= now) return false;
  return safeEqual(sig, await sign(storedHash, `best29-member-view|${expiresAt}`));
}
