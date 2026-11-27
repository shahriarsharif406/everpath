import type { AlertSignal, HazardPack, HazardType, InferenceSourceValue, NanoStatus, PrivacyLedgerEntry, Route, RouterDecision, UserProfile } from "../types";
import { toCloudTokens, LOCAL_ONLY_FIELDS } from "./anonymizer";
import { complexityScore } from "./complexity";
import { matchingTags } from "./profile";
import { buildPrompt, buildResponseSchema, type ResponseSchema } from "./prompt";
import { decideRoute, type RouterConfig } from "./router";
import { buildBasePlan, planHealthy, type BasePlan } from "./rules-engine";
import { validateAiOutput } from "./validator";

export interface AiCallResult { json: string; inferenceSource: InferenceSourceValue; latencyMs: number }
/** Injected so core stays free of Firebase. The real implementation lives in ai/hybrid-client.ts. */
export type AiRunner = (route: Exclude<Route, "RULES_ONLY">, prompt: string, schema: ResponseSchema, timeoutMs: number) => Promise<AiCallResult>;

export interface EnvState {
  online: boolean; nano: NanoStatus; effectiveType?: string; rttMs?: number;
  battery?: { level: number; charging: boolean }; batterySaver: boolean;
  aiEnabledUser: boolean; aiEnabledRemote: boolean; validationFailures: number;
  configSource: RouterDecision["configSource"];
}

export interface PlanResult {
  base: BasePlan;
  final: BasePlan;
  decision: RouterDecision;
  ledger: PrivacyLedgerEntry;
  notice?: string;          // shown in UI, e.g. "AI output rejected: V2, V4"
}

export async function runPlan(args: {
  profile: UserProfile; pack: HazardPack; signal: AlertSignal | null; env: EnvState; config: RouterConfig;
  aiRun: AiRunner; now?: Date; id?: string;
}): Promise<PlanResult> {
  const { profile, pack, signal, env, config, aiRun } = args;
  const now = args.now ?? new Date();
  const hazard: HazardType = pack.hazard;

  // S1: the verified base plan exists before any AI call.
  const base = buildBasePlan(matchingTags(profile), pack, signal);
  const tokens = toCloudTokens(profile, hazard);
  const decision = decideRoute(
    {
      online: env.online, nano: env.nano, effectiveType: env.effectiveType, rttMs: env.rttMs, battery: env.battery,
      batterySaver: env.batterySaver || profile.prefs.batterySaver, aiEnabledUser: env.aiEnabledUser, aiEnabledRemote: env.aiEnabledRemote,
      cloudConsent: profile.consent.cloudAi, complexity: complexityScore(profile), packHealthy: planHealthy(base, now),
      validationFailures: env.validationFailures, tokens,
    },
    config, env.configSource, now,
  );

  const entry = (over: Partial<PrivacyLedgerEntry>): PrivacyLedgerEntry => ({
    id: args.id ?? `${now.getTime()}`, at: now.toISOString(), packId: pack.id, packVersion: pack.version, decision,
    actualSource: "NONE", latencyMs: null, tokensSent: [], sentToCloud: false, keptOnDevice: [...LOCAL_ONLY_FIELDS],
    outcome: "rules-only", ...over,
  });

  if (decision.route === "RULES_ONLY") return { base, final: base, decision, ledger: entry({}) };

  try {
    const res = await aiRun(decision.route, buildPrompt(tokens, base), buildResponseSchema(base), config.ai_timeout_ms);
    const cloud = res.inferenceSource === "IN_CLOUD";
    const v = validateAiOutput(res.json, base);
    const common = { actualSource: res.inferenceSource, latencyMs: res.latencyMs, tokensSent: cloud ? tokens : [], sentToCloud: cloud };
    if (v.ok) return { base, final: v.plan, decision, ledger: entry({ ...common, outcome: "ai-accepted" }) };
    const codes = [...new Set(v.violations.map((x) => x.split(":")[0]))].join(", ");
    return { base, final: base, decision, ledger: entry({ ...common, outcome: "ai-rejected", violations: v.violations }), notice: `AI output rejected: ${codes}` };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { base, final: base, decision, ledger: entry({ outcome: "ai-error", violations: [`error:${msg}`] }), notice: `AI unavailable (${msg}). Using verified plan.` };
  }
}
