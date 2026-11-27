import { describe, expect, it } from "vitest";
import { canUseCloud, isQuotaError, makeQuota, noteCloudCall, quotaLeft } from "../../src/core/quota";
describe("quota guard", () => {
  it("counts down and blocks at the cap", () => {
    const q = makeQuota(2); expect(canUseCloud(q)).toBe(true); noteCloudCall(q); noteCloudCall(q);
    expect(canUseCloud(q)).toBe(false); expect(quotaLeft(q)).toBe(0);
  });
  it("recognises provider quota errors", () => {
    expect(isQuotaError(new Error("[429] RESOURCE_EXHAUSTED"))).toBe(true);
    expect(isQuotaError("Quota exceeded for model")).toBe(true);
    expect(isQuotaError(new Error("network"))).toBe(false);
  });
});
