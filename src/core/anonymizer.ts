import type { HazardType, UserProfile } from "../types";
import { HAZARD_TOKENS, TAG_ALLOW_LIST, profileToTags } from "./profile";

const ALLOWED = new Set<string>([...TAG_ALLOW_LIST, ...Object.values(HAZARD_TOKENS)]);

/**
 * The ONLY function that decides what profile information may enter a prompt.
 * Output: allow-listed tokens (stated needs, devices, home, region) + hazard token. Nothing else, ever.
 */
export function toCloudTokens(profile: UserProfile, hazard: HazardType): string[] {
  const tokens = [...profileToTags(profile), HAZARD_TOKENS[hazard]];
  return tokens.filter((t) => ALLOWED.has(t));
}

/** Profile field names that never leave the device (shown in the Privacy Ledger). */
export const LOCAL_ONLY_FIELDS = ["displayName", "contacts", "notes", "devices.label", "devices.supplierPhone", "country", "id"] as const;
