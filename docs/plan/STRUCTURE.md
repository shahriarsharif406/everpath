# Everpath — Repository Structure

Stack: Vite + TypeScript (strict) + Preact + Vitest + `vite-plugin-pwa` (Workbox) + Firebase JS SDK modular (≥ 12.5.0 required for `inferenceSource`; pin the version you install in `package.json`).
Small deps only: `preact`, `@preact/signals`, `firebase`, `idb-keyval`, `lucide-preact`, `ajv` (pack schema check). Dev: `vitest`, `@vitest/coverage-v8`, `fake-indexeddb`, `eslint`, `prettier`, `vite-plugin-pwa`, `@axe-core/cli` (optional).

```
everpath/
├── LICENSE                         Apache-2.0 full text
├── NOTICE                          Apache NOTICE + font/icon licences (OFL, MIT)
├── README.md                       Overview, setup, architecture, router table, privacy/safety policy, sources, limitations
├── .gitignore                      node_modules, dist, .env*, !.env.example, .firebase/, *.log
├── .env.example                    All VITE_FIREBASE_* keys + VITE_RECAPTCHA_SITE_KEY + VITE_APPCHECK_DEBUG, every value EMPTY
├── package.json                    Scripts: dev, build, preview, test, test:watch, lint, contrast, check-secrets, deploy
├── tsconfig.json                   strict: true, jsx: react-jsx, jsxImportSource: preact
├── vite.config.ts                  Preact preset + VitePWA (manifest, precache globs incl. packs/i18n/fonts)
├── vitest.config.ts                jsdom env, setup file, coverage thresholds core/ ≥ 90%
├── firebase.json                   Hosting (dist, SPA rewrite, cache headers), Firestore rules path
├── .firebaserc                     Project alias (ID filled by human; not secret)
├── firestore.rules                 /shares/{id}: create by auth owner, get if not expired, no list, owner delete
├── firestore.indexes.json          Empty
│
├── public/
│   ├── icons/                      PWA icons 192/512 + maskable (lantern mark)
│   ├── fonts/                      Fraunces, AtkinsonHyperlegibleNext, NotoSansBengali (woff2, self-hosted)
│   └── robots.txt                  Allow all
│
├── config/
│   └── router.defaults.json        Local verified fallback for Remote Config keys (PLAN §5)
│
├── scripts/
│   ├── contrast-check.ts           Asserts token colour pairs meet WCAG ratios; fails CI if not
│   ├── check-secrets.sh            Greps staged files for keys/debug tokens; run before push
│   └── pack-hash.ts                Computes sha256 of each pack and writes packs/manifest.json
│
├── src/
│   ├── main.tsx                    Bootstraps app, registers SW, inits Firebase lazily
│   ├── app.tsx                     Shell: header (Model pill), hash router, bottom nav, lock gate
│   │
│   ├── types/
│   │   └── index.ts                Interfaces from SCHEMAS.md (single source of truth)
│   │
│   ├── core/                       PURE logic, no DOM, no Firebase; 100% unit-tested
│   │   ├── profile.ts              Defaults, profileToTags()
│   │   ├── complexity.ts           complexityScore()
│   │   ├── rules-engine.ts         buildBasePlan()
│   │   ├── router.ts               decideRoute() — PLAN §5 table
│   │   ├── validator.ts            validateAiOutput() — V1–V8 (+V9–V11 if Explain box)
│   │   ├── anonymizer.ts           toCloudTokens() allow-list
│   │   ├── prompt.ts               buildPrompt(), buildResponseSchema()
│   │   ├── readiness.ts            readinessScore()
│   │   ├── expiry.ts               stepExpiryState(now) → valid | expiring | expired
│   │   └── pack-loader.ts          parse + ajv-validate + hash check
│   │
│   ├── ai/
│   │   ├── firebase.ts             initializeApp, App Check, Auth, Remote Config
│   │   ├── hybrid-client.ts        getModel(mode) cache, runRefinement(), timeout
│   │   └── model-status.ts         NanoStatus signal, availability poll, startDownload()
│   │
│   ├── services/
│   │   ├── storage.ts              idb-keyval wrapper + AES-GCM encrypt/decrypt
│   │   ├── crypto.ts               PBKDF2 key from PIN; non-extractable default key
│   │   ├── ledger.ts               PrivacyLedgerEntry append/list/clear
│   │   ├── env-signals.ts          online, connection, battery (feature-detected)
│   │   ├── alerts.ts               Test-mode AlertSignal create/clear
│   │   ├── share.ts                Firestore SOS share create/delete
│   │   ├── export.ts               JSON export, delete-all
│   │   ├── analytics.ts            Opt-in Firebase Analytics wrapper (no-op until consent)
│   │   ├── tts.ts                  speechSynthesis wrapper, voice by lang
│   │   └── haptics.ts              navigator.vibrate patterns (no-op if missing)
│   │
│   ├── packs/
│   │   ├── manifest.json           Pack list: id, version, sha256, file
│   │   ├── pack.schema.json        JSON Schema for HazardPack (ajv)
│   │   ├── flood.v1.json           Flood (BD + EU), deepest pack
│   │   ├── cyclone.v1.json         Cyclone/hurricane (BD CPP, US)
│   │   ├── winter-power.v1.json    Winter storm + power outage (EU/US) — Layer 2
│   │   └── heatwave.v1.json        Short heatwave pack — Layer 2
│   │
│   ├── i18n/
│   │   ├── index.ts                t(key, lang) with English fallback
│   │   ├── ui.en.json              UI strings
│   │   ├── ui.bn.json              UI strings (Bangla)
│   │   └── packs/                  {packId}.{lang}.json step texts (en, bn; de/nl only if time)
│   │
│   ├── data/
│   │   └── emergency-numbers.json  Country → numbers, source, verifiedOn
│   │
│   ├── ui/
│   │   ├── screens/                Welcome, Wizard, Home, Emergency, Plan, StepDetail, Timeline,
│   │   │                           RouterInspector, PrivacyLedger, TestMode, SosCard, Devices,
│   │   │                           Settings, Sources, Lock (one .tsx each)
│   │   ├── components/             PathLine, StepCard, SourceChip, ExpiryBadge, RouteBadge,
│   │   │                           ModelPill, ModelSheet, BigAction, OfficialBanner, EmergencyNumber,
│   │   │                           Toggle, Stepper (one .tsx each)
│   │   └── router.ts               Tiny hash router; focus management on navigate
│   │
│   └── styles/
│       ├── tokens.css              PLAN §9 tokens as CSS custom properties, 3 themes
│       ├── base.css                Reset, typography, focus rings, reduced-motion
│       └── print.css               PDF/print layout
│
├── tests/
│   ├── setup.ts                    fake-indexeddb, matchMedia stub
│   ├── fixtures/                   profiles A/B/C, unsafe-ai-outputs.json, expired-pack.json
│   ├── unit/                       T01–T07, T09, T12 (*.test.ts)
│   └── manual/                     T08, T10, T11, T13, T14 checklists (*.md)
│
└── docs/
    ├── architecture.md             Diagram + module table (copy of PLAN §3–4)
    ├── privacy-safety.md           Invariants S1–S11, data inventory, what goes to cloud
    ├── sources.md                  Every SourceRef with verification status
    ├── a11y-report.md              Self-test results (Lighthouse, axe, keyboard, screen reader)
    └── demo-script.md              3-minute script + shot list
```

Rules for the implementer:
- `src/core/**` must not import from `ai/`, `services/`, `ui/` or `firebase`.
- Only `ai/hybrid-client.ts` calls `generateContent`. Only `core/anonymizer.ts` decides what enters a prompt.
- No new dependency without adding one line of justification to README "Dependencies".
