# Gap analysis vs. judging (Nov 27, 2026 evening; deadline Dec 1 04:00 GMT+6)

## Verified facts (source -> finding)
1. firebasehybridaihackathon.devpost.com (overview): 4 equal criteria. Technological Implementation = built well AND uses hybrid *effectively*. Design = complete coherent product, not a proof of concept. Impact = credible, specific problem + real audience. Quality of Idea = AI Logic use is creative and NON-OBVIOUS + team understands the problem space. Multi-platform gets strong Grand Prize consideration; hosted test URL strongly encouraged. One judge listed. 5,680 participants; gallery not yet public.
2. /rules: ties broken by criterion order (Technological Implementation first). Judging may use AI-driven analysis and may rely on text/video alone. Project must be free for judges to test until Dec 10-16. Debug App Check tokens accepted. Repo must show AI Logic imported AND called at runtime. Rules say nothing on AI voiceover (forum thread asks; no answer visible) -> disclose it in the description.
3. Firebase hybrid docs (read in Chrome): on-device supports single-turn text, TEXT+IMAGE (JPEG/PNG, 9216-token cap), JSON/enum structured output, streaming. NOT on device: chat, tools, audio/video/PDF, URL files. Needs Chrome Desktop 139+, flag chrome://flags/#prompt-api-for-gemini-nano-multimodal-input. Default cloud model gemini-3.5-flash-lite (matches ours). App Check enforced for all projects since Nov 2, 2026. AI Monitoring does not show on-device calls. Gemini 2.5 models are being routed away on Dec 1 (we do not use them).
4. Chrome Built-in AI Challenge 2025 winners (developer.chrome.com/blog/ai-challenge-winners-2025): "Best hybrid" went to Trail, an offline trail companion; stated bar = "a clear reason why the submission benefits from hybrid" + significant need. Separate "Best multimodal" award existed (image/audio input). AAC Board AI (accessibility, offline) won Most Helpful. => Offline + accessibility + clear hybrid reason is a proven winning shape. Multimodal is valued by the same Google team.
5. Competitors (App Store/dev.to/arXiv search): many offline "survival chat" apps (Gridsend, OffGrid AI, Prepper AI, Flood Ready Yala, TerraGuide, Gemma-based first-aid apps). All are free-text chat or knowledge-base RAG. None found that (a) is personalised to disability/medical-device needs, (b) restricts AI to a validated selector over verified steps, (c) uses hybrid routing with a visible ledger. Not proof of uniqueness.

## Where Everpath is weak against the 4 criteria
| Criterion | Weak point | Evidence |
|---|---|---|
| Quality of Idea ("non-obvious") | AI only picks IDs; judges may read it as thin AI. No multimodal. | rules text; 2025 multimodal award |
| Tech Implementation | Real Firebase + real Nano output never run; hosted URL missing | our own traceability (T13/T14 HUMAN) |
| Design | Remaining screens not re-checked in new 3D shell; strong otherwise | this session |
| Impact | Pack steps/sources are TODO-verify; emergency numbers unverified; stats not yet cited in text | docs/TRACEABILITY.md |
| Demo/judge access | Free-tier quota could run out while judges test | rules (free, unrestricted testing until Dec 16) |

## Ranked additions (effort for me / risk / why)
1. **Home photo check, on-device first (multimodal).** User photographs a room/entrance; Nano returns ONLY enum tags from a fixed list (narrow doorway, step at entrance, clutter in path, loose rug, heavy items up high, glass near bed...). Tags add verified template steps; user confirms each tag. Photo never leaves the device in ON_DEVICE mode; cloud fallback only after a per-photo consent line. ~1 day. Risk: Nano image quality unknown -> must be tested on brother's laptop; fallback = manual checklist. Hits Idea (non-obvious), Tech (multimodal hybrid), Impact (privacy reason for on-device). BEST.
2. **Warning-message reader.** Paste or scan the official alert text you received (SMS/radio transcript) -> enum {hazard, phase, signal level}. Works offline on device exactly when needed; official text has no PII so cloud fallback is fine. User confirms before the plan changes; AI may not lower severity on its own. ~0.5 day. Risk: misclassification -> confirmation step + deterministic regex pre-check. Gives a very clear "why hybrid" story (offline at the moment of need).
3. **Source-verified packs.** Replace every TODO-verify with a real official source (WHO, Red Cross, CPP, FEMA/Ready, GFDRR), show source + date per step, prepare a one-page review sheet for a human expert. I can research this now; only a human can mark steps `approved`. ~0.5 day. Hits Impact/credibility and unlocks AI without the demo override.
4. **Hosted URL + quota guard.** Firebase Hosting, App Check, per-session call cap, graceful fall-through to the verified plan with a visible message. User part: deploy. My part: code + guide. ~0.25 day.
5. **Impact text with cited numbers** (CDC 26% vs 15% evacuation gap etc.) in the Devpost description. After 3.
6. Finish visual QA of Plan/Me/Settings/SOS in the new shell. ~0.25 day.

## Considered and rejected
- Free-text chat with the model: contradicts our safety design; 2025 winners did not need it.
- Paraphrase/"explain simply" generation: new free text on a safety screen; Nano has no Bangla; negation errors. Skip unless time remains.
- Android/iOS builds: not achievable in 2.5 days; target Best Web/Chrome ($3k) + overall, say so honestly.
- Audio/voice input to the model: not supported on-device.

## Score impact (judgement, not evidence)
Idea 3.5 -> 4.5 and Tech 3.5 -> 4 with items 1-2 (if they work on real Nano); Impact 4 -> 4.5 with items 3 and 5. All conditional on a real on-device test.
