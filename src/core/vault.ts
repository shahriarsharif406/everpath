/** WebCrypto helpers. Data key: AES-GCM 256. With a PIN, the data key is wrapped by a PBKDF2-derived key.
 *  A wrong PIN fails the AES-GCM authentication tag, so no separate verifier is stored. */
export const PBKDF2_ITERATIONS = 600_000;

export interface Sealed { iv: string; ct: string }
export interface WrappedKey { v: 1; salt: string; iter: number; iv: string; wrapped: string }

export const b64 = (u: Uint8Array): string => { let s = ""; u.forEach((b) => (s += String.fromCharCode(b))); return btoa(s); };
export const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const enc = new TextEncoder(), dec = new TextDecoder();

export const generateDataKey = (subtle: SubtleCrypto) => subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);

export async function encryptJson(subtle: SubtleCrypto, key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(value))));
  return { iv: b64(iv), ct: b64(ct) };
}
export async function decryptJson<T>(subtle: SubtleCrypto, key: CryptoKey, sealed: Sealed): Promise<T> {
  const pt = await subtle.decrypt({ name: "AES-GCM", iv: unb64(sealed.iv) }, key, unb64(sealed.ct));
  return JSON.parse(dec.decode(pt)) as T;
}
export const isSealed = (x: unknown): x is Sealed => !!x && typeof x === "object" && typeof (x as Sealed).iv === "string" && typeof (x as Sealed).ct === "string";

async function pinKey(subtle: SubtleCrypto, pin: string, salt: Uint8Array<ArrayBuffer>, iter: number) {
  const base = await subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
  return subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export async function wrapWithPin(subtle: SubtleCrypto, dataKey: CryptoKey, pin: string, iter = PBKDF2_ITERATIONS): Promise<WrappedKey> {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await pinKey(subtle, pin, salt, iter);
  const raw = await subtle.exportKey("raw", dataKey);
  const wrapped = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, k, raw));
  return { v: 1, salt: b64(salt), iter, iv: b64(iv), wrapped: b64(wrapped) };
}
/** Throws on a wrong PIN. */
export async function unwrapWithPin(subtle: SubtleCrypto, w: WrappedKey, pin: string): Promise<CryptoKey> {
  const k = await pinKey(subtle, pin, unb64(w.salt), w.iter);
  const raw = await subtle.decrypt({ name: "AES-GCM", iv: unb64(w.iv) }, k, unb64(w.wrapped));
  return subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}
