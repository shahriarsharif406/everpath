import type { PackStep } from "../types";

export type ExpiryState = "valid" | "expiring" | "expired";
export const EXPIRING_DAYS = 30;

function endOfDay(date: string): number {
  return new Date(date.length === 10 ? `${date}T23:59:59Z` : date).getTime();
}

export function stepExpiryState(step: Pick<PackStep, "expiresOn">, now: Date): ExpiryState {
  const end = endOfDay(step.expiresOn);
  if (now.getTime() > end) return "expired";
  if (end - now.getTime() < EXPIRING_DAYS * 86_400_000) return "expiring";
  return "valid";
}

/** A step is trustworthy for AI use only if approved and not expired. */
export function stepHealthy(step: Pick<PackStep, "expiresOn" | "reviewStatus">, now: Date): boolean {
  return step.reviewStatus === "approved" && stepExpiryState(step, now) !== "expired";
}
