import type { Checklist, PrivacyLedgerEntry, UserProfile } from "../types";

export interface ExportFile { app: "everpath"; formatVersion: 1; exportedAt: string; profile: UserProfile; ledger: PrivacyLedgerEntry[]; checklist: Checklist }
export const buildExport = (profile: UserProfile, ledger: PrivacyLedgerEntry[], checklist: Checklist, now: Date): ExportFile =>
  ({ app: "everpath", formatVersion: 1, exportedAt: now.toISOString(), profile, ledger, checklist });
