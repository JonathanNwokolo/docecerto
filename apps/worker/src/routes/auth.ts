import { Hono, type Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import { clearAttempts, countAttempt } from '../auth/attempts.js';
import type { AppVariables, Env } from '../index.js';
import {
  hashPassword,
  passwordFingerprint,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from '../auth/crypto.js';

export const SESSION_COOKIE_NAME = 'doce_certo_session';
const DAY_SECONDS = 60 * 60 * 24;
/** Counted from the last visit: each day of use renews it. */
const REMEMBERED_TTL_SECONDS = DAY_SECONDS * 30;
/** Limit for browsers that restore session cookies when reopened. */
const TEMPORARY_TTL_SECONDS = 60 * 60 * 12;
const DEV_USER_ID = '00000000-0000-0000-0000-000000000001';

const setupSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(8, 'A senha deve ter pelo menos 8 caracteres').max(128),
  remember: z.boolean().default(true),
});

const passwordSchema = z.object({
  current_password: z.string().min(1).max(128),
  new_password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  remember: z.boolean().default(true),
});

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string | null;
  updated_at: string;
}

export function getAuthSecret(env: Env): string {
  if (env.AUTH_SECRET) return env.AUTH_SECRET;
  // Never sign sessions with a publicly known key in production.
  if (env.ENVIRONMENT === 'production') {
    throw new Error('AUTH_SECRET não configurado. Defina com `wrangler secret put AUTH_SECRET`.');
  }
  return 'doce-certo-local-dev-only';
}

const REAL_USER_FILTER = `password_hash LIKE 'pbkdf2$%'`;

export async function hasAnyUser(db: D1Database): Promise<boolean> {
  const row = await db.prepare(`SELECT id FROM users WHERE ${REAL_USER_FILTER} LIMIT 1`).first();
  return Boolean(row);
}

export async function getUserById(db: D1Database, id: string): Promise<UserRow | null> {
  return db
    .prepare(`SELECT id, email, password_hash, name, updated_at FROM users WHERE id = ? AND ${REAL_USER_FILTER}`)
    .bind(id)
    .first<UserRow>();
}

export async function getUserByEmail(db: D1Database, email: string): Promise<UserRow | null> {
  return db
    .prepare(`SELECT id, email, password_hash, name, updated_at FROM users WHERE email = ? AND ${REAL_USER_FILTER}`)
    .bind(email)
    .first<UserRow>();
}

function isSecureRequest(url: string): boolean {
  return url.startsWith('https://');
}

function getSessionCookieOptions(url: string, env: Env) {
  const secure = isSecureRequest(url);
  const isCrossOrigin = secure && Boolean(env.ALLOWED_ORIGIN);
  return {
    httpOnly: true,
    secure,
    sameSite: (isCrossOrigin ? 'None' : 'Strict') as 'None' | 'Strict',
    path: '/',
  };
}

type AuthContext = Context<{ Bindings: Env; Variables: AppVariables }>;

/** Without `remember` the cookie has no max age, so it goes away when the browser closes. */
async function startSession(
  c: AuthContext,
  user: { id: string; email: string; password_hash: string },
  remember: boolean
): Promise<void> {
  const ttl = remember ? REMEMBERED_TTL_SECONDS : TEMPORARY_TTL_SECONDS;
  const token = await signSessionToken(
    {
      sub: user.id,
      email: user.email,
      remember,
      pwd: await passwordFingerprint(user.password_hash),
    },
    getAuthSecret(c.env),
    ttl
  );
  setCookie(c, SESSION_COOKIE_NAME, token, {
    ...getSessionCookieOptions(c.req.url, c.env),
    ...(remember ? { maxAge: ttl } : {}),
  });
}

/** Sessions opened before the last password change are no longer valid. */
async function matchesPassword(session: SessionPayload, user: UserRow): Promise<boolean> {
  if (session.pwd) return session.pwd === (await passwordFingerprint(user.password_hash));
  // Older tokens: always 30 days long, so the sign-in date comes from the expiry
  const signedInAt = (session.exp - REMEMBERED_TTL_SECONDS) * 1000;
  return !(signedInAt < Date.parse(user.updated_at) - 60_000);
}

export async function getSession(
  c: AuthContext
): Promise<{ user: UserRow; payload: SessionPayload } | null> {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  const payload = token ? await verifySessionToken(token, getAuthSecret(c.env)) : null;
  const user = payload ? await getUserById(c.env.DB, payload.sub) : null;
  return payload && user && (await matchesPassword(payload, user)) ? { user, payload } : null;
}

function tooManyAttempts(c: AuthContext, waitSeconds: number) {
  const minutes = Math.ceil(waitSeconds / 60);
  c.header('Retry-After', String(waitSeconds));
  return c.json(
    {
      error: `Muitas tentativas de senha. Espere ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'} e tente de novo.`,
    },
    429
  );
}

function shouldRenew(session: SessionPayload): boolean {
  if (session.remember === false) return false;
  const secondsLeft = session.exp - Math.floor(Date.now() / 1000);
  return secondsLeft < REMEMBERED_TTL_SECONDS - DAY_SECONDS;
}

const auth = new Hono<{ Bindings: Env; Variables: AppVariables }>();

auth.get('/status', async (c) => {
  const configured = await hasAnyUser(c.env.DB);
  const session = await getSession(c);
  const user = session?.user ?? null;
  if (session && shouldRenew(session.payload)) await startSession(c, session.user, true);

  return c.json({
    data: {
      configured,
      authenticated: Boolean(user),
      user: user ? { id: user.id, email: user.email, name: user.name } : null,
    },
  });
});

// Public sign-up. The first account adopts the local dev user (keeps local data);
// every later account is a new, fully isolated user.
const register = async (c: AuthContext) => {
  const body = await c.req.json().catch(() => null);
  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, 400);
  }

  const email = parsed.data.email.trim().toLowerCase();
  if (await getUserByEmail(c.env.DB, email)) {
    return c.json({ error: 'Este e-mail já está cadastrado' }, 409);
  }

  const firstAccount = !(await hasAnyUser(c.env.DB));
  const passwordHash = await hashPassword(parsed.data.password);
  const now = new Date().toISOString();

  // Upgrade existing dev user if present so local data is preserved, otherwise create sole user
  const devUser = firstAccount
    ? await c.env.DB.prepare(`SELECT id FROM users WHERE id = ?`)
        .bind(DEV_USER_ID)
        .first<{ id: string }>()
    : null;

  const userId = devUser ? DEV_USER_ID : crypto.randomUUID();

  if (devUser) {
    await c.env.DB.prepare(
      `UPDATE users SET email = ?, password_hash = ?, name = ?, updated_at = ? WHERE id = ?`
    )
      .bind(email, passwordHash, parsed.data.name.trim(), now, userId)
      .run();
  } else {
    await c.env.DB.prepare(
      `INSERT INTO users (id, email, password_hash, name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(userId, email, passwordHash, parsed.data.name.trim(), now, now)
      .run();

    await c.env.DB.prepare(
      `INSERT OR IGNORE INTO pricing_settings (id, user_id, hourly_rate_cents, monthly_fixed_costs_cents, productive_hours_monthly, default_markup, default_margin, updated_at)
       VALUES (?, ?, 0, 0, 160, 1, 0.3, ?)`
    )
      .bind(crypto.randomUUID(), userId, now)
      .run();
  }

  await startSession(c, { id: userId, email, password_hash: passwordHash }, parsed.data.remember);

  return c.json(
    {
      data: {
        user: {
          id: userId,
          email,
          name: parsed.data.name.trim(),
        },
      },
    },
    201
  );
};

auth.post('/register', register);
auth.post('/setup', register); // legacy alias

auth.post('/login', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'E-mail e senha são obrigatórios' }, 400);
  }

  const email = parsed.data.email.trim().toLowerCase();
  const wait = await countAttempt(c.env.DB, email);
  if (wait > 0) return tooManyAttempts(c, wait);
  const owner = await getUserByEmail(c.env.DB, email);

  if (!owner) {
    return c.json({ error: 'E-mail ou senha inválidos' }, 401);
  }

  const valid = await verifyPassword(parsed.data.password, owner.password_hash);
  if (!valid) {
    return c.json({ error: 'E-mail ou senha inválidos' }, 401);
  }

  await clearAttempts(c.env.DB, email);
  await startSession(c, owner, parsed.data.remember);

  return c.json({
    data: {
      user: {
        id: owner.id,
        email: owner.email,
        name: owner.name,
      },
    },
  });
});

// Keeps this device signed in and signs out all the others.
auth.post('/password', async (c) => {
  const session = await getSession(c);
  if (!session) return c.json({ error: 'Sessão inválida ou expirada' }, 401);

  const parsed = passwordSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: 'A nova senha deve ter entre 8 e 128 caracteres' }, 400);
  }

  const { user, payload } = session;
  const wait = await countAttempt(c.env.DB, user.email);
  if (wait > 0) return tooManyAttempts(c, wait);
  if (!(await verifyPassword(parsed.data.current_password, user.password_hash))) {
    return c.json({ error: 'A senha atual não confere' }, 400);
  }

  const passwordHash = await hashPassword(parsed.data.new_password);
  await c.env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .bind(passwordHash, new Date().toISOString(), user.id)
    .run();
  await clearAttempts(c.env.DB, user.email);
  await startSession(c, { ...user, password_hash: passwordHash }, payload.remember !== false);
  return c.json({ success: true });
});

auth.post('/logout', (c) => {
  const opts = getSessionCookieOptions(c.req.url, c.env);
  deleteCookie(c, SESSION_COOKIE_NAME, {
    path: '/',
    secure: opts.secure,
    sameSite: opts.sameSite,
  });
  return c.json({ success: true });
});

export default auth;
