# Everpath — Master Plan (#BuildHybridAI 2026)

> Personal, offline-first emergency plan for people who cannot easily evacuate.
> An **aid**, never a replacement for official warnings or emergency services.
> Deadline: **Dec 1, 2026 04:00 GMT+6** (= Nov 30, 22:00 UTC). Internal target: **submit by Nov 30, 22:00 GMT+6** (6 h buffer).

Legend: **TODO-verify** = not confirmed against a primary source; check before relying on it.

---

## 1. Goals and non-goals

| Goals | Non-goals |
|---|---|
| A personal plan built from a short profile (needs, devices, floor, alone/not, region) | Real alert feeds (CAP, NINA, NL-Alert, BD BMD). Test-mode trigger only |
| Hazard-agnostic engine; content = verified JSON "hazard packs" | Android/iOS native apps |
| Works fully offline with no AI (rules engine + templates) | AI-written safety instructions, AI medical/battery estimates, photo-based safety judgments |
| Firebase AI Logic hybrid: on-device Gemini Nano when supported, cloud Gemini otherwise | Claiming "first" or claiming real disabled-user testing |
| Visible, honest routing: Router Inspector + Privacy Ledger | Location tracking, background geofencing |
| WCAG 2.2 AA self-tested, simple-language, TTS, high contrast | On-device Bangla generation (Bangla = pre-written templates) |

**Positioning line (README + video):** "Everpath does not replace official warnings. It helps you prepare a personal plan from official guidance and keeps it with you offline." Related work exists (Alertswiss, Red Cross personal plan forms, NINA/Katwarn, NL-Alert, Nora, offline survival AI apps). Our differentiator is the **combination**: personal profile + hazard-agnostic verified packs + rule-based hybrid AI router + transparency ledger + accessibility.

---

## 2. Verified API facts (from firebase.google.com docs, fetched Nov 22, 2026)

| Fact | Status |
|---|---|
| `import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai"` | Verified (get-started page) |
| `getGenerativeModel(ai, { mode, inCloudParams: { model, generationConfig }, onDeviceParams: { createOptions: { expectedInputs, expectedOutputs, initialPrompts } } })` | Verified (configuration-options page) |
| `InferenceMode.PREFER_ON_DEVICE / ONLY_ON_DEVICE / PREFER_IN_CLOUD / ONLY_IN_CLOUD`; `ONLY_*` throws if that side is unavailable | Verified |
| `result.response.inferenceSource` → `"ON_DEVICE"` or `"IN_CLOUD"`; needs JS SDK ≥ **12.5.0** | Verified |
| `model.initializeDeviceModel(progressCb)`; must be called after a user gesture | Verified |
| Chrome desktop **139+**; flag `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` = Enabled | Verified (docs) |
| Status probe: `LanguageModel.availability()` → `available / downloadable / downloading / unavailable` (Chrome Prompt API global) | Verified as console snippet in docs; use guarded `'LanguageModel' in self` |
| On-device: single-turn only, text (+JPEG/PNG), **structured JSON/enum output**, max ~9216 tokens, no function calling | Verified |
| Default cloud model `gemini-3.5-flash-lite` (SDK v13+). We pin it explicitly in `inCloudParams.model` | Verified on page; **TODO-verify** at build time |
| AI Logic setup auto-enforces App Check; check Console → Security → App Check → APIs | Docs say so; **TODO-verify** in our console + any enforcement date |
| Exact way to pass `responseSchema` so it also constrains the on-device side | **TODO-verify** (fallback: validate JSON ourselves — we do anyway) |
| Nano hardware minimums (≥16 GB RAM + 4 cores, or GPU >4 GB VRAM; ~22 GB free disk) | From brief / Chrome docs; **TODO-verify** on developer.chrome.com |
| Nano supported languages (believed en/es/ja) | **TODO-verify**; irrelevant to us because AI emits IDs, not text (see §5) |
| Gemini Developer API + App Check usable on free Spark plan; reCAPTCHA Enterprise may need billing | **TODO-verify**. Default to `ReCaptchaV3Provider`; switch to `ReCaptchaEnterpriseProvider` if billing is on |

---

## 3. Architecture

```
                         +-------------------------------+
  Profile (IndexedDB,    |        UI (Preact + TS)       |  Router Inspector / Privacy Ledger
  AES-GCM encrypted) --> |  Home · Emergency · Plan · …  | <---------------------------+
                         +---------------+---------------+                             |
                                         | buildPlan(profile, pack, signal)            |
                                         v                                             |
 +------------------------------------------------------------------------------+     |
 | L1  RULES ENGINE (always on, offline, deterministic)                          |     |
 |     pack JSON + profile tags -> candidate steps + default variants = BASE PLAN|     |
 +-------------------------------------+----------------------------------------+     |
                                       | base plan (always rendered first)            |
                                       v                                              |
 +------------------------------------------------------------------------------+     |
 | ROUTER (rule-based, Remote Config thresholds, local fallback config)          |-----+ RouterDecision
 |   -> RULES_ONLY | ONLY_ON_DEVICE | PREFER_ON_DEVICE | PREFER_IN_CLOUD | ONLY_IN_CLOUD
 +-----------+-------------------------------+----------------------------------+
             | (mode)                         | RULES_ONLY
             v                                v
 +-----------------------------+     (skip AI; base plan is final)
 | Firebase AI Logic hybrid    |
 |  L2 Gemini Nano (Prompt API)|  input = anonymized tokens + step/variant IDs only
 |  L3 Cloud Gemini            |  output = JSON {selections[], explanationKeys[]}
 +-------------+---------------+
               | raw JSON + inferenceSource + latency
               v
 +------------------------------------------------------------------------------+
 | VALIDATOR (hard invariants §6). Pass -> AI-refined plan. Fail -> L4           |
 | L4 VERIFIED NO-AI FALLBACK = base plan + "AI output rejected" notice          |
 +------------------------------------------------------------------------------+
               |
               v  Privacy Ledger entry (route, reason, source, ms, tokens sent, kept local)
```

Supporting services: Service worker (Workbox via `vite-plugin-pwa`) caches app shell, fonts, packs, i18n. Firebase: Hosting, AI Logic, App Check, Anonymous Auth + Google Sign-In, Remote Config, Firestore (sharing only), Analytics (opt-in only).

**Refinements to the brief (with reasons):**
1. **AI outputs IDs, not prose.** The model returns `{stepId, variantId, reasonCode}` chosen from enums built from the active pack. All user-visible text comes from verified i18n templates. Why: removes hallucinated instructions by construction, makes Bangla/other languages free, and works with Nano's structured-output support.
2. **Optional English "Explain" box** (Layer 2, only if time) is the one place free text appears. It is labelled "AI explanation — not an instruction", sits below the verified step, and passes extra validator rules (V9–V11).
3. **Cloud AI is opt-in** at onboarding (default OFF until the user taps "Allow cloud AI"). If declined, cloud routes become RULES_ONLY or ON_DEVICE. Why: privacy story is stronger and honest.
4. **Preact instead of vanilla.** 4 KB, React-style JSX that Sonnet-class models write reliably; vanilla DOM for ~15 screens costs more time.

---

## 4. Module responsibilities

| Module (`src/…`) | Responsibility | Pure? |
|---|---|---|
| `core/profile.ts` | Profile types, wizard defaults, `profileToTags()` | yes |
| `core/rules-engine.ts` | `buildBasePlan(profile, pack, signal, now)` → ordered steps + default variants; timeline phase filter | yes |
| `core/complexity.ts` | `complexityScore(tags)` (see §5) | yes |
| `core/router.ts` | `decideRoute(inputs, config)` → `RouterDecision` (table §5) | yes |
| `core/validator.ts` | `validateAiOutput(raw, pack, basePlan)` → `{ok, plan, violations[]}` | yes |
| `core/anonymizer.ts` | `toCloudTokens(profile)`; allow-list only; unit-tested to never leak free text | yes |
| `core/prompt.ts` | Builds the single-turn prompt + JSON schema from pack enums | yes |
| `core/pack-loader.ts` | Load/verify pack JSON (schema check, sha256 match, expiry state) | mostly |
| `ai/firebase.ts` | `initializeApp`, App Check, Auth, Remote Config init | no |
| `ai/hybrid-client.ts` | One cached model per `InferenceMode`; `runRefinement()` with timeout; returns `{json, inferenceSource, latencyMs}` | no |
| `ai/model-status.ts` | Polls `LanguageModel.availability()`; exposes `NanoStatus` signal; `startDownload()` → `initializeDeviceModel` | no |
| `services/ledger.ts` | Append/read `PrivacyLedgerEntry` (IndexedDB, max 200, FIFO) | no |
| `services/storage.ts` | IndexedDB (`idb-keyval`) + WebCrypto AES-GCM wrapper | no |
| `services/env-signals.ts` | `navigator.onLine`, `navigator.connection`, `navigator.getBattery()` (all optional) | no |
| `services/alerts.ts` | Test-mode `AlertSignal` creation; persists active signal | no |
| `services/share.ts` | Firestore SOS share create/delete (L2) | no |
| `services/tts.ts`, `haptics.ts` | `speechSynthesis`; `navigator.vibrate` if present | no |
| `i18n/` | `t(key, lang)`; missing key → English + console warn; never blank | yes |
| `ui/` | Screens and components (§9) | no |

---

## 5. Router

**Complexity score** (pure function, unit-tested):
`score = (# distinct need categories among mobility, vision, hearing, speech, cognitive) + 2 × (# life-sustaining devices: ventilator, oxygen, dialysis-home, powered-wheelchair, other-powered-medical)`.
Floor, living alone and pets do **not** add score (they change rules-engine steps instead).
Demo profile A (wheelchair) = 1. Demo profile B (wheelchair + ventilator + deaf) = 1 + 2 + 1 = **4**.

**Remote Config keys** (defaults in `config/router.defaults.json`, the local verified fallback):
`cloud_complexity_threshold=3`, `battery_saver_level=0.15`, `slow_rtt_ms=1500`, `ai_timeout_ms=8000`, `max_validation_failures=2`, `cloud_model="gemini-3.5-flash-lite"` (TODO-verify), `ai_enabled=true` (kill switch).

**Decision table** — evaluated top to bottom, first match wins. `nano` = `LanguageModel.availability()==="available"`.

| # | Condition | Route | Reason string (shown verbatim in Inspector) |
|---|---|---|---|
| R0 | `ai_enabled=false` (RC kill switch) or user turned AI off | RULES_ONLY | "AI is turned off. Showing verified plan only." |
| R1 | Any active step expired or `reviewStatus≠"approved"` | RULES_ONLY | "Pack content needs review or has expired. AI disabled for safety." |
| R2 | Battery saver on, or battery < `battery_saver_level` and not charging | RULES_ONLY | "Battery saver: skipping AI to save power." |
| R3 | ≥ `max_validation_failures` failures for this plan in this session | RULES_ONLY | "AI output failed safety checks twice. Using verified plan." |
| R4 | Offline and `nano` | ONLY_ON_DEVICE | "Offline. On-device model ready; nothing leaves this device." |
| R5 | Offline and not `nano` | RULES_ONLY | "Offline and no on-device model. Verified plan works without AI." |
| R6 | Online, score ≥ threshold, cloud consent = yes | PREFER_IN_CLOUD | "Complex profile (score {s} ≥ {t}): {tokens}. Using larger cloud model." |
| R7 | Online, score ≥ threshold, cloud consent = no, `nano` | ONLY_ON_DEVICE | "Complex profile but cloud AI not allowed. Using on-device model." |
| R8 | Online, score ≥ threshold, no consent, not `nano` | RULES_ONLY | "Complex profile, cloud AI not allowed, no on-device model." |
| R9 | Slow network (`effectiveType` ∈ {slow-2g, 2g} or `rtt` > `slow_rtt_ms`) and `nano` | ONLY_ON_DEVICE | "Slow network. Using on-device model." |
| R10 | Online, `nano` | PREFER_ON_DEVICE | "Simple profile. On-device first for privacy." |
| R11 | Online, not `nano`, cloud consent = yes | ONLY_IN_CLOUD | "On-device model unavailable ({nanoStatus}). Cloud fallback." |
| R12 | Online, not `nano`, no consent | RULES_ONLY | "No on-device model and cloud AI not allowed." |

Post-call overrides: timeout (`ai_timeout_ms`) or thrown error → L4 with reason "AI unavailable ({error}). Using verified plan." Validator failure → L4 with reason "AI output rejected: {violation codes}."
Ledger records **both** the planned mode and the actual `inferenceSource` (PREFER_* modes may land on either side).

---

## 6. Safety rules (hard invariants — tests must enforce)

| ID | Invariant |
|---|---|
| S1 | The base (rules-only) plan renders **before** any AI call and is never blocked by AI. |
| S2 | Every displayed instruction text comes from a verified pack i18n key. AI never produces instruction text. |
| S3 | Validator rejects output that: is not valid JSON (V1); references unknown stepId (V2) or variantId (V3); drops any step marked `mandatory:true` (V4); moves a `fixedOrder:true` step from its base-plan index, or places a non-critical step ahead of a critical step in the same phase (V5); duplicates steps (V6); uses a reasonCode outside the enum (V7); exceeds size limits (V8). |
| S4 | Emergency number card and "Follow official warnings" banner are always visible on plan and emergency screens; AI cannot hide them (they are not part of AI output). |
| S5 | No battery/oxygen runtime is computed by AI. Runtimes show only user- or manufacturer-entered values, labelled with who entered them. |
| S6 | No camera/photo input anywhere in v1. |
| S7 | Cloud payload = allow-listed tokens + pack/step/variant IDs only. Never name, address, phone, contacts, free-text notes, medication names, or PIN. Enforced by `anonymizer.ts` allow-list + test T05. |
| S8 | Every step shows source authority, verified date, version and expiry; expired steps show a red "Expired — check official source" label. |
| S9 | Test-mode alerts are always labelled "TEST — not a real warning" and never auto-trigger outside test mode. |
| S10 | Missing translation falls back to verified English text, never to AI translation. |
| S11 | App Check debug tokens and `.env` values are never committed (`.gitignore` + pre-push grep check). |

---

## 7. Build order by day (owner-ready tasks)

Each task = one coding session. "AC" = acceptance criteria. Do tasks in order.

### Day 1 — Nov 22 (Sat): Foundation + go/no-go
| ID | Task | AC |
|---|---|---|
| D1-01 | Scaffold Vite + TS + Preact (`npm create vite@latest -- --template preact-ts`), add Vitest, ESLint, Prettier, Apache-2.0 LICENSE, `.gitignore`, `.env.example` (all keys empty) | `npm run dev`, `npm test`, `npm run build` all succeed; repo pushed public |
| D1-02 | `ai/firebase.ts`: init app from `import.meta.env.VITE_FIREBASE_*`; App Check (`ReCaptchaV3Provider`, `isTokenAutoRefreshEnabled:true`); debug token only when `import.meta.env.DEV && VITE_APPCHECK_DEBUG==="1"` | Console shows App Check token obtained; AI Logic API shows "Enforced" (TODO-verify location) |
| D1-03 | `ai/hybrid-client.ts`: cloud call with `ONLY_IN_CLOUD`, simple prompt "Reply with JSON {\"ok\":true}" | Dev page button shows response text + `inferenceSource="IN_CLOUD"` + latency |
| D1-04 | `ai/model-status.ts`: guarded `LanguageModel.availability()`; returns `unsupported` if API missing | On builder's laptop shows "Unavailable — Cloud fallback"; no exception |
| D1-05 | Anonymous Auth sign-in on start | `auth.currentUser.isAnonymous===true` |
| **GO/NO-GO (end of D1)** | Cloud AI call works with App Check enforced; status code path written; cloud-only fallback demo works | **If NO:** day 2 morning fix only this; if still failing by D2 noon, post in hackathon Discord/Firebase support and continue offline/rules work in parallel |

### Day 2 — Nov 23: Core logic (pure, tested)
| ID | Task | AC |
|---|---|---|
| D2-01 | `types/` from SCHEMAS.md verbatim | `tsc --noEmit` passes |
| D2-02 | `core/profile.ts` + `profileToTags()` | T01 passes |
| D2-03 | `core/complexity.ts` | T02 passes |
| D2-04 | `core/rules-engine.ts` (`appliesIf` tag matching, phase filter, priority sort) | T03 passes |
| D2-05 | `core/router.ts` implementing §5 table exactly | T04 passes (one test per row) |
| D2-06 | `core/anonymizer.ts` | T05 passes |
| D2-07 | `core/validator.ts` V1–V8 | T06 passes |
| D2-08 | `packs/flood.v1.json` from SCHEMAS.md example + `pack-loader.ts` with JSON-schema check | Pack loads; invalid pack throws with message |

### Day 3 — Nov 24: UI shell + profile + plan
| ID | Task | AC |
|---|---|---|
| D3-01 | Design tokens (§9) in `styles/tokens.css`; self-hosted fonts | Contrast script passes for all text pairs |
| D3-02 | Hash router + app shell + bottom nav | Back button works; focus moves to `<h1>` on route change |
| D3-03 | Profile wizard (5 steps: region/language → needs → devices → home (floor, lift, alone) → contacts & consent) | Saved to IndexedDB; editable; every field has label |
| D3-04 | Plan screen: base plan with step cards, source chips, expiry labels, Path-line | All S8 fields visible; screen reader reads step order |
| D3-05 | Emergency home screen: 4 big buttons (Call {number}, My plan now, SOS card, Read aloud) | Buttons ≥ 72×72 px; works offline |
| D3-06 | `data/emergency-numbers.json` + country picker | BD 999, EU 112, US 911, UK 999/112 (all TODO-verify date) |

### Day 4 — Nov 25: Hybrid + transparency + offline
| ID | Task | AC |
|---|---|---|
| D4-01 | `core/prompt.ts`: single-turn prompt; enums from pack; `responseSchema` (TODO-verify on-device) | Snapshot test of prompt contains no profile free text |
| D4-02 | Wire router → hybrid client → validator → plan merge; per-mode cached models | Demo profile B shows IN_CLOUD with R6 reason |
| D4-03 | Model Status Indicator (header pill + sheet with "Download model" button calling `initializeDeviceModel`) | States: Nano Ready / Downloading x% / Unavailable — Cloud fallback / Unsupported browser |
| D4-04 | Router Inspector + Privacy Ledger screens | Each request shows badge, reason, ms, tokens sent, "kept on device" list |
| D4-05 | PWA: `vite-plugin-pwa`, manifest, precache shell/packs/fonts/i18n | T08 offline test passes |
| D4-06 | Test-mode panel: trigger hazard signal (hazard, region, phase), "Inject unsafe AI output" button | S9 label visible; injected output rejected (T07) |
| D4-07 | Cyclone pack `cyclone.v1.json` (BD CPP + NOAA/Ready.gov style refs) | Loads; T03 variant for cyclone passes |
| **Checkpoint** | Human has located a supported Chrome machine (§11) | Booked time on D5 or D6 |

### Day 5 — Nov 26: Layer 1 finish + start Layer 2
| ID | Task | AC |
|---|---|---|
| D5-01 | Accessibility modes: high contrast, large text (125/150/200%), simple-language (selects `simple` variants), reduced motion | Toggles persist; `prefers-*` media queries respected |
| D5-02 | TTS read-aloud per step + "read whole plan"; haptics on emergency actions | Works with `bn-BD` voice if present, else shows "No Bangla voice on this device" |
| D5-03 | Battery saver mode (manual + auto via R2) | Disables animations, AI, polling |
| D5-04 | App lock PIN (4–6 digits, PBKDF2 → AES-GCM key); emergency screen + SOS card reachable while locked (toggle) | Wrong PIN ×5 → 60 s delay |
| D5-05 | Data export (JSON download) + delete all (IndexedDB + caches + sign-out + Firestore shares) | T10 passes |
| D5-06 | **On-device proof session** on supported machine | Record screen clip: Nano Ready, profile A → `ON_DEVICE`, offline |

### Day 6 — Nov 27: Layer 2
| ID | Task | AC |
|---|---|---|
| D6-01 | Medical device manager (type, runtime h entered by user/manufacturer, charging method, backup checklist) | S5 labels shown; no computed values |
| D6-02 | Emergency timeline (T-48h / T-24h / T-6h / Now / After) from step `phase` | Filter works for active signal phase |
| D6-03 | Content versioning + expiry warnings (banner if any step expires < 30 days) | T09 passes |
| D6-04 | Readiness score (checklist completion %, deterministic) | Same input → same score; shown with explanation |
| D6-05 | Print/PDF export via print stylesheet (`window.print()`) | A4 output readable, includes sources and disclaimer |
| D6-06 | Winter storm + power outage pack (`winter-power.v1.json`) | Region switch BD cyclone → EU winter works |

### Day 7 — Nov 28: Layer 2 continued
| ID | Task | AC |
|---|---|---|
| D7-01 | SOS card (name optional, needs, devices, contacts, language) | Big-type card, works offline |
| D7-02 | Helper share link: Google Sign-In (`linkWithPopup` from anonymous), Firestore `/shares/{id}` with `expiresAt`, rules in `firestore.rules` | T11 passes; user picks fields to share |
| D7-03 | Bangla templates for flood + cyclone (en + bn complete) | T12 passes (no missing keys) |
| D7-04 | WebCrypto encryption for profile at rest | IndexedDB value is ciphertext |
| D7-05 | Heatwave pack (short, 4 steps) | Loads |
| D7-06 | Opt-in analytics (init only after consent; events: plan_built, route_taken{route}, validator_reject) | No analytics network calls before consent |
| Only if time | Helper acknowledgement, full audit trail, third language (de or nl), AI "Explain" box (V9–V11) | — |

### Day 8 — Nov 29: Polish + FEATURE FREEZE at 23:59 GMT+6
| ID | Task | AC |
|---|---|---|
| D8-01 | Run all T01–T14; fix failures | All green |
| D8-02 | Lighthouse (PWA, a11y ≥ 95) + axe DevTools + keyboard-only pass + NVDA/TalkBack quick pass | Issues logged/fixed; report saved in `docs/a11y-report.md` |
| D8-03 | Design polish: empty states, loading skeletons, motion review | Matches §9 |
| D8-04 | README (architecture, router table, privacy/safety policy, sources, limitations, setup) | Fresh clone + README steps → app runs |
| D8-05 | Deploy to Firebase Hosting (`firebase deploy --only hosting,firestore:rules`) | Public URL works with App Check |

### Day 9 — Nov 30: Video + submit
| ID | Task | AC |
|---|---|---|
| D9-01 | Record the 3 proof clips: offline, hybrid (ON_DEVICE + IN_CLOUD), safety rejection | Clips saved |
| D9-02 | Edit ≤ 3:00 video per §8, English captions, upload YouTube **Public** | Plays logged-out |
| D9-03 | Devpost text description + screenshots + links | §10 checklist all ticked; submitted by 22:00 GMT+6 |

---

## 8. Demo storyboard (≤ 3:00)

| Time | Shot | On screen proof |
|---|---|---|
| 0:00–0:15 | Problem: "Evacuation advice assumes you can walk out." | Title card + disclaimer line |
| 0:15–0:45 | Create profile A: wheelchair, 2nd floor, alone, Bangladesh, English | Wizard, 5 steps fast |
| 0:45–1:15 | Airplane mode ON → Test mode: flood/cyclone signal → plan appears | Model pill "Nano Ready", badge **ON_DEVICE**, R4 reason |
| 1:15–1:45 | Online; edit profile → + ventilator + deaf | Badge **IN_CLOUD**, reason "Complex profile (score 4 ≥ 3)…" |
| 1:45–2:10 | Router Inspector + Privacy Ledger | Tokens sent (`Mobility_Wheelchair`, `Device_Ventilator`, `Hearing_Deaf`, `Hazard_Cyclone`, `Region_BD`) vs kept local (name, address, contacts, notes) |
| 2:10–2:30 | Switch region/pack: BD cyclone → EU winter storm + power outage; toggle Bangla | Different steps, sources (BBK/Ready.gov style), Bangla text |
| 2:30–2:50 | Test mode: "Inject unsafe AI output" | Red "AI output rejected: V2 unknown step, V4 mandatory step dropped" → verified plan stays |
| 2:50–3:00 | Close: hybrid, private, accessible; "an aid, not a replacement for official warnings" | Repo + URL |

If on-device clip could not be recorded: show Model Status "Unavailable — Cloud fallback" honestly, show R5 RULES_ONLY offline plan, and state in video and README that on-device path is code-complete but was not recorded.

---

## 9. Visual direction — "Lantern"

Concept: a calm lantern on a dark night path. Warm, steady, not alarmist. Signature element: the **Path-line**, a 3 px vertical thread connecting step cards with glowing nodes; completed steps fill teal.

| Token | Value |
|---|---|
| Background (dark default) | Ink `#0E1726`; surface `#17233A`; raised `#1F2E4A` |
| Text | Primary `#F5F1E8`; secondary `#B9C2D3` |
| Accent / action | Lantern amber `#FFB020` (text on amber = `#0E1726`) |
| Safe / done | Teal `#2BB3A3` |
| Danger / expired | Vermilion `#FF6B5E` on dark |
| Light theme | Paper `#F5F1E8` bg, Ink text, amber `#B76E00` for text-safe accent |
| High-contrast | Pure `#000`/`#FFF`, amber `#FFD000`, 2 px outlines on all controls |
| Hazard tints (chip only) | Flood `#4AA3FF`, Cyclone `#9B8CFF`, Winter `#9FD8FF`, Heat `#FF8A3D` |
| Display font | **Fraunces** (variable, OFL), 600, tight tracking |
| Body/UI font | **Atkinson Hyperlegible Next** (OFL, designed for low vision), 400/700, base 18 px |
| Spacing | 4/8/12/16/24/32/48 px scale; card padding 20; radius 20 cards, 999 pills |
| Touch targets | ≥ 48 px everywhere; ≥ 72 px on Emergency screen |
| Motion | 180 ms ease-out (cubic-bezier(.2,.8,.2,1)); route badge "pulse" once; Path-line node glow; all disabled under `prefers-reduced-motion` or battery saver |
| Icons | Lucide (MIT), 24 px, 2 px stroke; no alcohol or bottle imagery anywhere |

Verify every text/background pair ≥ 4.5:1 (≥ 3:1 for large text/UI) with `scripts/contrast-check.ts`.

**Screens:** 1 Welcome + disclaimer · 2 Profile wizard (5 steps) · 3 Home (readiness, active signal, next step) · 4 Emergency (big actions) · 5 Plan (Path-line steps) · 6 Step detail (sources, variants, read aloud) · 7 Timeline · 8 Router Inspector · 9 Privacy Ledger · 10 Model Status sheet · 11 Test mode · 12 SOS card · 13 Device manager · 14 Settings (a11y, language, battery saver, PIN, AI consent, data export/delete) · 15 Sources & About (limitations).

---

## 10. Submission checklist

- [ ] Public GitHub repo, Apache-2.0 `LICENSE`, README complete, no secrets (`git log -p | grep -i -E "debug|api_key|token"` reviewed)
- [ ] App calls Firebase AI Logic at runtime (hybrid `getGenerativeModel` with `mode`)
- [ ] App Check enforced for AI Logic (screenshot of console)
- [ ] Live URL on Firebase Hosting
- [ ] YouTube video ≤ 3:00, Public, English, shows `inferenceSource` badges
- [ ] Devpost text: problem, how hybrid is used, router table, privacy, limitations, sources
- [ ] Re-read Devpost rules page for any extra requirement (e.g., required tags, form fields) — **TODO-verify**
- [ ] Submitted before Nov 30 22:00 GMT+6

---

## 11. Things the human must do himself

1. Create Firebase project; register Web app; copy config into local `.env` (never commit).
2. Enable Firebase AI Logic (Gemini Developer API backend); confirm plan/billing needs (TODO-verify Spark).
3. Create reCAPTCHA v3 site key (add the Firebase Hosting domains only, **not** localhost); register in App Check; register a debug token for localhost in Console.
4. Enable Anonymous + Google sign-in providers; create Firestore (production mode); publish rules.
5. Create Remote Config parameters from `config/router.defaults.json`.
6. Create public GitHub repo (personal account), push.
7. **By Day 4–5, get access to a supported Chrome machine** (≥ 16 GB RAM + 4 cores or GPU > 4 GB VRAM, ~22 GB free disk; TODO-verify): friend, university lab, cyber café with permission, or a cloud desktop. Enable the flag, download Nano, record the ON_DEVICE clip.
8. Record voice-over and upload YouTube video; submit Devpost form.
9. Review every pack step against the official source pages; set `reviewStatus:"approved"` only after reading them.

---

## 12. Risk register

| # | Risk | Likelihood / Impact | Mitigation |
|---|---|---|---|
| K1 | Nano cannot run on builder's 4 GB laptop; no supported machine found | High / High | Cloud + rules path complete on its own; on-device code path written D1/D4; borrow machine by D5; honest fallback storyboard (§8) |
| K2 | App Check enforcement blocks AI calls (debug token, domain, provider mismatch) | Medium / High | Day-1 go/no-go; debug token in `.env.local`; keep a dev log of exact console steps |
| K3 | `responseSchema` not honoured on-device → malformed JSON | Medium / Medium | Validator V1 + one retry, then L4; prompt includes compact JSON example |
| K4 | Bangla text quality / font rendering | Medium / Medium | Pre-written templates only; flag `bn` strings `needsNativeReview`; include Noto Sans Bengali font; builder (native speaker) reviews |
| K5 | Time overrun (solo, 8.5 days) | High / High | Strict layer priorities; freeze D8; "only if time" list never started before Layer 2 core is done |
| K6 | Fabricated or outdated official content | Medium / High | Every step has SourceRef + TODO-verify URLs; human verifies; expired → AI off (R1) |
| K7 | Free-tier quota / billing surprise | Low / Medium | Low request volume; Remote Config kill switch `ai_enabled` |
| K8 | Judges see AI as "small" because it emits IDs | Medium / Medium | Explain *why* in video (safety by construction); show Inspector + rejection demo; optional Explain box |
| K9 | Chrome Prompt API/flag changes before judging | Low / Medium | Detect `unsupported` gracefully; README documents exact Chrome version used |
