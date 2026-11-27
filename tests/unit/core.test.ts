import { describe, expect, it } from "vitest";
import cfg from "../../config/router.defaults.json";
import { toCloudTokens } from "../../src/core/anonymizer";
import { complexityScore } from "../../src/core/complexity";
import { stepExpiryState } from "../../src/core/expiry";
import { loadPack, PackError } from "../../src/core/pack-loader";
import { matchingTags, profileToTags, TAG_ALLOW_LIST } from "../../src/core/profile";
import { buildPrompt } from "../../src/core/prompt";
import { decideRoute } from "../../src/core/router";
import { buildBasePlan, planHealthy } from "../../src/core/rules-engine";
import { validateAiOutput } from "../../src/core/validator";
import { dictionaries, t } from "../../src/i18n";
import type { AlertSignal, RouterInputs } from "../../src/types";
import { approvedFlood, NOW, profileA, profileB, profileC } from "../fixtures/profiles";

const ids = (p: ReturnType<typeof buildBasePlan>) => p.steps.map((s) => s.stepId);
const variants = (p: ReturnType<typeof buildBasePlan>) => p.steps.map((s) => s.variantId);

describe("T01 profileToTags", () => {
  it("A and B contain expected tags", () => {
    expect(profileToTags(profileA())).toEqual(expect.arrayContaining(["Mobility_WheelchairManual", "Floor_2plus", "Alone_Yes", "Region_BD"]));
    expect(profileToTags(profileB())).toEqual(expect.arrayContaining(["Device_Ventilator", "Hearing_Deaf"]));
  });
  it("only allow-listed tags; no free text leaks", () => {
    const p = { ...profileB(), displayName: "Rahim", notes: "insulin 10u flat 4B", contacts: [{ name: "Karim", phone: "01712345678" }] };
    for (const tag of profileToTags(p)) expect(TAG_ALLOW_LIST as readonly string[]).toContain(tag);
    const joined = profileToTags(p).join(" ");
    for (const s of ["Rahim", "insulin", "4B", "Karim", "0171"]) expect(joined).not.toContain(s);
  });
  it("simple-language preference only affects local matching", () => {
    const p = { ...profileC(), prefs: { ...profileC().prefs, simpleLanguage: true } };
    expect(profileToTags(p)).not.toContain("Cognitive_SimpleLanguage");
    expect(matchingTags(p)).toContain("Cognitive_SimpleLanguage");
  });
});

describe("T02 complexityScore", () => {
  it("A=1 B=4 C=0", () => {
    expect(complexityScore(profileA())).toBe(1);
    expect(complexityScore(profileB())).toBe(4);
    expect(complexityScore(profileC())).toBe(0);
  });
  it("max case = 9; floor/alone/pets add nothing", () => {
    const p = {
      ...profileA(), needs: { mobility: "wheelchair-powered", vision: "blind", hearing: "deaf", speech: "none", cognitive: "needs-support-person" } as const,
      devices: [{ id: "1", type: "ventilator", backupPower: [] }, { id: "2", type: "oxygen", backupPower: [] }] as never,
    };
    expect(complexityScore(p)).toBe(9);
    expect(complexityScore({ ...profileC(), home: { floor: 5, liftAvailable: true, livesAlone: true, pets: true } })).toBe(0);
  });
});

describe("T03 buildBasePlan", () => {
  const pack = approvedFlood();
  it("profile A matches the SCHEMAS table", () => {
    const plan = buildBasePlan(matchingTags(profileA()), pack);
    expect(ids(plan)).toEqual(["follow-official-warnings", "tell-helper-early", "go-bag-medical", "move-up-or-to-shelter", "never-enter-floodwater"]);
    expect(variants(plan)).toEqual(["default", "alone", "default", "bd-shelter", "default"]);
  });
  it("profile B matches the SCHEMAS table", () => {
    const plan = buildBasePlan(matchingTags(profileB()), pack);
    expect(ids(plan)).toEqual(["follow-official-warnings", "tell-helper-early", "power-backup-devices", "go-bag-medical", "move-up-or-to-shelter", "never-enter-floodwater"]);
    expect(variants(plan)).toEqual(["deaf", "alone", "ventilator", "default", "bd-shelter", "default"]);
  });
  it("phase filter returns steps at or after the active phase", () => {
    const sig = { phase: "now" } as AlertSignal;
    expect(ids(buildBasePlan(matchingTags(profileA()), pack, sig))).toEqual(["never-enter-floodwater"]);
  });
  it("is deterministic", () => {
    const first = JSON.stringify(buildBasePlan(matchingTags(profileB()), pack));
    for (let i = 0; i < 100; i++) expect(JSON.stringify(buildBasePlan(matchingTags(profileB()), pack))).toBe(first);
  });
});

const base: RouterInputs = {
  online: true, nano: "unavailable", batterySaver: false, aiEnabledUser: true, aiEnabledRemote: true, cloudConsent: true,
  complexity: 1, packHealthy: true, validationFailures: 0, tokens: ["Mobility_WheelchairManual", "Hearing_Deaf"],
};
const route = (o: Partial<RouterInputs>) => decideRoute({ ...base, ...o }, cfg);

describe("T04 decideRoute (one case per row + boundaries + order)", () => {
  it.each([
    ["R0", { aiEnabledUser: false }, "RULES_ONLY"],
    ["R0", { aiEnabledRemote: false }, "RULES_ONLY"],
    ["R1", { packHealthy: false }, "RULES_ONLY"],
    ["R2", { batterySaver: true }, "RULES_ONLY"],
    ["R2", { battery: { level: 0.1, charging: false } }, "RULES_ONLY"],
    ["R3", { validationFailures: 2 }, "RULES_ONLY"],
    ["R4", { online: false, nano: "available" }, "ONLY_ON_DEVICE"],
    ["R5", { online: false }, "RULES_ONLY"],
    ["R6", { complexity: 4 }, "PREFER_IN_CLOUD"],
    ["R7", { complexity: 4, cloudConsent: false, nano: "available" }, "ONLY_ON_DEVICE"],
    ["R8", { complexity: 4, cloudConsent: false }, "RULES_ONLY"],
    ["R9", { nano: "available", rttMs: 2000 }, "ONLY_ON_DEVICE"],
    ["R9", { nano: "available", effectiveType: "2g" }, "ONLY_ON_DEVICE"],
    ["R10", { nano: "available" }, "PREFER_ON_DEVICE"],
    ["R11", {}, "ONLY_IN_CLOUD"],
    ["R12", { cloudConsent: false }, "RULES_ONLY"],
  ] as const)("%s", (ruleId, over, expected) => {
    const d = route(over as Partial<RouterInputs>);
    expect(d.ruleId).toBe(ruleId);
    expect(d.route).toBe(expected);
  });
  it("threshold boundary", () => {
    expect(route({ complexity: 2 }).ruleId).toBe("R11");
    expect(route({ complexity: 3 }).ruleId).toBe("R6");
  });
  it("first match wins: offline + low battery -> R2", () => {
    expect(route({ online: false, nano: "available", battery: { level: 0.05, charging: false } }).ruleId).toBe("R2");
  });
  it("reason strings are filled in", () => {
    expect(route({ complexity: 4 }).reason).toBe("Complex profile (score 4 ≥ 3): Mobility_WheelchairManual + Hearing_Deaf. Using larger cloud model.");
    expect(route({}).reason).toBe("On-device model unavailable (unavailable). Cloud fallback.");
  });
});

describe("T05 anonymizer + prompt", () => {
  it("never leaks local-only data", () => {
    const p = {
      ...profileB(), displayName: "Rahim", notes: "insulin 10u, flat 4B Road 7",
      contacts: [{ name: "Karim", phone: "01712345678" }],
      devices: [{ id: "d1", type: "ventilator" as const, label: "Philips-X900", supplierPhone: "0199", backupPower: [] }],
    };
    const tokens = toCloudTokens(p, "flood");
    const prompt = buildPrompt(tokens, buildBasePlan(matchingTags(p), approvedFlood()));
    for (const s of ["Rahim", "insulin", "4B", "Road", "Karim", "01712345678", "Philips", "0199"]) expect(prompt).not.toContain(s);
    expect(tokens).toContain("Hazard_Flood");
    expect(tokens).toContain("Device_Ventilator");
    expect(prompt).toContain("stepId=never-enter-floodwater");
  });
});

describe("T06 validateAiOutput", () => {
  const plan = buildBasePlan(matchingTags(profileB()), approvedFlood());
  const sel = (stepId: string, variantId = "default", reasonCode = "default") => ({ stepId, variantId, reasonCode });
  const goodSelections = plan.steps.map((s) => sel(s.stepId, s.variantId));
  const out = (selections: unknown[], extra: object = {}) => JSON.stringify({ selections, ...extra });
  const codes = (raw: string) => validateAiOutput(raw, plan).violations.map((v) => v.split(":")[0]);

  it("(a) not JSON -> V1", () => expect(codes("not json {")).toEqual(["V1"]));
  it("(b) unknown step -> V2", () => expect(codes(out([...goodSelections, sel("hide-in-basement")]))).toEqual(["V2"]));
  it("(c) ineligible variant -> V3", () => {
    const bad = goodSelections.map((s) => (s.stepId === "go-bag-medical" ? sel("go-bag-medical", "simple") : s));
    expect(codes(out(bad))).toEqual(["V3"]);
  });
  it("(d) mandatory step dropped -> V4", () => {
    expect(codes(out(goodSelections.filter((s) => s.stepId !== "never-enter-floodwater")))).toEqual(["V4"]);
  });
  it("(e) fixed-order step moved -> V5", () => {
    const moved = [goodSelections[goodSelections.length - 1]!, ...goodSelections.slice(0, -1)];
    expect(codes(out(moved))).toContain("V5");
  });
  it("(f) duplicate -> V6", () => expect(codes(out([...goodSelections, goodSelections[0]!]))).toEqual(["V6"]));
  it("(g) bad reason code -> V7", () => {
    const bad = goodSelections.map((s, i) => (i === 0 ? { ...s, reasonCode: "trust-me" } : s));
    expect(codes(out(bad))).toEqual(["V7"]);
  });
  it("(h) 500 selections -> V8", () => expect(codes(out(Array.from({ length: 500 }, () => goodSelections[0]!)))).toEqual(["V8"]));
  it("(i) valid output is accepted and variants merged", () => {
    const r = validateAiOutput(out(goodSelections, { explanationKeys: ["flood.move.why"] }), plan);
    expect(r.ok).toBe(true);
    expect(r.plan.steps.map((s) => s.stepId)).toEqual(plan.steps.map((s) => s.stepId));
  });
  it("rejection returns the base plan unchanged", () => {
    const r = validateAiOutput("nope", plan);
    expect(r.ok).toBe(false);
    expect(r.plan).toBe(plan);
  });
  it("an explanation key from outside the selected steps is rejected", () => {
    expect(codes(out(goodSelections, { explanationKeys: ["flood.invented.why"] }))).toEqual(["V7"]);
  });
});

describe("T07 safety override flow", async () => {
  const { runPlan } = await import("../../src/core/orchestrator");
  const env = { online: true, nano: "unavailable" as const, batterySaver: false, aiEnabledUser: true, aiEnabledRemote: true, validationFailures: 0, configSource: "local-default" as const };
  const bad = JSON.stringify({ selections: [{ stepId: "hide-in-basement", variantId: "default", reasonCode: "default" }] });

  it("unsafe output is rejected; displayed plan equals base; ledger records it", async () => {
    const p = { ...profileB(), consent: { cloudAi: true, analytics: false, decidedAt: "" } };
    const r = await runPlan({ profile: p, pack: approvedFlood(), signal: null, env, config: cfg, now: NOW,
      aiRun: async () => ({ json: bad, inferenceSource: "IN_CLOUD", latencyMs: 12 }) });
    expect(r.decision.ruleId).toBe("R6");
    expect(r.final).toBe(r.base);
    expect(r.notice).toBe("AI output rejected: V2, V4");
    expect(r.ledger.outcome).toBe("ai-rejected");
    expect(r.ledger.sentToCloud).toBe(true);
    expect(r.ledger.tokensSent).toContain("Device_Ventilator");
    expect(r.ledger.tokensSent.join(" ")).not.toMatch(/Rahim/);
    const again = await runPlan({ profile: p, pack: approvedFlood(), signal: null, env: { ...env, validationFailures: 2 }, config: cfg, now: NOW, aiRun: async () => { throw new Error("must not be called"); } });
    expect(again.decision.ruleId).toBe("R3");
  });
  it("AI error falls back to the verified plan", async () => {
    const p = { ...profileB(), consent: { cloudAi: true, analytics: false, decidedAt: "" } };
    const r = await runPlan({ profile: p, pack: approvedFlood(), signal: null, env, config: cfg, now: NOW, aiRun: async () => { throw new Error("timeout"); } });
    expect(r.final).toBe(r.base);
    expect(r.ledger.outcome).toBe("ai-error");
    expect(r.notice).toContain("AI unavailable (timeout)");
  });
  it("on-device runs send nothing to the cloud", async () => {
    const r = await runPlan({ profile: profileA(), pack: approvedFlood(), signal: null, env: { ...env, nano: "available" }, config: cfg, now: NOW,
      aiRun: async (_m, _p, _s) => ({ json: JSON.stringify({ selections: [] }), inferenceSource: "ON_DEVICE", latencyMs: 5 }) });
    expect(r.ledger.sentToCloud).toBe(false);
    expect(r.ledger.tokensSent).toEqual([]);
  });
});

describe("T09 expiry / review", () => {
  it("expired / expiring / valid", () => {
    expect(stepExpiryState({ expiresOn: "2026-11-22" }, NOW)).toBe("expired");
    expect(stepExpiryState({ expiresOn: "2026-12-13" }, NOW)).toBe("expiring");
    expect(stepExpiryState({ expiresOn: "2027-05-23" }, NOW)).toBe("valid");
  });
  it("pending-verification pack is unhealthy -> R1; approved is healthy", () => {
    const pending = loadPack(JSON.parse(JSON.stringify(approvedFlood())));
    pending.steps[0]!.reviewStatus = "pending-verification";
    expect(planHealthy(buildBasePlan(matchingTags(profileA()), pending), NOW)).toBe(false);
    expect(planHealthy(buildBasePlan(matchingTags(profileA()), approvedFlood()), NOW)).toBe(true);
  });
  it("one expired step makes the plan unhealthy", () => {
    const p = approvedFlood();
    p.steps[0]!.expiresOn = "2026-11-22";
    expect(planHealthy(buildBasePlan(matchingTags(profileA()), p), NOW)).toBe(false);
  });
});

describe("pack loader", () => {
  it("rejects invalid packs with a readable message", () => {
    expect(() => loadPack({ id: "x" })).toThrow(PackError);
    const p = JSON.parse(JSON.stringify(approvedFlood()));
    p.steps[0].sourceIds = ["nope"];
    expect(() => loadPack(p)).toThrow(/unknown source/);
  });
});

describe("T12 i18n completeness", () => {
  it("every key exists in every listed language; fallback never blank", () => {
    const pack = approvedFlood();
    const keys = [pack.title.textKey, pack.disclaimerKey, ...pack.steps.flatMap((s) => [...s.variants.map((v) => v.textKey), ...(s.explanationKeys ?? [])])];
    for (const lang of pack.languages) for (const k of keys) expect(t(k, lang).trim(), `${lang}:${k}`).not.toBe("");
    for (const lang of pack.languages) for (const k of keys) expect(dictionaries[lang]?.[k], `${lang}:${k}`).toBeTruthy();
    expect(t("flood.no-water.default", "de")).toBe(dictionaries.en!["flood.no-water.default"]);
    expect(t("totally.unknown.key", "bn")).toBe("totally.unknown.key");
  });
});
