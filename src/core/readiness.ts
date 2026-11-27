import type { Checklist, HazardType, UserProfile } from "../types";
import type { BasePlan } from "./rules-engine";

export interface ReadinessItem { id: string; label: string; weight: number; done: boolean; auto: boolean }
export interface Readiness { score: number; done: number; total: number; items: ReadinessItem[]; explanation: string }

/** Deterministic: same inputs -> same score. Mandatory steps weigh 2, other steps 1, device/contact items 1.
 *  Step items are ticked by the user. Device and contact items are derived from what the user entered. Nothing is estimated. */
export function readiness(profile: UserProfile, plan: BasePlan, hazard: HazardType, ticks: Checklist, labelOf: (stepId: string) => string): Readiness {
  const items: ReadinessItem[] = [];
  for (const s of plan.steps) items.push({ id: `step:${s.stepId}`, label: labelOf(s.stepId), weight: s.mandatory ? 2 : 1, done: !!ticks[`${hazard}:${s.stepId}`], auto: false });
  for (const d of profile.devices) {
    items.push({ id: `device:${d.id}:runtime`, label: `${d.type}: runtime entered`, weight: 1, done: typeof d.batteryRuntimeHours === "number" && d.batteryRuntimeHours > 0, auto: true });
    items.push({ id: `device:${d.id}:backup`, label: `${d.type}: backup power`, weight: 1, done: d.backupPower.some((b) => b !== "none"), auto: true });
  }
  items.push({ id: "contacts:one", label: "At least one helper contact", weight: 1, done: profile.contacts.some((c) => c.name.trim() && c.phone.trim()), auto: true });
  const total = items.reduce((a, i) => a + i.weight, 0);
  const done = items.filter((i) => i.done).reduce((a, i) => a + i.weight, 0);
  const score = total === 0 ? 0 : Math.round((100 * done) / total);
  return { score, done, total, items, explanation: `${done} of ${total} weighted items done. Mandatory steps count double.` };
}
