import { signal } from "@preact/signals";
import { afterFailure, afterSuccess, canAttempt, initialLock, remainingMs, validPin, type LockState } from "../core/lock";
import { decryptJson, encryptJson, generateDataKey, isSealed, unwrapWithPin, wrapWithPin, type Sealed, type WrappedKey } from "../core/vault";
import { KEYS, kvDel, kvGet, kvSet } from "./kv";

const subtle = () => crypto.subtle;
let dataKey: CryptoKey | null = null;

export const vaultStatus = signal<"loading" | "unlocked" | "locked">("loading");
export const pinEnabled = signal(false);
export const lockInfo = signal<LockState>(initialLock());

/** Opens the vault. Without a PIN the data key lives in IndexedDB (protects against casual inspection of the stored files).
 *  With a PIN the key is only stored wrapped, so the app starts locked. */
export async function initVault(): Promise<void> {
  lockInfo.value = (await kvGet<LockState>(KEYS.lock)) ?? initialLock();
  const wrapped = await kvGet<WrappedKey>(KEYS.vault);
  pinEnabled.value = !!wrapped;
  if (wrapped) { vaultStatus.value = "locked"; return; }
  let k = await kvGet<CryptoKey>(KEYS.devkey);
  if (!k) { k = await generateDataKey(subtle()); await kvSet(KEYS.devkey, k); }
  dataKey = k; vaultStatus.value = "unlocked";
}

export type UnlockResult = { ok: true } | { ok: false; reason: "wrong-pin" | "delayed"; waitMs?: number };
export async function unlock(pin: string, now = Date.now()): Promise<UnlockResult> {
  if (!canAttempt(lockInfo.value, now)) return { ok: false, reason: "delayed", waitMs: remainingMs(lockInfo.value, now) };
  const wrapped = await kvGet<WrappedKey>(KEYS.vault);
  if (!wrapped) { await initVault(); return { ok: true }; }
  try {
    dataKey = await unwrapWithPin(subtle(), wrapped, pin);
    lockInfo.value = afterSuccess(); await kvSet(KEYS.lock, lockInfo.value); vaultStatus.value = "unlocked";
    return { ok: true };
  } catch {
    lockInfo.value = afterFailure(lockInfo.value, now); await kvSet(KEYS.lock, lockInfo.value);
    return { ok: false, reason: lockInfo.value.lockedUntil > now ? "delayed" : "wrong-pin", waitMs: remainingMs(lockInfo.value, now) };
  }
}
export function lockNow() { if (pinEnabled.value) { dataKey = null; vaultStatus.value = "locked"; } }

export async function enablePin(pin: string): Promise<void> {
  if (!validPin(pin) || !dataKey) throw new Error("bad-pin");
  await kvSet(KEYS.vault, await wrapWithPin(subtle(), dataKey, pin));
  await kvDel(KEYS.devkey); pinEnabled.value = true;
}
export async function disablePin(pin: string): Promise<boolean> {
  const wrapped = await kvGet<WrappedKey>(KEYS.vault);
  if (!wrapped || !dataKey) return false;
  try { await unwrapWithPin(subtle(), wrapped, pin); } catch { return false; }
  await kvSet(KEYS.devkey, dataKey); await kvDel(KEYS.vault); pinEnabled.value = false;
  return true;
}

export async function seal(value: unknown): Promise<Sealed> {
  if (!dataKey) throw new Error("vault-locked");
  return encryptJson(subtle(), dataKey, value);
}
/** Reads a stored value: sealed -> decrypted; legacy plaintext -> returned as is (re-sealed on next save). */
export async function open<T>(stored: unknown): Promise<T | undefined> {
  if (stored === undefined || stored === null) return undefined;
  if (!isSealed(stored)) return stored as T;
  if (!dataKey) throw new Error("vault-locked");
  return decryptJson<T>(subtle(), dataKey, stored);
}
