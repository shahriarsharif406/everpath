import type { ReasonCode } from "../types";
import type { BasePlan } from "./rules-engine";
import { REASON_CODES } from "./validator";

/** Single-turn prompt (Gemini Nano is single-turn). Contains only tokens + pack/step/variant IDs. */
export function buildPrompt(tokens: string[], base: BasePlan): string {
  const steps = base.steps
    .map((s, i) => `${i + 1}. stepId=${s.stepId} phase=${s.phase} priority=${s.priority}${s.mandatory ? " MANDATORY" : ""}${s.fixedOrder ? " FIXED" : ""} variants=[${s.eligibleVariantIds.join(",")}]`)
    .join("\n");
  return [
    "You select among pre-approved emergency-plan variants. You never write instructions.",
    `User situation tokens: ${tokens.join(", ")}`,
    "Steps (keep MANDATORY steps; keep FIXED steps at their position; keep phase order):",
    steps,
    `For each step you keep, choose one variantId from its list and one reasonCode from: ${REASON_CODES.join(", ")}.`,
    'Reply with JSON only: {"selections":[{"stepId":"...","variantId":"...","reasonCode":"..."}]}',
  ].join("\n");
}

export interface ResponseSchema {
  type: "object";
  properties: { selections: { type: "array"; items: { type: "object"; properties: Record<string, unknown>; required: string[] } } };
  required: string[];
}

export function buildResponseSchema(base: BasePlan): ResponseSchema {
  return {
    type: "object",
    properties: {
      selections: {
        type: "array",
        items: {
          type: "object",
          properties: {
            stepId: { type: "string", enum: base.steps.map((s) => s.stepId) },
            variantId: { type: "string", enum: [...new Set(base.steps.flatMap((s) => s.eligibleVariantIds))] },
            reasonCode: { type: "string", enum: REASON_CODES as ReasonCode[] },
          },
          required: ["stepId", "variantId", "reasonCode"],
        },
      },
    },
    required: ["selections"],
  };
}
