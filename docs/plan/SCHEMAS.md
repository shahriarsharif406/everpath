# Everpath — Schemas

Copy these into `src/types/index.ts` verbatim. `packs/pack.schema.json` must mirror `HazardPack`.
All timestamps are ISO-8601 UTC strings. All IDs are `kebab-case` ASCII.

## 1. Shared enums

```ts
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
```

## 2. UserProfile (stored encrypted in IndexedDB; never sent as-is)

```ts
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
  contacts: { name: string; phone: string; relation?: string }[];   // LOCAL ONLY
  notes?: string;                   // LOCAL ONLY free text; never in any prompt
  consent: { cloudAi: boolean; analytics: boolean; decidedAt: string };
  prefs: { highContrast: boolean; textScale: 1 | 1.25 | 1.5 | 2; simpleLanguage: boolean;
           reducedMotion: boolean; batterySaver: boolean; tts: boolean };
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
}
```

`profileToTags(profile)` returns tokens from this **closed allow-list** only:
`Mobility_WheelchairManual, Mobility_WheelchairPowered, Mobility_Walker, Mobility_LimitedStairs, Vision_Low, Vision_Blind, Hearing_HardOfHearing, Hearing_Deaf, Speech_Limited, Speech_None, Cognitive_SimpleLanguage, Cognitive_SupportPerson, Device_Ventilator, Device_Oxygen, Device_DialysisHome, Device_PoweredWheelchair, Device_OtherPowered, Floor_Ground, Floor_1, Floor_2plus, Lift_Yes, Lift_No, Alone_Yes, Alone_No, Pets_Yes, Region_BD, Region_EU, Region_US, Region_UK`.

## 3. HazardPack, PackStep, SourceRef

```ts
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
```

## 4. AI I/O, RouterDecision, PrivacyLedgerEntry, AlertSignal

```ts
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
}

export interface AlertSignal {
  id: string;
  source: "TEST" | "MANUAL";        // real feeds out of scope; UI shows "TEST — not a real warning"
  hazard: HazardType;
  region: Region;
  phase: Phase;
  severity: "watch" | "warning" | "emergency";
  issuedAt: string;
  expiresAt: string;
  label: string;                    // always starts with "TEST" when source = TEST
}
```

---

## 5. Worked example — `packs/flood.v1.json` (BD ↔ EU bridge)

Content rules: step texts below are **Everpath paraphrases awaiting verification**, not quotes from any authority. All URLs are placeholders; a human must open each official site, find the real page, and replace them. Until then `reviewStatus` stays `"pending-verification"` — which triggers router R1 (RULES_ONLY). For the demo, the human sets `"approved"` only for steps he has actually checked.

```json
{
  "schemaVersion": 1,
  "id": "flood",
  "hazard": "flood",
  "version": "1.0.0",
  "regions": ["BD", "EU", "US", "UK"],
  "languages": ["en", "bn"],
  "title": { "textKey": "flood.title" },
  "disclaimerKey": "common.disclaimer.official",
  "publishedOn": "2026-11-23",
  "reviewDueOn": "2027-05-23",
  "sources": [
    { "id": "src-us-ready-flood", "authority": "FEMA / Ready.gov", "title": "Floods (TODO-verify exact title)",
      "url": "TODO-verify: https://www.ready.gov/... (flood page)", "country": "US", "licenceNote": "Paraphrased; US federal content" },
    { "id": "src-us-ready-disability", "authority": "FEMA / Ready.gov", "title": "People with disabilities (TODO-verify)",
      "url": "TODO-verify: https://www.ready.gov/... (disability page)", "country": "US", "licenceNote": "Paraphrased" },
    { "id": "src-de-bbk-flood", "authority": "Bundesamt für Bevölkerungsschutz und Katastrophenhilfe (BBK)", "title": "Hochwasser (TODO-verify)",
      "url": "TODO-verify: https://www.bbk.bund.de/... (Hochwasser page)", "country": "DE", "licenceNote": "Paraphrased, translated" },
    { "id": "src-bd-cpp", "authority": "Cyclone Preparedness Programme (CPP), Bangladesh", "title": "TODO-verify (CPP guidance page or leaflet)",
      "url": "TODO-verify: (official CPP / Ministry of Disaster Management and Relief page)", "country": "BD", "licenceNote": "Paraphrased" },
    { "id": "src-ifrc-redcross", "authority": "Red Cross / Red Crescent (IFRC or national society)", "title": "TODO-verify (flood preparedness)",
      "url": "TODO-verify: (official Red Cross page)", "country": "INT", "licenceNote": "Paraphrased" }
  ],
  "steps": [
    {
      "id": "follow-official-warnings", "phase": "T-48h", "priority": "critical",
      "mandatory": true, "fixedOrder": true, "appliesIf": [],
      "variants": [
        { "id": "default", "textKey": "flood.follow-official.default" },
        { "id": "simple",  "textKey": "flood.follow-official.simple", "appliesIf": ["Cognitive_SimpleLanguage"] },
        { "id": "deaf",    "textKey": "flood.follow-official.deaf",   "appliesIf": ["Hearing_Deaf"] }
      ],
      "explanationKeys": ["flood.follow-official.why"],
      "sourceIds": ["src-us-ready-flood", "src-de-bbk-flood", "src-bd-cpp"],
      "version": "1.0.0", "expiresOn": "2027-05-23", "reviewStatus": "pending-verification"
    },
    {
      "id": "tell-helper-early", "phase": "T-48h", "priority": "critical",
      "mandatory": true, "fixedOrder": false,
      "appliesIf": ["Mobility_WheelchairManual", "Mobility_WheelchairPowered", "Mobility_LimitedStairs", "Alone_Yes", "Device_Ventilator", "Device_Oxygen"],
      "variants": [
        { "id": "default", "textKey": "flood.tell-helper.default" },
        { "id": "alone",   "textKey": "flood.tell-helper.alone", "appliesIf": ["Alone_Yes"] },
        { "id": "speech",  "textKey": "flood.tell-helper.text-message", "appliesIf": ["Speech_None"] }
      ],
      "explanationKeys": ["flood.tell-helper.why"],
      "sourceIds": ["src-us-ready-disability", "src-ifrc-redcross"],
      "version": "1.0.0", "expiresOn": "2027-05-23", "reviewStatus": "pending-verification"
    },
    {
      "id": "power-backup-devices", "phase": "T-24h", "priority": "critical",
      "mandatory": true, "fixedOrder": false,
      "appliesIf": ["Device_Ventilator", "Device_Oxygen", "Device_DialysisHome", "Device_PoweredWheelchair", "Device_OtherPowered"],
      "variants": [
        { "id": "default", "textKey": "flood.power-backup.default" },
        { "id": "ventilator", "textKey": "flood.power-backup.ventilator", "appliesIf": ["Device_Ventilator"] }
      ],
      "explanationKeys": ["flood.power-backup.why"],
      "sourceIds": ["src-us-ready-disability"],
      "version": "1.0.0", "expiresOn": "2027-05-23", "reviewStatus": "pending-verification"
    },
    {
      "id": "go-bag-medical", "phase": "T-24h", "priority": "high",
      "mandatory": false, "fixedOrder": false, "appliesIf": [],
      "variants": [
        { "id": "default", "textKey": "flood.go-bag.default" },
        { "id": "simple",  "textKey": "flood.go-bag.simple", "appliesIf": ["Cognitive_SimpleLanguage"] }
      ],
      "explanationKeys": ["flood.go-bag.why"],
      "sourceIds": ["src-us-ready-flood", "src-de-bbk-flood"],
      "version": "1.0.0", "expiresOn": "2027-05-23", "reviewStatus": "pending-verification"
    },
    {
      "id": "move-up-or-to-shelter", "phase": "T-6h", "priority": "critical",
      "mandatory": true, "fixedOrder": false, "appliesIf": [],
      "variants": [
        { "id": "default",   "textKey": "flood.move.default" },
        { "id": "upper-floor", "textKey": "flood.move.upper-floor", "appliesIf": ["Floor_2plus"] },
        { "id": "bd-shelter",  "textKey": "flood.move.bd-shelter",  "appliesIf": ["Region_BD"] }
      ],
      "explanationKeys": ["flood.move.why"],
      "sourceIds": ["src-bd-cpp", "src-de-bbk-flood", "src-us-ready-flood"],
      "version": "1.0.0", "expiresOn": "2027-05-23", "reviewStatus": "pending-verification"
    },
    {
      "id": "never-enter-floodwater", "phase": "now", "priority": "critical",
      "mandatory": true, "fixedOrder": true, "appliesIf": [],
      "variants": [
        { "id": "default", "textKey": "flood.no-water.default" },
        { "id": "simple",  "textKey": "flood.no-water.simple", "appliesIf": ["Cognitive_SimpleLanguage"] }
      ],
      "explanationKeys": ["flood.no-water.why"],
      "sourceIds": ["src-us-ready-flood", "src-ifrc-redcross"],
      "version": "1.0.0", "expiresOn": "2027-05-23", "reviewStatus": "pending-verification"
    }
  ]
}
```

Matching `i18n/packs/flood.en.json` (excerpt — paraphrase, verify against sources):

```json
{
  "flood.title": "Flood plan",
  "flood.follow-official.default": "Follow warnings from official authorities and emergency services. This plan supports, but does not replace, their instructions.",
  "flood.follow-official.simple": "Listen to official warnings. Do what they say first.",
  "flood.follow-official.deaf": "Turn on text or visual alerts on your phone and ask a helper to message you official warnings.",
  "flood.tell-helper.alone": "You live alone. Tell a helper now that you may need help to leave or move up. Agree how you will contact each other.",
  "flood.power-backup.ventilator": "Charge your ventilator and spare batteries now. Tell your power supplier and device supplier you depend on power, if that service exists where you live.",
  "flood.move.upper-floor": "If told to stay, move to a higher floor with your essentials. Do not go into the attic unless you can get out of it.",
  "flood.move.bd-shelter": "If a shelter move is advised, go early with a helper. Ask local volunteers to help you get there.",
  "flood.no-water.default": "Do not walk, wheel or drive through flood water. It can be deeper and faster than it looks."
}
```

`i18n/packs/flood.bn.json` (excerpt; mark `"_meta": {"needsNativeReview": true}` until reviewed):

```json
{
  "_meta": { "needsNativeReview": true },
  "flood.title": "বন্যা পরিকল্পনা",
  "flood.follow-official.simple": "সরকারি সতর্কবার্তা শুনুন। আগে তাদের কথা মানুন।",
  "flood.no-water.default": "বন্যার পানির মধ্যে দিয়ে হাঁটবেন না, হুইলচেয়ার বা গাড়ি চালাবেন না। পানি দেখতে যত মনে হয় তার চেয়ে গভীর ও দ্রুত হতে পারে।"
}
```

### Expected behaviour of this pack (used by tests)

**Variant rule (rules engine default):** `default` always matches; among variants whose `appliesIf` tags are ALL present, the **last one in array order wins**. `prefs.simpleLanguage=true` adds tag `Cognitive_SimpleLanguage` for matching only (never sent to cloud unless it is also a stated need). AI may then pick any *other eligible* variant; it may never pick a non-eligible one (validator V3).

| Profile | Steps shown (rules engine, in order) | Default variants (same order) |
|---|---|---|
| A: wheelchair-manual, floor 2, alone, BD, en | follow-official-warnings, tell-helper-early, go-bag-medical, move-up-or-to-shelter, never-enter-floodwater (5) | default, alone, default, bd-shelter, default |
| B: A + ventilator + deaf | follow-official-warnings, tell-helper-early, power-backup-devices, go-bag-medical, move-up-or-to-shelter, never-enter-floodwater (6) | deaf, alone, ventilator, default, bd-shelter, default |

Ordering rule: sort by phase (T-48h < T-24h < T-6h < now < after), then priority (critical < high < normal), then array index. `fixedOrder` steps keep this computed position.
