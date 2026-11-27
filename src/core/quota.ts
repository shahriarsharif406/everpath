/** Per-session cloud-call cap. When reached, callers fall through to the verified plan / keyword reader / checklist. */
export interface Quota { used: number; max: number }
export const DEFAULT_MAX_CLOUD_CALLS = 12;
export function makeQuota(max = DEFAULT_MAX_CLOUD_CALLS): Quota { return { used: 0, max }; }
export const quotaLeft = (q: Quota) => Math.max(0, q.max - q.used);
export const canUseCloud = (q: Quota) => q.used < q.max;
export function noteCloudCall(q: Quota): void { q.used += 1; }
/** Provider errors that mean "free tier / rate limit hit". */
export function isQuotaError(e: unknown): boolean {
  const m = (e instanceof Error ? e.message : String(e)).toLowerCase();
  return /429|quota|rate.?limit|resource.?exhausted|too many requests/.test(m);
}
