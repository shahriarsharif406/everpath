// Source of truth: docs/plan/SCHEMAS.md

export type Lang = "en" | "bn" | "de" | "nl";
export type Region = "BD" | "EU" | "US" | "UK";
export type HazardType = "flood" | "cyclone" | "winter-power" | "heatwave";
export type Phase = "T-48h" | "T-24h" | "T-6h" | "now" | "after";
export type NeedCategory = "mobility" | "vision" | "hearing" | "speech" | "cognitive";
export type LifeDevice = "ventilator" | "oxygen" | "dialysis-home" | "powered-wheelchair" | "other-powered-medical";
export type Route = "RULES_ONLY" | "ONLY_ON_DEVICE" | "PREFER_ON_DEVICE" | "PREFER_IN_CLOUD" | "ONLY_IN_CLOUD";
export type InferenceSourceValue = "ON_DEVICE" | "IN_CLOUD";          // from Firebase response
export type NanoStatus = "available" | "downloading" | "downloadable" | "unavailable" | "unsupported";
export type ReviewStatus = "draft" | "pending-verification" | "approved" | "retired";

export interface UserProfile {
  schemaVersion: 1;
  id: string;                       // random UUID, local only
  displayName?: string;             // LOCAL ONLY (never to cloud)
  region: Region;
  country: string;                  // ISO 3166-1 alpha-2, e.g. "BD", "DE"
  language: Lang;
  needs: {
    mobility?: "wheelchair-manual" | "wheelchair-powered" | "walker" | "limited-stairs";
    vision?: "low" | "blind";
    hearing?: "hard-of-hearing" | "deaf";
    speech?: "limited" | "none";
    cognitive?: "needs-simple-language" | "needs-support-person";
  };
  devices: MedicalDevice[];
  home: { floor: number; liftAvailable: boolean; livesAlone: boolean; pets: boolean };
  /** Tags the user CONFIRMED after a photo or checklist review (closed list, see core/homecheck.ts). The photo itself is never stored. */
  homeCheck?: { tags: string[]; checkedAt: string; method: "photo-on-device" | "photo-cloud" | "checklist" };
  contacts: { name: string; phone: string; relation?: string }[];   // LOCAL ONLY
  notes?: string;                   // LOCAL ONLY free text; never in any prompt
  consent: { cloudAi: boolean; analytics: boolean; decidedAt: string };
  prefs: { highContrast: boolean; textScale: 1 | 1.25 | 1.5 | 2; simpleLanguage: boolean;
           reducedMotion: boolean; batterySaver: boolean; tts: boolean; sosWhileLocked?: boolean };
  updatedAt: string;
}

export interface MedicalDevice {
  id: string;
  type: LifeDevice | "hearing-aid" | "cpap" | "other";
  label?: string;                   // LOCAL ONLY
  batteryRuntimeHours?: number;     // entered by user, never computed
  runtimeSource?: "user-entered" | "manufacturer-label";
  backupPower: ("spare-battery" | "car-charger" | "generator" | "power-bank" | "none")[];
  supplierPhone?: string;           // LOCAL ONLY
  charging?: ("wall" | "car" | "solar" | "hand-crank")[];   // how it can be charged; entered by user
}

export interface SourceRef {
  id: string;                       // e.g. "src-bd-cpp-flood"
  authority: string;                // organisation name, e.g. "Federal Emergency Management Agency (FEMA)"
  title: string;                    // page/document title as published
  url: string;                      // MUST be checked by a human; prefix "TODO-verify:" until checked
  country: string;                  // ISO code or "INT"
  retrievedOn?: string;             // date a human opened the page
  verifiedOn?: string;              // date a human confirmed the step matches it
  verifiedBy?: string;              // initials
  licenceNote?: string;             // e.g. "Paraphrased; not quoted"
}

export interface StepVariant {
  id: string;                       // unique within step, e.g. "default", "simple", "deaf"
  textKey: string;                  // i18n key; text lives in i18n/packs/{packId}.{lang}.json
  appliesIf?: string[];             // ALL tags must be present (AND); empty = always eligible
}

export interface PackStep {
  id: string;                       // unique within pack
  phase: Phase;
  priority: "critical" | "high" | "normal";
  mandatory: boolean;               // validator V4: AI cannot drop
  fixedOrder: boolean;              // validator V5: AI cannot move
  appliesIf?: string[];             // step shown only if ANY tag matches; empty = everyone
  variants: StepVariant[];          // variants[0] MUST be id "default"; rules default = last fully-matching variant
  explanationKeys?: string[];       // pre-written "why" texts AI may select
  sourceIds: string[];              // ≥1, refer to HazardPack.sources
  version: string;                  // semver of this step's content
  expiresOn: string;                // after this date → "Expired" label + router R1
  reviewStatus: ReviewStatus;
}

export interface HazardPack {
  schemaVersion: 1;
  id: string;                       // "flood"
  hazard: HazardType;
  version: string;                  // pack semver
  regions: Region[];
  languages: Lang[];                // langs with COMPLETE i18n files
  title: { textKey: string };
  disclaimerKey: string;            // shown at top of every plan
  sources: SourceRef[];
  steps: PackStep[];
  publishedOn: string;
  reviewDueOn: string;
  sha256?: string;                  // filled by scripts/pack-hash.ts in manifest, not in file
}

// What the model MUST return (single-turn, JSON only)
export interface AiRefinement {
  selections: { stepId: string; variantId: string; reasonCode: ReasonCode }[];
  explanationKeys?: string[];       // subset of selected steps' explanationKeys
}
export type ReasonCode = "matches-mobility" | "matches-sensory" | "matches-device"
  | "matches-home" | "simplified" | "default";

export interface RouterInputs {
  online: boolean; nano: NanoStatus; effectiveType?: string; rttMs?: number;
  battery?: { level: number; charging: boolean }; batterySaver: boolean;
  aiEnabledUser: boolean; aiEnabledRemote: boolean; cloudConsent: boolean;
  complexity: number; packHealthy: boolean; validationFailures: number;
  tokens?: string[];                // anonymized tokens, for the reason string only
}

export interface RouterDecision {
  route: Route;
  ruleId: "R0"|"R1"|"R2"|"R3"|"R4"|"R5"|"R6"|"R7"|"R8"|"R9"|"R10"|"R11"|"R12";
  reason: string;                   // exact string from PLAN §5 with {placeholders} filled
  complexity: number;
  threshold: number;
  configSource: "remote-config" | "local-default";
  decidedAt: string;
}

export interface PrivacyLedgerEntry {
  id: string;
  at: string;
  packId: string; packVersion: string;
  decision: RouterDecision;
  actualSource: InferenceSourceValue | "NONE";  // NONE when RULES_ONLY or error
  latencyMs: number | null;
  tokensSent: string[];             // [] when nothing left the device
  sentToCloud: boolean;             // true only if actualSource === "IN_CLOUD"
  keptOnDevice: string[];           // field NAMES, e.g. ["displayName","contacts","notes","devices.label"]
  outcome: "ai-accepted" | "ai-rejected" | "ai-error" | "rules-only";
  violations?: string[];            // e.g. ["V2:unknown-step:x","V4:dropped:call-emergency"]
  test?: boolean;                   // true when produced in Test mode (mock AI or overridden environment)
}

export interface AlertSignal {
  id: string;
  source: "TEST" | "MANUAL" | "READER";        // real feeds out of scope; UI shows "TEST — not a real warning"
  hazard: HazardType;
  region: Region;
  phase: Phase;
  severity: "watch" | "warning" | "emergency";
  issuedAt: string;
  expiresAt: string;
  label: string;                    // always starts with "TEST" when source = TEST
}

/** Per-hazard checklist ticks, key = `${hazard}:${stepId}` */
export type Checklist = Record<string, boolean>;
