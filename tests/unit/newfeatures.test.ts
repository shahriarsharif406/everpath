import { describe, expect, it } from "vitest";
import { HOME_TAGS, decideHomeRoute, validateHomeCheck, buildHomePrompt, homeJsonSchema } from "../../src/core/homecheck";
import { decideAlertRoute, phaseFromReading, redactForCloud, ruleReadAlert, suggestFromReading, validateAlertReading, buildAlertPrompt } from "../../src/core/alertreader";
import { TAG_ALLOW_LIST } from "../../src/core/profile";

describe("home photo check", () => {
  it("accepts only closed-list tags and dedupes", () => {
    const r = validateHomeCheck('{"photo_clear":true,"tags":["Home_LooseRug","Home_LooseRug","Home_NarrowDoor"]}');
    expect(r).toEqual({ ok: true, tags: ["Home_LooseRug", "Home_NarrowDoor"], photoClear: true });
  });
  it("rejects the whole output if any tag is outside the list", () => {
    expect(validateHomeCheck('{"photo_clear":true,"tags":["Home_LooseRug","Call_me_now"]}')).toEqual({ ok: false, reason: "unknown-tag" });
    expect(validateHomeCheck("nope")).toEqual({ ok: false, reason: "not-json" });
    expect(validateHomeCheck({ tags: "x" })).toEqual({ ok: false, reason: "bad-shape" });
  });
  it("ignores tags when the photo is not clear", () => {
    expect(validateHomeCheck({ photo_clear: false, tags: ["Home_LooseRug"] })).toEqual({ ok: true, tags: [], photoClear: false });
  });
  it("every home tag is in the profile allow-list and in the schema + prompt", () => {
    for (const t of HOME_TAGS) { expect(TAG_ALLOW_LIST).toContain(t); expect(buildHomePrompt()).toContain(t); }
    expect(homeJsonSchema.properties.tags.items.enum).toEqual([...HOME_TAGS]);
  });
  it("route: on-device first; cloud only with consent; else manual", () => {
    const base = { online: true, aiEnabledUser: true, aiEnabledRemote: true, batterySaver: false };
    expect(decideHomeRoute({ ...base, nano: "available" }).route).toBe("ON_DEVICE");
    expect(decideHomeRoute({ ...base, nano: "available", online: false }).route).toBe("ON_DEVICE");
    expect(decideHomeRoute({ ...base, nano: "unsupported" }).route).toBe("CLOUD_NEEDS_CONSENT");
    expect(decideHomeRoute({ ...base, nano: "unsupported", online: false }).route).toBe("MANUAL");
    expect(decideHomeRoute({ ...base, nano: "available", aiEnabledUser: false }).route).toBe("MANUAL");
    expect(decideHomeRoute({ ...base, nano: "available", batterySaver: true }).route).toBe("MANUAL");
  });
});

describe("warning reader", () => {
  it("keyword reader finds hazard, level, time (English)", () => {
    expect(ruleReadAlert("Cyclone warning: landfall expected within 12 hours. Take shelter.")).toMatchObject({ hazard: "cyclone", level: "warning", time: "6_to_24h" });
    expect(ruleReadAlert("All clear. The flood warning has ended.")).toMatchObject({ hazard: "flood", level: "all-clear" });
    expect(ruleReadAlert("Evacuate now! Life-threatening flash flood")).toMatchObject({ hazard: "flood", level: "emergency", time: "now" });
  });
  it("keyword reader works on Bangla", () => { expect(ruleReadAlert("ঘূর্ণিঝড়ের ৭ নম্বর সংকেত")).toMatchObject({ hazard: "cyclone" }); });
  it("ambiguous hazards stay undecided", () => { expect(ruleReadAlert("Heat wave then flood risk").hazard).toBeUndefined(); });
  it("validates model readings strictly", () => {
    expect(validateAlertReading('{"hazard":"cyclone","level":"warning","time":"now"}').ok).toBe(true);
    expect(validateAlertReading('{"hazard":"tornado","level":"warning","time":"now"}')).toEqual({ ok: false, reason: "unknown-value" });
    expect(validateAlertReading("{")).toEqual({ ok: false, reason: "not-json" });
  });
  it("maps readings to phases", () => {
    expect(phaseFromReading({ hazard: "cyclone", level: "warning", time: "under_6h" })).toBe("T-6h");
    expect(phaseFromReading({ hazard: "cyclone", level: "all-clear", time: "unknown" })).toBe("after");
    expect(phaseFromReading({ hazard: "cyclone", level: "warning", time: "unknown" })).toBeNull();
    expect(phaseFromReading({ hazard: "cyclone", level: "emergency", time: "unknown" })).toBe("now");
  });
  it("disagreement between model and keywords forces a manual pick", () => {
    const s = suggestFromReading({ hazard: "flood", level: "warning", time: "under_6h" }, { hazard: "cyclone" }, null, ["flood", "cyclone"]);
    expect(s.disagreement).toBe(true); expect(s.hazard).toBeNull();
  });
  it("never lowers the stage on its own; flags it", () => {
    const s = suggestFromReading({ hazard: "cyclone", level: "watch", time: "24_to_48h" }, {}, "T-6h", ["cyclone"]);
    expect(s.phase).toBe("T-48h"); expect(s.wouldLowerStage).toBe(true);
  });
  it("urgency from keywords overrides a calmer model reading", () => {
    const s = suggestFromReading({ hazard: "flood", level: "watch", time: "over_48h" }, ruleReadAlert("Evacuate now, flood"), null, ["flood"]);
    expect(s.phase).toBe("now"); expect(s.severity).toBe("emergency");
  });
  it("hazard without a pack for the region is dropped", () => { expect(suggestFromReading({ hazard: "winter-power", level: "warning", time: "now" }, {}, null, ["cyclone"]).hazard).toBeNull(); });
  it("redacts phone numbers and e-mails and caps length", () => {
    const r = redactForCloud("Call +880 1721 025647 or mail a.b@c.org now " + "x".repeat(900));
    expect(r).not.toMatch(/880|@/); expect(r.length).toBeLessThanOrEqual(600);
  });
  it("route: device first, cloud only with consent, else keywords", () => {
    const b = { online: true, aiEnabledUser: true, aiEnabledRemote: true, cloudConsent: true };
    expect(decideAlertRoute({ ...b, nano: "available", online: false }).route).toBe("ON_DEVICE");
    expect(decideAlertRoute({ ...b, nano: "unsupported" }).route).toBe("IN_CLOUD");
    expect(decideAlertRoute({ ...b, nano: "unsupported", cloudConsent: false }).route).toBe("RULES_ONLY");
    expect(decideAlertRoute({ ...b, nano: "unsupported", online: false }).route).toBe("RULES_ONLY");
  });
  it("prompt embeds the message and the closed vocabularies", () => { const p = buildAlertPrompt("hello"); expect(p).toContain("hello"); expect(p).toContain("24_to_48h"); });
});
