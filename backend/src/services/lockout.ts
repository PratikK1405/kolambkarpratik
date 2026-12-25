export const LOCK_THRESHOLD = 5;
const BASE_LOCK_MS = 15 * 60_000;
const MAX_LOCK_MS = 24 * 60 * 60_000;

/** Duration of the lock applied after the Nth consecutive failure (N >= 5). */
export function lockoutMs(failures: number): number {
  const exponent = Math.max(0, failures - LOCK_THRESHOLD);
  return Math.min(BASE_LOCK_MS * 2 ** Math.min(exponent, 20), MAX_LOCK_MS);
}

/** True when the account is locked at the given time. */
export function isLocked(lockedUntil: Date | null, now = new Date()): boolean {
  return !!lockedUntil && lockedUntil.getTime() > now.getTime();
}
