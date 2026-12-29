import { sha256Hex } from './crypto.js';

export const MAX_ATTEMPTS = 10;
const WINDOW_SECONDS = 60 * 15;

/**
 * Counts a password attempt before it is checked, so parallel guesses cannot slip through.
 * Returns the seconds left to wait, or 0 when the attempt is allowed.
 *
 * Counted per account and not per IP: requests arrive through the Vercel rewrite, so
 * different people share the same IP here.
 */
export async function countAttempt(db: D1Database, email: string): Promise<number> {
  const now = Math.floor(Date.now() / 1000);
  await db.prepare('DELETE FROM login_attempts WHERE expires_at <= ?').bind(now).run();
  const row = await db
    .prepare(
      `INSERT INTO login_attempts (key, attempts, expires_at) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET attempts = attempts + 1
       RETURNING attempts, expires_at`
    )
    .bind(await sha256Hex(email), now + WINDOW_SECONDS)
    .first<{ attempts: number; expires_at: number }>();
  return row && row.attempts > MAX_ATTEMPTS ? Math.max(1, row.expires_at - now) : 0;
}

export async function clearAttempts(db: D1Database, email: string): Promise<void> {
  await db.prepare('DELETE FROM login_attempts WHERE key = ?').bind(await sha256Hex(email)).run();
}
