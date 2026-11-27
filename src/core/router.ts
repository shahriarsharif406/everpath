import type { RouterDecision, RouterInputs } from "../types";

export interface RouterConfig {
  cloud_complexity_threshold: number;
  battery_saver_level: number;
  slow_rtt_ms: number;
  ai_timeout_ms: number;
  max_validation_failures: number;
  cloud_model: string;
  ai_enabled: boolean;
}

type Out = Pick<RouterDecision, "route" | "ruleId" | "reason">;

/** First match wins. Table and reason strings are the contract in docs/plan/PLAN.md section 5. */
export function decideRoute(
  i: RouterInputs,
  cfg: RouterConfig,
  configSource: RouterDecision["configSource"] = "local-default",
  now: Date = new Date(),
): RouterDecision {
  const nanoReady = i.nano === "available";
  const threshold = cfg.cloud_complexity_threshold;
  const complex = i.complexity >= threshold;
  const lowBattery = !!i.battery && i.battery.level < cfg.battery_saver_level && !i.battery.charging;
  const slow = i.effectiveType === "slow-2g" || i.effectiveType === "2g" || (i.rttMs !== undefined && i.rttMs > cfg.slow_rtt_ms);
  const tokens = (i.tokens ?? []).join(" + ");

  let o: Out;
  if (!i.aiEnabledRemote || !i.aiEnabledUser) o = { route: "RULES_ONLY", ruleId: "R0", reason: "AI is turned off. Showing verified plan only." };
  else if (!i.packHealthy) o = { route: "RULES_ONLY", ruleId: "R1", reason: "Pack content needs review or has expired. AI disabled for safety." };
  else if (i.batterySaver || lowBattery) o = { route: "RULES_ONLY", ruleId: "R2", reason: "Battery saver: skipping AI to save power." };
  else if (i.validationFailures >= cfg.max_validation_failures) o = { route: "RULES_ONLY", ruleId: "R3", reason: "AI output failed safety checks twice. Using verified plan." };
  else if (!i.online && nanoReady) o = { route: "ONLY_ON_DEVICE", ruleId: "R4", reason: "Offline. On-device model ready; nothing leaves this device." };
  else if (!i.online) o = { route: "RULES_ONLY", ruleId: "R5", reason: "Offline and no on-device model. Verified plan works without AI." };
  else if (complex && i.cloudConsent)
    o = { route: "PREFER_IN_CLOUD", ruleId: "R6", reason: `Complex profile (score ${i.complexity} ≥ ${threshold}): ${tokens}. Using larger cloud model.` };
  else if (complex && nanoReady) o = { route: "ONLY_ON_DEVICE", ruleId: "R7", reason: "Complex profile but cloud AI not allowed. Using on-device model." };
  else if (complex) o = { route: "RULES_ONLY", ruleId: "R8", reason: "Complex profile, cloud AI not allowed, no on-device model." };
  else if (slow && nanoReady) o = { route: "ONLY_ON_DEVICE", ruleId: "R9", reason: "Slow network. Using on-device model." };
  else if (nanoReady) o = { route: "PREFER_ON_DEVICE", ruleId: "R10", reason: "Simple profile. On-device first for privacy." };
  else if (i.cloudConsent) o = { route: "ONLY_IN_CLOUD", ruleId: "R11", reason: `On-device model unavailable (${i.nano}). Cloud fallback.` };
  else o = { route: "RULES_ONLY", ruleId: "R12", reason: "No on-device model and cloud AI not allowed." };

  return { ...o, complexity: i.complexity, threshold, configSource, decidedAt: now.toISOString() };
}
