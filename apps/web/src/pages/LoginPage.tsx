import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../services/api';

interface LoginPageProps {
  mode: 'login' | 'setup';
  onAuthenticated: () => Promise<void> | void;
}

export function LoginPage({ mode: initialMode, onAuthenticated }: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'setup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      setSubmitting(true);
      if (mode === 'setup') {
        await api.register({
          name: name.trim(),
          email: email.trim(),
          password,
        });
      } else {
        await api.login({
          email: email.trim(),
          password,
        });
      }
      await onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao autenticar');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-[#1D140F] text-white flex flex-col lg:items-center lg:justify-center lg:p-8">
      {/* Full-bleed atmospheric photography background */}
      <img
        src="/hero-brigadeiros.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover scale-105 opacity-55"
      />

      {/* Warm cocoa & caramel vignette overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 75% 45%, rgba(180, 105, 39, 0.24) 0%, rgba(29, 20, 15, 0.72) 55%, rgba(20, 13, 10, 0.92) 100%)',
        }}
      />

      {/* Main content container */}
      <div className="relative z-10 w-full flex-1 flex flex-col lg:flex-none lg:max-w-[1040px] lg:grid lg:grid-cols-[1.1fr_420px] lg:gap-16 lg:items-center">
        {/* Mobile hero: brand over the photo */}
        <section className="lg:hidden flex flex-col items-center justify-end text-center px-6 pt-14 pb-10 min-h-[38dvh]">
          <img src="/favicon.svg" alt="" className="w-20 h-20 rotate-[-6deg] drop-shadow-[0_10px_24px_rgba(0,0,0,0.45)]" />
          <h1 className="font-display mt-4 text-[34px] font-semibold leading-none text-white">Doce Certo</h1>
          <p className="mt-2 text-sm text-[#F2D8C2]">Precifique com clareza. Venda com lucro.</p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md ring-1 ring-white/15 px-3.5 py-1.5 text-xs text-white/90">
            <span>Brigadeiro: custo R$ 1,20</span>
            <span className="text-white/40">→</span>
            <span className="font-semibold text-[#F7B98A]">venda a R$ 3,50</span>
          </div>
        </section>

        {/* Left: headline + worked example */}
        <section className="hidden lg:flex flex-col gap-8 pr-6">
          <div className="flex items-center gap-3">
            <img src="/favicon.svg" alt="" className="w-11 h-11 rotate-[-6deg] drop-shadow-lg" />
            <span className="font-display text-2xl font-semibold text-white">Doce Certo</span>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-[46px] font-semibold leading-[1.05] tracking-tight text-[#FAF7F2] max-w-lg">
              Quanto custa, de verdade, a sua caixa de brigadeiros?
            </h1>
            <p className="text-[15px] text-[#E6DDD4]/85 max-w-md leading-relaxed">
              Ponha o preço dos ingredientes, e o Doce Certo mostra o custo de cada doce e quanto
              sobra depois das taxas.
            </p>
          </div>

          {/* Worked example (illustrative numbers) */}
          <div className="max-w-sm border-t border-white/20 pt-4 text-sm text-[#FAF7F2]">
            <p className="text-xs text-[#E6DDD4]/70 mb-3">
              Exemplo: brigadeiro tradicional, receita de 12
            </p>
            <dl className="space-y-1.5 tabular-nums">
              <div className="flex justify-between">
                <dt className="text-[#E6DDD4]/80">Custo da receita</dt>
                <dd>R$ 14,40</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#E6DDD4]/80">Custo por unidade</dt>
                <dd>R$ 1,20</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#E6DDD4]/80">Vendendo a R$ 3,50</dt>
                <dd className="font-semibold text-[#E8B884]">sobra 66%</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Right: login card */}
        <section className="relative flex-1 lg:flex-none w-full lg:max-w-[420px] mx-auto bg-[#FFFCF8] text-cocoa rounded-t-[32px] lg:rounded-2xl px-6 pt-8 pb-10 sm:px-8 lg:p-8 shadow-[0_-16px_40px_rgba(0,0,0,0.35)] lg:shadow-[0_20px_50px_rgba(0,0,0,0.4)] space-y-6">
          <div aria-hidden="true" className="lg:hidden absolute top-3 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-linen-border" />
          <div>
            <h2 className="font-display text-[26px] font-semibold text-cocoa leading-tight">
              {mode === 'setup' ? 'Criar conta' : 'Entrar'}
            </h2>
            <p className="text-sm text-cocoa-secondary mt-1">
              {mode === 'setup'
                ? 'Leva menos de um minuto. Seus dados ficam só na sua conta.'
                : 'Seus ingredientes, receitas e preços estão aqui.'}
            </p>
          </div>

          {error && (
            <div className="bg-alert-soft border border-alert-border text-alert rounded-lg p-3 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'setup' && (
              <div>
                <label className="block text-xs font-medium text-cocoa-secondary mb-1.5">
                  Seu nome
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Mariana"
                  className="input-editorial h-11"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-cocoa-secondary mb-1.5">
                E-mail
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@email.com"
                className="input-editorial h-11"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-cocoa-secondary mb-1.5">
                Senha {mode === 'setup' ? '(mínimo 8 caracteres)' : ''}
              </label>
              <input
                type="password"
                required
                minLength={mode === 'setup' ? 8 : 1}
                autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-editorial h-11"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full h-11 text-sm rounded-lg mt-1"
            >
              <span>{submitting ? 'Aguarde...' : mode === 'setup' ? 'Criar conta e entrar' : 'Entrar'}</span>
              <ArrowRight size={15} />
            </button>
          </form>

          <p className="text-sm text-cocoa-secondary pt-3 border-t border-linen-border">
            {mode === 'setup' ? 'Já tem conta?' : 'Ainda não tem conta?'}{' '}
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode(mode === 'setup' ? 'login' : 'setup');
              }}
              className="font-medium text-copper hover:underline"
            >
              {mode === 'setup' ? 'Entrar' : 'Criar conta'}
            </button>
          </p>
        </section>
      </div>
    </div>
  );
}
