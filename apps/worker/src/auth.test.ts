import { describe, it, expect, beforeAll } from 'vitest';
import app, { type Env } from './index.js';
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
});
