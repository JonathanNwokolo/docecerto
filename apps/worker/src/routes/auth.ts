import { Hono, type Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import type { AppVariables, Env } from '../index.js';
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from '../auth/crypto.js';

export const SESSION_COOKIE_NAME = 'doce_certo_session';
const DEV_USER_ID = '00000000-0000-0000-0000-000000000001';

const setupSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(8, 'A senha deve ter pelo menos 8 caracteres').max(128),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string | null;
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
    .prepare(`SELECT id, email, password_hash, name FROM users WHERE id = ? AND ${REAL_USER_FILTER}`)
    .bind(id)
    .first<UserRow>();
}

export async function getUserByEmail(db: D1Database, email: string): Promise<UserRow | null> {
  return db
    .prepare(`SELECT id, email, password_hash, name FROM users WHERE email = ? AND ${REAL_USER_FILTER}`)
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
    maxAge: 60 * 60 * 24 * 30,
  };
}

const auth = new Hono<{ Bindings: Env; Variables: AppVariables }>();

auth.get('/status', async (c) => {
  const configured = await hasAnyUser(c.env.DB);
  const token = getCookie(c, SESSION_COOKIE_NAME);
  const payload = token ? await verifySessionToken(token, getAuthSecret(c.env)) : null;
  const user = payload ? await getUserById(c.env.DB, payload.sub) : null;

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
const register = async (c: Context<{ Bindings: Env; Variables: AppVariables }>) => {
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
       VALUES (?, ?, 2500, 50000, 160, 0.5, 0.3, ?)`
    )
      .bind(crypto.randomUUID(), userId, now)
      .run();
  }

  const token = await signSessionToken({ sub: userId, email }, getAuthSecret(c.env));
  setCookie(c, SESSION_COOKIE_NAME, token, getSessionCookieOptions(c.req.url, c.env));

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
  const body = await c.req.json();
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'E-mail e senha são obrigatórios' }, 400);
  }

  const email = parsed.data.email.trim().toLowerCase();
  const owner = await getUserByEmail(c.env.DB, email);

  if (!owner) {
    return c.json({ error: 'E-mail ou senha inválidos' }, 401);
  }

  const valid = await verifyPassword(parsed.data.password, owner.password_hash);
  if (!valid) {
    return c.json({ error: 'E-mail ou senha inválidos' }, 401);
  }

  const token = await signSessionToken({ sub: owner.id, email: owner.email }, getAuthSecret(c.env));
  setCookie(c, SESSION_COOKIE_NAME, token, getSessionCookieOptions(c.req.url, c.env));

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
