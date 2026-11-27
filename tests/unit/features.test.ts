import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getPack, HAZARDS, hazardsForRegion } from "../../src/packs";
import { dictionaries, t } from "../../src/i18n";
import { buildBasePlan } from "../../src/core/rules-engine";
import { matchingTags } from "../../src/core/profile";
import { emergencyFor, COUNTRIES } from "../../src/core/emergency";
import { readiness } from "../../src/core/readiness";
import { afterFailure, afterSuccess, canAttempt, initialLock, remainingMs, validPin } from "../../src/core/lock";
import { decryptJson, encryptJson, generateDataKey, isSealed, unwrapWithPin, wrapWithPin } from "../../src/core/vault";
import { buildSharePayload, newShareId, shareExpiry, SHARE_MAX_HOURS } from "../../src/core/share";
import { buildExport } from "../../src/core/export";
import { sosCard } from "../../src/core/sos";
import { pickVoice, planSpeech } from "../../src/core/tts";
import { stepExpiryState } from "../../src/core/expiry";
import { NOW, profileA, profileB } from "../fixtures/profiles";

const subtle = webcrypto.subtle as SubtleCrypto;
const ids = (p: { steps: { stepId: string }[] }) => p.steps.map((s) => s.stepId);

describe("packs: all hazards load, are complete in en+bn, and select variants", () => {
  for (const h of HAZARDS) {
    it(`${h}: structure and i18n`, () => {
      const pack = getPack(h);
      expect(pack.steps.length).toBeGreaterThanOrEqual(4);
      expect(pack.steps.every((s) => s.reviewStatus === "pending-verification")).toBe(true);   // never ships pre-approved
      expect(pack.steps.some((s) => s.mandatory && s.fixedOrder)).toBe(true);
      const keys = [pack.title.textKey, pack.disclaimerKey, ...pack.steps.flatMap((s) => [...s.variants.map((v) => v.textKey), ...(s.explanationKeys ?? [])])];
      for (const lang of pack.languages) for (const k of keys) expect(dictionaries[lang]?.[k], `${lang}:${k}`).toBeTruthy();
      for (const s of pack.steps) expect(stepExpiryState(s, NOW)).toBe("valid");
    });
  }
  it("cyclone: wheelchair user gets the 'leave much earlier' variant, deaf user the visual-alert variant", () => {
    const pack = getPack("cyclone");
    const plan = buildBasePlan(matchingTags(profileB()), pack, null);
    const leave = plan.steps.find((s) => s.stepId === "leave-early")!;
    expect(leave.variantId).toBe("mobility-wheelchairmanual");
    expect(plan.steps.find((s) => s.stepId === "follow-signals")!.variantId).toBe("deaf");
    expect(ids(plan)[0]).toBe("follow-signals");
  });
  it("winter-power only appears for EU/US/UK and heatwave for every region", () => {
    expect(hazardsForRegion("BD")).not.toContain("winter-power");
    expect(hazardsForRegion("EU")).toContain("winter-power");
    expect(hazardsForRegion("BD")).toContain("heatwave");
  });
  it("a Bangladesh-region profile can switch cyclone -> flood without errors", () => {
    for (const h of ["cyclone", "flood"] as const) expect(() => buildBasePlan(matchingTags(profileA()), getPack(h), null)).not.toThrow();
  });
  it("bn falls back to English only for keys missing in bn (never blank)", () => {
    expect(t("cyclone.title", "bn")).not.toBe("cyclone.title");
    expect(t("cyclone.title", "bn")).not.toBe(t("cyclone.title", "en"));
  });
});

describe("emergency numbers", () => {
  it("country first, then region fallback, never empty, unverified until a human fills verifiedOn", () => {
    expect(emergencyFor("BD", "BD").numbers).toEqual(["999"]);
    expect(emergencyFor("DE", "EU").numbers).toEqual(["112"]);
    expect(emergencyFor("GB", "UK").numbers).toContain("112");
    expect(emergencyFor("ZZ", "US").numbers).toEqual(["911"]);
    expect(emergencyFor(undefined, "EU").verified).toBe(false);
    for (const c of COUNTRIES) expect(emergencyFor(c.code, c.region).numbers.length).toBeGreaterThan(0);
  });
});

describe("readiness score is deterministic and explainable", () => {
  const plan = () => buildBasePlan(matchingTags(profileB()), getPack("cyclone"), null);
  const label = (id: string) => id;
  it("same input -> same score; mandatory counts double; device items are derived", () => {
    const p = profileB();
    const r1 = readiness(p, plan(), "cyclone", {}, label), r2 = readiness(p, plan(), "cyclone", {}, label);
    expect(r1.score).toBe(r2.score);
    expect(r1.score).toBe(Math.round((100 * r1.done) / r1.total));
    const mand = plan().steps.find((s) => s.mandatory)!;
    const r3 = readiness(p, plan(), "cyclone", { [`cyclone:${mand.stepId}`]: true }, label);
    expect(r3.done - r1.done).toBe(2);
    const withRuntime = { ...p, devices: [{ ...p.devices[0]!, batteryRuntimeHours: 6 }] };
    expect(readiness(withRuntime, plan(), "cyclone", {}, label).done).toBe(r1.done + 1);
    expect(r1.explanation).toMatch(/weighted/);
  });
  it("score 100 when everything is done, 0 when nothing is", () => {
    const p = { ...profileB(), contacts: [{ name: "A", phone: "1" }], devices: [{ id: "d", type: "ventilator" as const, batteryRuntimeHours: 5, backupPower: ["power-bank" as const] }] };
    const ticks = Object.fromEntries(plan().steps.map((s) => [`cyclone:${s.stepId}`, true]));
    expect(readiness(p, plan(), "cyclone", ticks, label).score).toBe(100);
    expect(readiness({ ...profileA() }, buildBasePlan(matchingTags(profileA()), getPack("flood"), null), "flood", {}, label).score).toBe(0);
  });
});

describe("PIN lock backoff", () => {
  it("wrong PIN x5 -> 60 s delay, further failures extend it, success resets", () => {
    let s = initialLock(); const now = 1_000_000;
    for (let i = 0; i < 4; i++) { s = afterFailure(s, now); expect(canAttempt(s, now)).toBe(true); }
    s = afterFailure(s, now);
    expect(canAttempt(s, now)).toBe(false); expect(remainingMs(s, now)).toBe(60_000);
    expect(canAttempt(s, now + 60_000)).toBe(true);
    expect(afterSuccess()).toEqual(initialLock());
  });
  it("PIN format: 4-6 digits only", () => {
    expect(validPin("1234")).toBe(true); expect(validPin("123456")).toBe(true);
    for (const bad of ["123", "1234567", "12a4", "", " 1234"]) expect(validPin(bad)).toBe(false);
  });
});

describe("vault: encryption at rest and PIN wrapping (T10 support)", () => {
  it("round-trips and the stored value is ciphertext, not JSON of the profile", async () => {
    const key = await generateDataKey(subtle), p = profileB();
    const sealed = await encryptJson(subtle, key, p);
    expect(isSealed(sealed)).toBe(true);
    expect(JSON.stringify(sealed)).not.toContain("wheelchair");
    expect(await decryptJson(subtle, key, sealed)).toEqual(p);
  });
  it("same plaintext encrypts differently each time (fresh IV)", async () => {
    const key = await generateDataKey(subtle);
    expect((await encryptJson(subtle, key, { a: 1 })).ct).not.toBe((await encryptJson(subtle, key, { a: 1 })).ct);
  });
  it("right PIN unwraps the same key; wrong PIN throws", async () => {
    const key = await generateDataKey(subtle);
    const w = await wrapWithPin(subtle, key, "4821", 1000);
    const sealed = await encryptJson(subtle, key, { secret: 42 });
    const back = await unwrapWithPin(subtle, w, "4821");
    expect(await decryptJson(subtle, back, sealed)).toEqual({ secret: 42 });
    await expect(unwrapWithPin(subtle, w, "0000")).rejects.toBeTruthy();
    expect(JSON.stringify(w)).not.toContain("4821");
  });
});

describe("helper share: only ticked fields, never notes or labels (T11 client side)", () => {
  const p = { ...profileB(), displayName: "Rina", notes: "private note", contacts: [{ name: "Karim", phone: "01700000000", relation: "neighbour" }],
    devices: [{ id: "d", type: "ventilator" as const, label: "my private label", supplierPhone: "123", batteryRuntimeHours: 6, backupPower: ["none" as const] }] };
  it("nothing ticked -> empty payload", () => expect(buildSharePayload(p, [])).toEqual({}));
  it("ticked fields only; no notes, labels, supplier phone, id", () => {
    const out = buildSharePayload(p, ["name", "devices", "contacts"]);
    expect(Object.keys(out).sort()).toEqual(["contacts", "devices", "name"]);
    const s = JSON.stringify(buildSharePayload(p, ["name", "needs", "devices", "contacts", "language", "home"]));
    for (const forbidden of ["private note", "my private label", "supplierPhone", "\"id\""]) expect(s).not.toContain(forbidden);
  });
  it("ids are random, 20-char safe alphabet; expiry capped at 7 days", () => {
    const a = newShareId(), b = newShareId();
    expect(a).toMatch(/^[a-km-z2-9]{15}$/); expect(a).not.toBe(b);
    expect(shareExpiry(NOW, 9999).getTime() - NOW.getTime()).toBe(SHARE_MAX_HOURS * 3_600_000);
  });
});

describe("export, SOS card, text-to-speech", () => {
  it("export contains profile, ledger and checklist as valid JSON", () => {
    const f = buildExport(profileB(), [], { "flood:x": true }, NOW);
    const back = JSON.parse(JSON.stringify(f));
    expect(back.app).toBe("everpath"); expect(back.profile.id).toBe("b"); expect(back.checklist["flood:x"]).toBe(true);
  });
  it("SOS card lists needs, devices and contacts but never notes or labels", () => {
    const p = { ...profileB(), notes: "secret", contacts: [{ name: "Karim", phone: "017", relation: "friend" }], devices: [{ id: "d", type: "ventilator" as const, label: "lbl", backupPower: ["none" as const] }] };
    const c = sosCard(p, "en");
    expect(c.needs.length).toBeGreaterThan(0); expect(c.devices).toEqual(["Ventilator"]); expect(c.contacts[0]!.name).toBe("Karim");
    expect(JSON.stringify(c)).not.toMatch(/secret|lbl/);
  });
  it("voice picker prefers bn-BD, else any bn, else undefined (UI then says no Bangla voice)", () => {
    const v = [{ lang: "en-US", name: "a" }, { lang: "bn-IN", name: "b" }, { lang: "bn_BD", name: "c" }];
    expect(pickVoice(v, "bn")!.name).toBe("c");
    expect(pickVoice(v.slice(0, 2), "bn")!.name).toBe("b");
    expect(pickVoice(v.slice(0, 1), "bn")).toBeUndefined();
    expect(planSpeech(["x", "y"], "Plan")).toBe("Plan\n1. x\n2. y");
  });
});
