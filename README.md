# Everpath

A personal, offline-first emergency plan for people who cannot easily evacuate (mobility, vision, hearing, cognitive needs, life-sustaining devices). Built for Google's #BuildHybridAI 2026.

**Core idea:** the plan is built on your device from human-verified steps. AI never writes advice. It only *selects among pre-approved variants* by ID, and a validator rejects anything unexpected. If AI is off, offline or rejected, you still get the full verified plan.

## Hybrid inference (Firebase AI Logic)
- `src/ai/hybrid-client.ts` uses `firebase/ai` with `InferenceMode` (on-device Gemini Nano via Chrome Prompt API, or cloud Gemini) and reads `inferenceSource` for the privacy ledger.
- `src/core/router.ts` is a rule table (R0-R12), not model confidence. The "How it works" screen shows the rule, reason, what was sent and what never leaves the device.
- Cloud AI is opt-in and receives only anonymized tags (no name, address, contacts, notes).

## Run
```bash
cp .env.example .env     # fill Firebase web config + reCAPTCHA v3 site key
npm install
npm run dev              # or: npm test, npm run build
```
Without Firebase config the app runs rules-only. For a demo before pack steps are human-verified, set `VITE_DEMO_APPROVE_PACK=true` (shows a red banner; never for real use). On-device AI needs desktop Chrome 139+ with the Prompt API flag, 22 GB free disk and 16 GB RAM (or GPU >4 GB VRAM).

App Check debug tokens go in `.env` only (`VITE_APPCHECK_DEBUG`). Never commit them: `npm run check-secrets`.

## Safety and limits
Everpath is an aid, not a replacement for official warnings or emergency services. Pack steps start as `pending-verification`; AI stays off until a person verifies each step against its official source and marks it `approved`. Bengali text needs native review (`_meta.needsNativeReview`). Bangla is not supported by Gemini Nano, so Bengali uses pre-written templates.

## Layout
`src/core` rules engine, router, validator, anonymizer (pure, tested) · `src/ai` Firebase + Nano · `src/ui` Preact screens · `src/packs` hazard packs (JSON) · `docs/plan` full plan, schemas, tests.

Licence: Apache-2.0.

## Features
Emergency Home (call, plan, SOS card, read aloud), 4 hazard packs (flood, cyclone, winter power outage, heatwave), per-step checklist and readiness score,
device manager (runtime entered by you, never calculated), optional PIN with AES-GCM encryption at rest, helper share links (Firestore, expire in at most 7 days, revocable),
opt-in analytics, JSON export, full erase, print/PDF, text-to-speech, Test mode (override network/model/battery, mock AI, inject unsafe output).

## Checks
`npm test` (73 unit tests), `python3 tests/e2e/e2e.py` (E2E, offline, PIN, axe), `scripts/check-secrets.sh`. See docs/a11y-report.md and tests/firestore-rules.md.
Known gaps: pack sources are TODO-verify and all steps ship `pending-verification` (AI stays off until a human approves them); Bangla needs native review; Firestore rules untested in an emulator.

## Testing Gemini Nano
`public/nano-check.html` is a Firebase-free probe. `scripts/make-tester-pack.sh` builds `everpath-tester.zip` for a person with a Nano-capable laptop; their steps are in `docs/TESTER-GUIDE.md`, yours in `docs/HANDOFF-BN.md`. Plan-to-code audit: `docs/TRACEABILITY.md`.

## Added 2026-11-28
- **Check my home** (Me screen): photo is read on the device (Gemini Nano) and returns only closed-list tags that you confirm; the photo is never saved. Cloud only after a per-photo tap. Checklist fallback.
- **Read a warning** (My plan): paste an official warning; on-device or keyword reading suggests a stage; you confirm; it never lowers urgency by itself.
- **Cloud quota guard**: 12 cloud calls per session, then the verified plan with a notice.
- **Native apps**: `android/` (Kotlin/Compose) and `ios/` (SwiftUI) share the same pack JSON via `scripts/sync-native.sh`. Untested, see their READMEs.
- Docs: `docs/IMPACT-FACTS.md` (cited numbers), `docs/SOURCE-REVIEW.md` (human review sheet), `docs/HOSTING.md`.
