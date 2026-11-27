# Plan → implementation traceability (audited Nov 27, 2026)
Legend: DONE = in code and covered by a test or E2E check. CODE = in code, needs a real-service run. HUMAN = only the owner can do it. Design note: the visual direction changed from "Lantern" (PLAN §9) to the vivid 3D "Sunrise Trail" on the owner's request; layout is now sidebar + header bar + footer on desktop and a bottom bar on mobile.

| ID | Item | Status | Evidence / what is missing |
|---|---|---|---|
| D1-01 | Scaffold, Vitest, LICENSE, .gitignore, .env.example | DONE | Prettier/editorconfig + CI added; ESLint deliberately not added |
| D1-02 | Firebase init + App Check (reCAPTCHA v3, debug token only in DEV) | CODE | needs Firebase project + site key (T14) |
| D1-03 | Cloud call with source + latency | CODE | Settings → "AI connection test" |
| D1-04 | Guarded LanguageModel.availability | DONE | unit-safe; `public/nano-check.html` standalone probe |
| D1-05 | Anonymous Auth | CODE | needs Firebase |
| D2-01..08 | types, profile, complexity, rules, router, anonymizer, validator, pack loader | DONE | T01–T07, T09, T12 (73 tests) |
| D3-01 | Tokens, self-hosted fonts, contrast | DONE | fonts self-hosted; contrast checked by axe + Lighthouse a11y 100, no custom script |
| D3-02 | Hash router, shell, focus to h1 | DONE | E2E |
| D3-03 | Wizard: region/language, needs, devices+home, contacts+consent | DONE | contact entry added to the consent step; more contacts in Me |
| D3-04 | Plan screen fields | DONE | E2E |
| D3-05 | Emergency home, buttons ≥ 72 px, offline | DONE | E2E (T08) |
| D3-06 | Emergency numbers + country | DONE | numbers are TODO-verify (HUMAN: confirm and fill verifiedOn) |
| D4-01 | Prompt snapshot has no free text | DONE | T05 |
| D4-02 | Router → client → validator → merge | DONE (mock) / CODE (real) | T07; real run needs Firebase |
| D4-03 | Model status pill + Download model | DONE | pill in sidebar; states ready / not available / downloading % |
| D4-04 | Inspector + ledger | DONE | How it works screen |
| D4-05 | PWA + offline | DONE | E2E offline (service worker precache) |
| D4-06 | Test-mode panel, signal, unsafe injection | DONE | E2E |
| D4-07 | Cyclone pack | DONE | content HUMAN-verify |
| D5-01 | Contrast, text 125/150/200, simple language, reduced motion | DONE | simple language selects `Cognitive_SimpleLanguage` variants |
| D5-02 | TTS + haptics | DONE | "No Bangla voice" message; real voices HUMAN-test |
| D5-03 | Battery saver (manual + R2) | DONE | E2E T16 |
| D5-04 | PIN lock, emergency/SOS while locked | DONE | E2E + unit |
| D5-05 | Export + delete all | DONE | E2E T10 (Firestore share deletion CODE) |
| D5-06 | On-device proof session | HUMAN | tester package prepared |
| D6-01 | Device manager | DONE | no computed values |
| D6-02 | Timeline phases + filter | DONE | |
| D6-03 | Versioning + expiry banner | DONE | T09 |
| D6-04 | Readiness score | DONE | unit |
| D6-05 | Print/PDF | DONE | print stylesheet; paper output HUMAN-check |
| D6-06 | Winter pack, region switch | DONE | |
| D7-01 | SOS card | DONE | |
| D7-02 | Helper share (Google link, Firestore, rules) | CODE | rules not run in emulator (T11) |
| D7-03 | Bangla for flood + cyclone | DONE | T12 passes; native review HUMAN |
| D7-04 | Encryption at rest | DONE | unit |
| D7-05 | Heatwave pack | DONE | |
| D7-06 | Opt-in analytics | DONE (gate) / CODE | unit proves no load before consent |
| D8-01 | T01–T12 green | DONE | 73 tests |
| D8-02 | Lighthouse + axe + keyboard + SR | PARTLY | axe 0 serious; Lighthouse a11y 100, best-practices 100, performance 51 in headless software rendering (3D scene); NVDA/TalkBack HUMAN |
| D8-03 | Empty states, skeletons | DONE | |
| D8-04 | README | DONE | |
| D8-05 | Deploy to Firebase Hosting | HUMAN | |
| D9-* | Clips, video, Devpost | HUMAN / later | |
| T13 | Real hybrid inference | HUMAN | needs Firebase + Nano machine |
| T14 | App Check | HUMAN | needs deployed URL |
| T15 | Accessibility | PARTLY | see D8-02 |
| T17 | Secrets hygiene | DONE | `npm run check-secrets` |
