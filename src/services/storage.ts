import type { Checklist, PrivacyLedgerEntry, UserProfile } from "../types";
import type { SosCard } from "../core/sos";
import { KEYS, kvDel, kvGet, kvSet } from "./kv";
import { open, seal } from "./vault";

const LEDGER_MAX = 50;

export const loadProfile = async () => open<UserProfile>(await kvGet(KEYS.profile));
export async function saveProfile(p: UserProfile) {
  await kvSet(KEYS.profile, await seal(p));
  await kvSet(KEYS.country, { country: p.country, region: p.region });   // plaintext on purpose: emergency numbers must work while locked
}
export const loadLedger = async () => (await open<PrivacyLedgerEntry[]>(await kvGet(KEYS.ledger))) ?? [];
export async function appendLedger(e: PrivacyLedgerEntry) {
  const l = await loadLedger();
  await kvSet(KEYS.ledger, await seal([e, ...l].slice(0, LEDGER_MAX)));
}
export const loadChecklist = async () => (await open<Checklist>(await kvGet(KEYS.checklist))) ?? {};
export const saveChecklist = async (c: Checklist) => kvSet(KEYS.checklist, await seal(c));
export const loadFailures = async () => (await kvGet<number>(KEYS.fails)) ?? 0;
export const saveFailures = (n: number) => kvSet(KEYS.fails, n);
export const loadShares = async () => (await open<{ id: string; expiresAt: string }[]>(await kvGet(KEYS.shares))) ?? [];
export const saveShares = async (s: { id: string; expiresAt: string }[]) => kvSet(KEYS.shares, await seal(s));

/** Plaintext on purpose, only when the user switches it on: lets a helper see the SOS card on a locked phone. */
export const loadSosPublic = () => kvGet<SosCard>(KEYS.sosPublic);
export const saveSosPublic = (c: SosCard | null) => (c ? kvSet(KEYS.sosPublic, c) : kvDel(KEYS.sosPublic));
export const loadLockedCountry = () => kvGet<{ country: string; region: "BD" | "EU" | "US" | "UK" }>(KEYS.country);

export async function eraseLocal() {
  for (const k of Object.values(KEYS)) await kvDel(k);
  if (typeof caches !== "undefined") for (const n of await caches.keys()) if (!/precache|workbox/i.test(n)) await caches.delete(n);
}
