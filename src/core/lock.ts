export interface LockState { failures: number; lockedUntil: number }
export const MAX_FREE_ATTEMPTS = 5, DELAY_MS = 60_000;

export const initialLock = (): LockState => ({ failures: 0, lockedUntil: 0 });
export const canAttempt = (s: LockState, now: number) => now >= s.lockedUntil;
export const remainingMs = (s: LockState, now: number) => Math.max(0, s.lockedUntil - now);
/** Wrong PIN x5 -> 60 s delay; every further wrong PIN adds another 60 s. */
export function afterFailure(s: LockState, now: number): LockState {
  const failures = s.failures + 1;
  return { failures, lockedUntil: failures >= MAX_FREE_ATTEMPTS ? now + DELAY_MS : s.lockedUntil };
}
export const afterSuccess = (): LockState => initialLock();
export const validPin = (pin: string) => /^\d{4,6}$/.test(pin);
