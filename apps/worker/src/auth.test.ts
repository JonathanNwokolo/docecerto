import { describe, it, expect, beforeAll } from 'vitest';
import app, { type Env } from './index.js';
import { signSessionToken, verifySessionToken } from './auth/crypto.js';
import { createMockD1 } from './test-setup.js';

describe('Autenticação Multiusuário - Integração', () => {
  let env: Env;
  let sessionCookie = '';
  let secondCookie = '';

  beforeAll(() => {
    env = {
      DB: createMockD1(),
      AUTH_SECRET: 'super-secret-test-key-doce-certo',
      ENVIRONMENT: 'production',
    };
  });

  it('Deve bloquear acesso à API em produção antes do setup inicial', async () => {
    const statusRes = await app.request('/api/auth/status', {}, env);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const statusBody = (await statusRes.json()) as any;
    expect(statusRes.status).toBe(200);
    expect(statusBody.data.configured).toBe(false);

    const protectedRes = await app.request('/api/ingredients', {}, env);
    expect(protectedRes.status).toBe(401);
  });

  const signup = (body: object) =>
    app.request(
      '/api/auth/register',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
      env
    );

  it('Deve permitir cadastro público de várias contas e rejeitar e-mail repetido', async () => {
    const first = await signup({
      name: 'Ana Confeiteira',
      email: 'ana@docecerto.com.br',
      password: 'minha-senha-segura-123',
    });
    expect(first.status).toBe(201);
    const setCookieHeader = first.headers.get('set-cookie') ?? '';
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('SameSite=Strict');
    sessionCookie = setCookieHeader.split(';')[0];

    const second = await signup({
      name: 'Bia Doceira',
      email: 'bia@docecerto.com.br',
      password: 'outra-senha-1234',
    });
    expect(second.status).toBe(201);
    secondCookie = (second.headers.get('set-cookie') ?? '').split(';')[0];

    const dup = await signup({
      name: 'Ana de novo',
      email: 'ANA@docecerto.com.br',
      password: 'qualquer-senha-123',
    });
    expect(dup.status).toBe(409);
  });

  it('Deve isolar os dados de cada conta', async () => {
    const create = await app.request(
      '/api/ingredients',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
        body: JSON.stringify({
          name: 'Leite condensado',
          category: 'Laticínios',
          type: 'raw_material',
          purchase_price_cents: 650,
          purchase_quantity: 395,
          purchase_unit: 'g',
          reference_unit: 'g',
        }),
      },
      env
    );
    expect(create.status).toBe(201);

    const own = (await (
      await app.request('/api/ingredients', { headers: { Cookie: sessionCookie } }, env)
    ).json()) as { data: unknown[] };
    const other = (await (
      await app.request('/api/ingredients', { headers: { Cookie: secondCookie } }, env)
    ).json()) as { data: unknown[] };
    expect(own.data).toHaveLength(1);
    expect(other.data).toHaveLength(0);
  });

  it('Deve exigir cookie válido nas rotas protegidas e permitir acesso autenticado', async () => {
    const unauth = await app.request('/api/ingredients', {}, env);
    expect(unauth.status).toBe(401);

    const authOk = await app.request(
      '/api/ingredients',
      { headers: { Cookie: sessionCookie } },
      env
    );
    expect(authOk.status).toBe(200);
  });

  it('Deve validar login com senha incorreta (401) e correta (200) e suportar logout', async () => {
    const wrong = await app.request(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'ana@docecerto.com.br',
          password: 'senha-errada',
        }),
      },
      env
    );
    expect(wrong.status).toBe(401);

    const ok = await app.request(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'ana@docecerto.com.br',
          password: 'minha-senha-segura-123',
        }),
      },
      env
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get('set-cookie')).toContain('doce_certo_session=');

    const logout = await app.request('/api/auth/logout', { method: 'POST' }, env);
    expect(logout.status).toBe(200);
  });

  describe('Manter conectado', () => {
    const DAY = 60 * 60 * 24;
    const now = () => Math.floor(Date.now() / 1000);

    const login = async (remember?: boolean) => {
      const res = await app.request(
        '/api/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'ana@docecerto.com.br',
            password: 'minha-senha-segura-123',
            remember,
          }),
        },
        env
      );
      expect(res.status).toBe(200);
      return res.headers.get('set-cookie') ?? '';
    };
    const tokenOf = (cookie: string) => cookie.split(';')[0].split('=')[1];
    const sessionOf = async (cookie: string) =>
      (await verifySessionToken(tokenOf(cookie), env.AUTH_SECRET!))!;
    const status = (token: string) =>
      app.request('/api/auth/status', { headers: { Cookie: `doce_certo_session=${token}` } }, env);

    it('Deve guardar a sessão por 30 dias quando marcado, e também por padrão', async () => {
      for (const cookie of [await login(true), await login()]) {
        expect(cookie).toContain(`Max-Age=${DAY * 30}`);
        expect((await sessionOf(cookie)).exp).toBeGreaterThan(now() + DAY * 29);
      }
    });

    it('Deve usar cookie que some ao fechar o navegador quando desmarcado', async () => {
      const cookie = await login(false);
      expect(cookie).not.toMatch(/Max-Age|Expires/i);
      expect((await sessionOf(cookie)).exp).toBeLessThanOrEqual(now() + DAY / 2);
    });

    it('Deve renovar a sessão lembrada com o uso, inclusive as antigas', async () => {
      const { sub, email } = await sessionOf(await login(true));
      await env.DB.prepare(`UPDATE users SET updated_at = '2020-01-01T00:00:00.000Z'`).run();
      for (const remember of [true, undefined]) {
        const old = await signSessionToken({ sub, email, remember }, env.AUTH_SECRET!, DAY * 5);
        const renewed = (await status(old)).headers.get('set-cookie') ?? '';
        expect(renewed).toContain(`Max-Age=${DAY * 30}`);
      }
    });

    it('Não deve renovar sessão recente, temporária ou vencida', async () => {
      const { sub, email } = await sessionOf(await login(true));
      const sign = (remember: boolean, ttl: number) =>
        signSessionToken({ sub, email, remember }, env.AUTH_SECRET!, ttl);

      expect((await status(await sign(true, DAY * 30))).headers.get('set-cookie')).toBeNull();
      expect((await status(await sign(false, 600))).headers.get('set-cookie')).toBeNull();

      const expired = await status(await sign(true, -10));
      expect(expired.headers.get('set-cookie')).toBeNull();
      const body = (await expired.json()) as { data: { authenticated: boolean } };
      expect(body.data.authenticated).toBe(false);
    });
  });

  describe('Proteção da senha', () => {
    const post = (path: string, body: object, cookie = '') =>
      app.request(
        `/api/auth/${path}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify(body),
        },
        env
      );
    const cookieOf = (res: Response) => (res.headers.get('set-cookie') ?? '').split(';')[0];
    const canUse = async (cookie: string) =>
      (await app.request('/api/ingredients', { headers: { Cookie: cookie } }, env)).status === 200;

    it('Deve bloquear após 10 erros, só naquela conta, e liberar depois do prazo', async () => {
      const email = 'bia@docecerto.com.br';
      for (let i = 0; i < 10; i++) {
        expect((await post('login', { email, password: 'errada' })).status).toBe(401);
      }
      const blocked = await post('login', { email: 'BIA@docecerto.com.br', password: 'outra-senha-1234' });
      expect(blocked.status).toBe(429);
      expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);

      const other = { email: 'ana@docecerto.com.br', password: 'minha-senha-segura-123' };
      expect((await post('login', other)).status).toBe(200);

      await env.DB.prepare('UPDATE login_attempts SET expires_at = 0').run();
      expect((await post('login', { email, password: 'outra-senha-1234' })).status).toBe(200);
    });

    it('Deve zerar a contagem ao acertar a senha', async () => {
      const email = 'bia@docecerto.com.br';
      for (let round = 0; round < 2; round++) {
        for (let i = 0; i < 6; i++) await post('login', { email, password: 'errada' });
        expect((await post('login', { email, password: 'outra-senha-1234' })).status).toBe(200);
      }
    });

    it('Deve trocar a senha, manter este aparelho e desconectar os outros', async () => {
      const email = 'bia@docecerto.com.br';
      const old = { email, password: 'outra-senha-1234' };
      const here = cookieOf(await post('login', old));
      const elsewhere = cookieOf(await post('login', old));
      const { sub } = (await verifySessionToken(here.split('=')[1], env.AUTH_SECRET!))!;
      const legacy = await signSessionToken({ sub, email }, env.AUTH_SECRET!, 60 * 60 * 24 * 10);

      const change = (current_password: string, new_password: string, cookie = here) =>
        post('password', { current_password, new_password }, cookie);
      expect((await change('outra-senha-1234', 'senha-nova-987', '')).status).toBe(401);
      expect((await change('errada', 'senha-nova-987')).status).toBe(400);
      expect((await change('outra-senha-1234', 'curta')).status).toBe(400);
      expect(await canUse(elsewhere)).toBe(true);

      const changed = await change('outra-senha-1234', 'senha-nova-987');
      expect(changed.status).toBe(200);
      expect(await canUse(cookieOf(changed))).toBe(true);
      expect(await canUse(elsewhere)).toBe(false);
      expect(await canUse(`doce_certo_session=${legacy}`)).toBe(false);
      expect((await post('login', old)).status).toBe(401);
      expect((await post('login', { email, password: 'senha-nova-987' })).status).toBe(200);
    });
  });
});
