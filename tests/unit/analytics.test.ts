import { describe, expect, it, vi } from "vitest";
import { createAnalytics } from "../../src/services/analytics";

describe("analytics consent gate", () => {
  it("makes no load and sends no event before consent", async () => {
    const log = vi.fn(), loader = vi.fn(async () => ({ log, setEnabled: vi.fn() }));
    const a = createAnalytics(loader);
    a.track("plan_built"); a.track("route_taken", { route: "RULES_ONLY" });
    expect(loader).not.toHaveBeenCalled(); expect(log).not.toHaveBeenCalled();
    await a.setConsent(true);
    a.track("plan_built");
    expect(loader).toHaveBeenCalledTimes(1); expect(log).toHaveBeenCalledWith("plan_built", undefined);
  });
  it("withdrawing consent disables collection and stops events", async () => {
    const log = vi.fn(), setEnabled = vi.fn();
    const a = createAnalytics(async () => ({ log, setEnabled }));
    await a.setConsent(true); await a.setConsent(false); a.track("validator_reject", { codes: "V2" });
    expect(setEnabled).toHaveBeenLastCalledWith(false); expect(log).not.toHaveBeenCalled();
  });
  it("is silent when the analytics client is unavailable", async () => {
    const a = createAnalytics(async () => null);
    await a.setConsent(true); expect(() => a.track("plan_built")).not.toThrow();
  });
});
