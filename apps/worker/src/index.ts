import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getCookie } from 'hono/cookie';
import auth, {
  getAuthSecret,
  hasAnyUser,
  getUserById,
  SESSION_COOKIE_NAME,
} from './routes/auth.js';
import { verifySessionToken } from './auth/crypto.js';
import ingredients from './routes/ingredients.js';
import recipes from './routes/recipes.js';
import settings from './routes/settings.js';
import products from './routes/products.js';
import pricing from './routes/pricing.js';
import reports from './routes/reports.js';
import backup from './routes/backup.js';
import sales from './routes/sales.js';

export interface Env {
  DB: D1Database;
  AUTH_SECRET?: string;
  ENVIRONMENT?: string;
  ALLOWED_ORIGIN?: string;
}

export interface AppVariables {
  userId: string;
}

const DEV_USER_ID = '00000000-0000-0000-0000-000000000001';

const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

// Security headers
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

// CORS middleware (localhost + Vercel production + configurable ALLOWED_ORIGIN)
app.use('*', async (c, next) => {
  const allowed = [
    'http://localhost:5173',
    'http://localhost:4173',
    'https://docecerto-rouge.vercel.app',
  ];
  if (c.env.ALLOWED_ORIGIN) {
    allowed.push(...c.env.ALLOWED_ORIGIN.split(',').map((o) => o.trim()));
  }
  const middleware = cors({
    origin: allowed,
    credentials: true,
  });
  return middleware(c, next);
});

async function ensureDevUser(db: D1Database): Promise<boolean> {
  const existing = await db.prepare('SELECT id FROM users WHERE id = ?').bind(DEV_USER_ID).first();
  if (existing) return false;

  await db
    .prepare(
      `INSERT OR IGNORE INTO users (id, email, password_hash, name, created_at, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))`
    )
    .bind(DEV_USER_ID, 'dev@docecerto.local', 'dev-only-hash', 'Desenvolvimento')
    .run();

  await db
    .prepare(
      `INSERT OR IGNORE INTO pricing_settings (id, user_id, hourly_rate_cents, monthly_fixed_costs_cents, productive_hours_monthly, default_markup, default_margin, updated_at)
       VALUES (?, ?, 2500, 50000, 160, 0.5, 0.3, datetime('now'))`
    )
    .bind(crypto.randomUUID(), DEV_USER_ID)
    .run();

  return true;
}

// Auth guard middleware for protected API routes
app.use('/api/*', async (c, next) => {
  const path = c.req.path;
  if (
    path === '/api/health' ||
    path === '/api/version' ||
    path === '/api/dev/seed' ||
    path.startsWith('/api/auth/')
  ) {
    await next();
    return;
  }

  if (await hasAnyUser(c.env.DB)) {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    if (!token) {
      return c.json({ error: 'Autenticação necessária' }, 401);
    }
    const payload = await verifySessionToken(token, getAuthSecret(c.env));
    const user = payload ? await getUserById(c.env.DB, payload.sub) : null;
    if (!user) {
      return c.json({ error: 'Sessão inválida ou expirada' }, 401);
    }
    c.set('userId', user.id);
    await next();
    return;
  }

  if (c.env.ENVIRONMENT === 'production') {
    return c.json({ error: 'Configure sua conta principal antes de acessar a API' }, 401);
  }

  await ensureDevUser(c.env.DB);
  c.set('userId', DEV_USER_ID);
  await next();
});

// Public health & version endpoints
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/version', (c) => {
  return c.json({ name: 'Doce Certo API', version: '1.0.0' });
});

// Dev seed endpoint (disabled in production)
app.get('/api/dev/seed', async (c) => {
  if (c.env.ENVIRONMENT === 'production') {
    return c.json({ error: 'Não disponível em produção' }, 403);
  }
  const seeded = await ensureDevUser(c.env.DB);
  return c.json({ seeded, userId: DEV_USER_ID });
});

// Auth routes
app.route('/api/auth', auth);

// Protected domain routes
app.route('/api/ingredients', ingredients);
app.route('/api/recipes', recipes);
app.route('/api/settings', settings);
app.route('/api/products', products);
app.route('/api/pricing', pricing);
app.route('/api/reports', reports);
app.route('/api/backup', backup);
app.route('/api/sales', sales);

export default app;
