import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";

/** IndexedDB with an in-memory fallback (private mode, sandboxed frames). */
const mem = new Map<string, unknown>();
export const kvGet = async <T,>(k: string): Promise<T | undefined> => { try { return await idbGet<T>(k); } catch { return mem.get(k) as T | undefined; } };
export const kvSet = async (k: string, v: unknown) => { try { await idbSet(k, v); } catch { mem.set(k, v); } };
export const kvDel = async (k: string) => { try { await idbDel(k); } catch { mem.delete(k); } };
export const KEYS = {
  profile: "everpath.profile", ledger: "everpath.ledger", fails: "everpath.fails", checklist: "everpath.checklist", shares: "everpath.shares",
  vault: "everpath.vault", devkey: "everpath.devkey", lock: "everpath.lock", sosPublic: "everpath.sospublic", country: "everpath.country",
} as const;
