import argon2 from 'argon2';
import { randomBytes } from 'crypto';

// OWASP minimum recommendation for Argon2id: m=19 MiB, t=2, p=1.
export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export const hashPassword = (plain: string) => argon2.hash(plain, ARGON2_OPTIONS);

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

/**
 * Real Argon2id hash of random bytes, computed once at module load.
 * Used when the email does not exist so login timing does not enumerate accounts.
 */
export const DUMMY_HASH: Promise<string> = argon2.hash(
  randomBytes(32).toString('hex'),
  ARGON2_OPTIONS,
);
