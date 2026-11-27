# Everpath research summary (Nov 26, 2026)

Time-box: ~4.7 days left, so stages 1-3 deep, 4-6 short.

## 1. Rules (official page read via Chrome: firebasehybridaihackathon.devpost.com/rules)
| Type | Requirement |
|---|---|
| Mandatory | Firebase AI Logic used at runtime in code (imported + called); public repo with open-source licence visible in About; <=3 min public YouTube demo (English/subtitles); text description (how AI Logic is used, features, value); working project link or build; App Check (debug tokens accepted); at least one platform Web/Android/iOS |
| Mandatory | Project new, or significantly updated after Nov 11; disclose pre-existing code; summary of what was built in period |
| Mandatory | No production API keys / PII in repo |
| Scoring | Stage 1 pass/fail baseline. Stage 2: four equal criteria, 1-5 each, averaged: Technological Implementation, Design, Potential Impact, Quality of Idea |
| Prizes | Grand $10k, 1st runner-up $7k, 2nd $4k, Best iOS/Android/Web-Chrome $3k each |
| Timing | Ends Nov 30 2:00 PM PT = Dec 1 04:00 GMT+6; winners ~Dec 21 |
| Notes | Judges may score from text/video alone; AI-driven analysis may be used; multi-platform preferred; multiple submissions allowed if distinct |
| Eligibility risk | Bangladesh not excluded. Rule 3 makes people employed by a government agency ineligible where sponsor sees a real or apparent conflict of interest (sponsor's sole discretion). USER MUST CHECK own situation / ask support@devpost.com |

## 2. Technology (Chrome Prompt API)
- Desktop only, not Android/iOS Chrome. 22 GB free disk, 16 GB RAM + 4 cores or >4 GB VRAM.
- From Chrome 149 on-device text languages: English, Spanish, Japanese, German, French. No Bangla -> our verified-template design is correct.
- App Check auto-enforced for AI Logic since early July 2026 (resolves earlier date question).
- Rules mention "Gemini Nano 4": TODO-verify exact Firebase wording; hardware rules unchanged.

## 3. Problem evidence
- CDC (June 2024): adults with disabilities more often have nowhere to go in evacuation (26% vs 15%) and cost concerns (20% vs 14%).
- Studies: preparedness gaps; personal-assistant involvement and prior experience raise preparedness (AJDM 2013, n=253).
- Qualitative study (66 people): few have documented instructions or evacuation routes; people ask for disability-specific tools.
- EU: GFDRR advisory guidelines + toolkit (personal plan template, emergency card) exist, so official content to build on.

## 4. Competitors (short)
- Existing: Wisconsin CPD planning app (fillable forms), EmberApp (bushfire, Australia, plain English), EVADE (help requests), GFDRR toolkit + chatbot, Alertswiss etc. (earlier research).
- Hackathon peers on GitHub: HybridNotes (x2), CubiSlot 3D, SignalGlass: generic or other niches. No exact emergency+disability+hybrid entry found in a quick search (NOT proof of uniqueness).
- Last year's Chrome challenge winners included accessibility apps (AAC Board AI, Nutshell) and criteria stressed "clear reason why hybrid benefits".

## 5-6. Stress test (why it could lose)
1. AI emits only IDs -> judges may see little AI. Mitigation: show router, ledger, validator rejection; optional English explanation box.
2. No on-device footage -> hybrid claim weak. Need one supported machine.
3. Unverified pack content -> AI disabled by rule R1; must verify steps before demo.
4. Scope vs 4.7 days: UI, PWA, Firebase still unbuilt.
5. Safety/liability perception: keep "aid, not replacement" banner.

## 7. Score (my judgement, not evidence)
Criteria alignment 21/25, impact 15/15-20 band high, innovation 14/20, technical depth 13/20, demo 7/10, feasibility 6/10 => ~76/100 if on-device clip is recorded; ~68 without. Verdict: keep Everpath, conditional on (a) supported device by Nov 28, (b) eligibility check, (c) freeze scope.
