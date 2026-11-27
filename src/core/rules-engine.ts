import type { AlertSignal, HazardPack, PackStep, Phase } from "../types";
import { stepHealthy } from "./expiry";

export interface PlanStep {
  stepId: string;
  variantId: string;
  textKey: string;
  phase: Phase;
  priority: PackStep["priority"];
  mandatory: boolean;
  fixedOrder: boolean;
  sourceIds: string[];
  version: string;
  expiresOn: string;
  reviewStatus: PackStep["reviewStatus"];
  eligibleVariantIds: string[];
  variantTextKeys: Record<string, string>; // variantId -> i18n key, eligible variants only
  explanationKeys: string[];
}

export interface BasePlan {
  packId: string;
  packVersion: string;
  steps: PlanStep[];
}

export const PHASE_ORDER: Phase[] = ["T-48h", "T-24h", "T-6h", "now", "after"];
const PRIORITY_ORDER = { critical: 0, high: 1, normal: 2 } as const;

const hasAll = (have: Set<string>, need?: string[]) => !need || need.every((t) => have.has(t));
const hasAny = (have: Set<string>, need?: string[]) => !need || need.length === 0 || need.some((t) => have.has(t));

/** Deterministic, offline, AI-free. `tags` = matchingTags(profile). */
export function buildBasePlan(tags: string[], pack: HazardPack, signal: AlertSignal | null = null): BasePlan {
  const have = new Set(tags);
  const minPhase = signal ? PHASE_ORDER.indexOf(signal.phase) : 0;

  const indexed = pack.steps
    .map((step, idx) => ({ step, idx }))
    .filter(({ step }) => hasAny(have, step.appliesIf))
    .filter(({ step }) => PHASE_ORDER.indexOf(step.phase) >= minPhase)
    .sort(
      (a, b) =>
        PHASE_ORDER.indexOf(a.step.phase) - PHASE_ORDER.indexOf(b.step.phase) ||
        PRIORITY_ORDER[a.step.priority] - PRIORITY_ORDER[b.step.priority] ||
        a.idx - b.idx,
    );

  const steps: PlanStep[] = indexed.map(({ step }) => {
    const eligible = step.variants.filter((v) => hasAll(have, v.appliesIf));
    const chosen = eligible[eligible.length - 1] ?? step.variants[0]!;
    return {
      stepId: step.id, variantId: chosen.id, textKey: chosen.textKey, phase: step.phase, priority: step.priority,
      mandatory: step.mandatory, fixedOrder: step.fixedOrder, sourceIds: step.sourceIds, version: step.version,
      expiresOn: step.expiresOn, reviewStatus: step.reviewStatus,
      eligibleVariantIds: eligible.map((v) => v.id),
      variantTextKeys: Object.fromEntries(eligible.map((v) => [v.id, v.textKey])), explanationKeys: step.explanationKeys ?? [],
    };
  });
  return { packId: pack.id, packVersion: pack.version, steps };
}

/** True only if every shown step is approved and unexpired (router rule R1 depends on this). */
export function planHealthy(plan: BasePlan, now: Date): boolean {
  return plan.steps.every((s) => stepHealthy(s, now));
}
