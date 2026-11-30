## Inspiration
When a storm or flood warning arrives, most plans assume you can walk, see, hear and leave fast. A 2024 US survey found 26% of adults with disabilities said they would have nowhere to go in an evacuation, versus 15% of other adults (CDC, 2024). In Bangladesh, studies of cyclone shelters note ramps exist but no vehicles to get disabled people there. Everpath is a personal plan for the people who can't easily leave.

## What it does
You answer a few questions (mobility, vision, hearing, medicines, who helps you, your home). Everpath builds a step-by-step plan by time to impact (T-72h, T-48h, T-24h, go/stay), in simple language you can read aloud, with a readiness score and a helper share link. It works offline once loaded. Hazards (flood, cyclone, heat, winter storm and more) are JSON "hazard packs", so a new hazard needs data, not new code.

- **Home check:** tick home risks (narrow door, loose rug, glass near bed) or let on-device AI read a photo. The photo is shrunk in memory and never stored.
- **Warning reader:** paste an alert text; Everpath finds the hazard, level and time, and suggests the matching stage. It never lowers your stage on its own.

## How we use Firebase AI Logic
Hybrid inference through `firebase/ai`: Gemini Nano in Chrome first (PREFER_ON_DEVICE), cloud Gemini only if on-device is unavailable and the person consents. A router decides per request. The AI never writes advice. It only picks {stepId, variantId, reasonCode} from verified templates; a validator rejects anything else and the plan falls back to the verified no-AI version. Personal data is anonymized to tokens before any cloud call, and there is a per-session cloud quota guard. App Check is on. Firestore holds the optional helper share; the profile vault is encrypted on the device (AES-GCM).

## How we built it
Vite + TypeScript + Preact, PWA with offline cache, three.js scene, Firebase AI Logic, App Check, Firestore, Anonymous auth. 92 unit tests plus Playwright end-to-end and axe accessibility checks. Native Android (Kotlin) and iOS (SwiftUI) projects share the same packs and are in the repo.

## Challenges
Making AI safe enough for emergencies: we limited it to choosing among verified options and added a validator and a fallback. Hybrid routing and graceful quota/offline fall-through took most of the time.

## Honest status
Hazard packs are marked "pending human verification"; no step is approved for real-world use yet, and AI stays off for unapproved packs by design. Native Android and iOS projects are included but have not been built on a device. Emergency numbers and Bangla text still need native review. Everpath is a planning aid, not an emergency service.

## What's next
Human review of every pack with official sources, device tests on Android and iOS, more hazards and languages.
