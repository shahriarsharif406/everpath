import type { AiRefinement, ReasonCode } from "../types";
import { PHASE_ORDER, type BasePlan, type PlanStep } from "./rules-engine";

export const REASON_CODES: ReasonCode[] = ["matches-mobility", "matches-sensory", "matches-device", "matches-home", "simplified", "default"];
export const MAX_RAW_CHARS = 20_000;
export const MAX_SELECTIONS = 50;

export interface ValidationResult {
  ok: boolean;
  plan: BasePlan;          // accepted AI-refined plan, or the unchanged base plan on rejection
  violations: string[];    // "V2:unknown-step:xyz" ...
  explanationKeys: string[];
}

const PRIORITY = { critical: 0, high: 1, normal: 2 } as const;

/** Hard safety invariants V1-V8 (docs/plan/PLAN.md section 6). AI may only reorder/select among approved options. */
export function validateAiOutput(raw: unknown, base: BasePlan): ValidationResult {
  const reject = (violations: string[]): ValidationResult => ({ ok: false, plan: base, violations, explanationKeys: [] });

  // V8 (size) is checked first so oversized input is never parsed further.
  if (typeof raw === "string" && raw.length > MAX_RAW_CHARS) return reject(["V8:too-large"]);

  let data: unknown = raw;
  if (typeof raw === "string") {
    try { data = JSON.parse(raw); } catch { return reject(["V1:not-json"]); }
  }
  const sel = (data as AiRefinement | null)?.selections;
  if (!data || typeof data !== "object" || !Array.isArray(sel)) return reject(["V1:bad-shape"]);
  if (sel.length > MAX_SELECTIONS) return reject(["V8:too-many-selections"]);
  for (const s of sel) {
    if (!s || typeof s.stepId !== "string" || typeof s.variantId !== "string" || typeof s.reasonCode !== "string") return reject(["V1:bad-selection"]);
  }

  const v: string[] = [];
  const byId = new Map(base.steps.map((s) => [s.stepId, s]));
  const seen = new Set<string>();
  const ordered: { step: PlanStep; variantId: string }[] = [];

  for (const s of sel) {
    const step = byId.get(s.stepId);
    if (!step) { v.push(`V2:unknown-step:${s.stepId}`); continue; }
    if (seen.has(s.stepId)) { v.push(`V6:duplicate:${s.stepId}`); continue; }
    seen.add(s.stepId);
    if (!step.eligibleVariantIds.includes(s.variantId)) v.push(`V3:ineligible-variant:${s.stepId}/${s.variantId}`);
    if (!REASON_CODES.includes(s.reasonCode as ReasonCode)) v.push(`V7:bad-reason:${s.reasonCode}`);
    ordered.push({ step, variantId: s.variantId });
  }

  for (const s of base.steps) if (s.mandatory && !seen.has(s.stepId)) v.push(`V4:dropped:${s.stepId}`);

  // V5: fixed steps keep their base index; phases stay in order; no non-critical before critical in one phase.
  ordered.forEach((o, idx) => {
    if (o.step.fixedOrder && base.steps.indexOf(o.step) !== idx && seen.size === base.steps.length)
      v.push(`V5:moved-fixed:${o.step.stepId}`);
  });
  if (seen.size !== base.steps.length) {
    // some steps were dropped: still verify fixed steps relative order against the base order
    const baseFixed = base.steps.filter((s) => s.fixedOrder && seen.has(s.stepId)).map((s) => s.stepId);
    const gotFixed = ordered.filter((o) => o.step.fixedOrder).map((o) => o.step.stepId);
    if (baseFixed.join() !== gotFixed.join()) v.push("V5:moved-fixed:relative-order");
  }
  for (let i = 1; i < ordered.length; i++) {
    const a = ordered[i - 1]!.step, b = ordered[i]!.step;
    if (PHASE_ORDER.indexOf(b.phase) < PHASE_ORDER.indexOf(a.phase)) v.push(`V5:phase-order:${b.stepId}`);
    else if (a.phase === b.phase && PRIORITY[b.priority] < PRIORITY[a.priority]) v.push(`V5:priority-order:${b.stepId}`);
  }

  // Explanation keys must come from the selected steps' own pre-written keys.
  const allowedExp = new Set(ordered.flatMap((o) => o.step.explanationKeys));
  const exp = (data as AiRefinement).explanationKeys ?? [];
  for (const k of exp) if (!allowedExp.has(k)) v.push(`V7:bad-explanation:${k}`);

  if (v.length) return reject(v);

  const steps = ordered.map(({ step, variantId }) => ({
    ...step, variantId, textKey: step.variantTextKeys[variantId] ?? step.textKey,
  }));
  return { ok: true, plan: { ...base, steps }, violations: [], explanationKeys: exp };
}
