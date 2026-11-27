import type { Lang, UserProfile } from "../types";
import { profileToTags } from "./profile";

export const SHARE_FIELDS = ["name", "needs", "devices", "contacts", "language", "home"] as const;
export type ShareField = (typeof SHARE_FIELDS)[number];
export const SHARE_MAX_HOURS = 168;            // 7 days, enforced again by firestore.rules

export interface SharePayload {
  name?: string; needs?: string[]; devices?: { type: string; runtimeHours?: number }[];
  contacts?: { name: string; phone: string; relation?: string }[]; language?: Lang;
  home?: { floor: number; liftAvailable: boolean; livesAlone: boolean };
}

/** Only fields the user ticked are included. Free-text notes and device labels are never shareable. */
export function buildSharePayload(p: UserProfile, fields: ShareField[]): SharePayload {
  const out: SharePayload = {};
  const on = new Set(fields);
  if (on.has("name") && p.displayName) out.name = p.displayName;
  if (on.has("needs")) out.needs = profileToTags(p).filter((t) => /^(Mobility|Vision|Hearing|Speech|Cognitive)_/.test(t));
  if (on.has("devices")) out.devices = p.devices.map((d) => ({ type: d.type, ...(d.batteryRuntimeHours ? { runtimeHours: d.batteryRuntimeHours } : {}) }));
  if (on.has("contacts")) out.contacts = p.contacts.map((c) => ({ name: c.name, phone: c.phone, ...(c.relation ? { relation: c.relation } : {}) }));
  if (on.has("language")) out.language = p.language;
  if (on.has("home")) out.home = { floor: p.home.floor, liftAvailable: p.home.liftAvailable, livesAlone: p.home.livesAlone };
  return out;
}

export function newShareId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(15));
  return Array.from(bytes, (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
}
export const shareExpiry = (now: Date, hours: number) => new Date(now.getTime() + Math.min(hours, SHARE_MAX_HOURS) * 3_600_000);
