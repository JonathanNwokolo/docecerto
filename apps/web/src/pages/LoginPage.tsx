import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { LoginBackdrop } from '../components/LoginBackdrop';
import { PriceDemo } from '../components/PriceDemo';
import { api } from '../services/api';

interface LoginPageProps {
  mode: 'login' | 'setup';
  /** Why the person is back here, when it was not their choice */
  notice?: string;
  onAuthenticated: () => Promise<void> | void;
}

const HEADLINE = ['Quanto custa,', 'de verdade, a sua', 'caixa de brigadeiros?'];

const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as React.CSSProperties;

export function LoginPage({ mode: initialMode, notice, onAuthenticated }: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'setup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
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
          remember,
        });
      } else {
        await api.login({
          email: email.trim(),
          password,
          remember,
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
      <LoginBackdrop />

      {/* Main content container */}
      <div className="relative z-10 w-full flex-1 flex flex-col lg:flex-none lg:max-w-[1040px] lg:grid lg:grid-cols-[1.1fr_420px] lg:gap-16 lg:items-center">
        {/* Mobile hero: brand over the photo */}
        <section className="lg:hidden flex flex-col items-center justify-end text-center px-6 pt-14 pb-10 min-h-[38dvh]">
          <img src="/favicon.svg" alt="" className="login-logo w-20 h-20 rotate-[-6deg] drop-shadow-[0_10px_24px_rgba(0,0,0,0.45)]" />
          <h1 className="font-display mt-4 text-[34px] font-semibold leading-tight text-white">
            <span className="reveal-line" style={delay(120)}>
              <span>Doce Certo</span>
            </span>
          </h1>
          <p className="login-rise mt-2 text-sm text-[#F2D8C2]" style={delay(260)}>Precifique com clareza. Venda com lucro.</p>
          <div
            className="login-rise mt-5 inline-flex items-center gap-2 rounded-full bg-[#1D140F]/70 ring-1 ring-white/15 px-3.5 py-1.5 text-xs text-white/90"
            style={delay(360)}
          >
            <span>Brigadeiro: custo R$ 1,20</span>
            <span className="text-white/40">→</span>
            <span className="font-semibold text-[#F7B98A]">venda a R$ 3,50</span>
          </div>
        </section>

        {/* Left: headline + worked example */}
        <section className="hidden lg:flex flex-col gap-8 pr-6">
          <div className="flex items-center gap-3">
            <img src="/favicon.svg" alt="" className="login-logo w-11 h-11 rotate-[-6deg] drop-shadow-lg" />
            <span className="login-rise font-display text-2xl font-semibold text-white" style={delay(100)}>Doce Certo</span>
          </div>

          <div className="space-y-4">
            <h1 className="font-display text-[50px] font-semibold leading-[1.05] tracking-tight text-[#FAF7F2]">
              {HEADLINE.map((line, i) => (
                <span key={line} className="reveal-line" style={delay(150 + i * 110)}>
                  <span>{line} </span>
                </span>
              ))}
            </h1>
            <p className="login-rise text-[15px] text-[#E6DDD4] max-w-md leading-relaxed" style={delay(520)}>
              Ponha o preço dos ingredientes, e o Doce Certo mostra o custo de cada doce e quanto
              sobra depois das taxas.
            </p>
          </div>

          <div className="login-rise" style={delay(640)}>
            <PriceDemo />
          </div>
        </section>

        {/* Right: login card */}
        <section className="login-card relative flex-1 lg:flex-none w-full lg:max-w-[420px] mx-auto bg-[#FFFCF8] text-cocoa rounded-t-[32px] lg:rounded-2xl px-6 pt-8 pb-10 sm:px-8 lg:p-8 shadow-[0_-16px_40px_rgba(0,0,0,0.35)] lg:shadow-[0_20px_50px_rgba(0,0,0,0.4)] space-y-6">
          <div aria-hidden="true" className="lg:hidden absolute top-3 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-linen-border" />
          <div key={mode} className="login-swap lg:!mt-0">
            <h2 className="font-display text-[26px] font-semibold text-cocoa leading-tight">
              {mode === 'setup' ? 'Criar conta' : 'Entrar'}
            </h2>
            <p className="text-sm text-cocoa-secondary mt-1">
              {mode === 'setup'
                ? 'Leva menos de um minuto. Seus dados ficam só na sua conta.'
                : 'Seus ingredientes, receitas e preços estão aqui.'}
            </p>
          </div>

          {notice && !error && (
            <p role="status" className="rounded-xl bg-copper-soft p-3 text-sm text-cocoa">
              {notice}
            </p>
          )}

          {error && (
            <div role="alert" className="login-swap bg-alert-soft border border-alert-border text-alert rounded-lg p-3 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="collapse-row" data-open={mode === 'setup'}>
              <div>
                <label htmlFor="login-name" className="block text-xs font-medium text-cocoa-secondary mb-1.5">
                  Seu nome
                </label>
                <input
                  id="login-name"
                  type="text"
                  required
                  disabled={mode !== 'setup'}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Mariana"
                  className="input-editorial h-11 mb-4"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-cocoa-secondary mb-1.5">
                E-mail
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@email.com"
                className="input-editorial h-11"
              />
            </div>

            <div className="mt-4">
              <label htmlFor="login-password" className="block text-xs font-medium text-cocoa-secondary mb-1.5">
                Senha {mode === 'setup' ? '(mínimo 8 caracteres)' : ''}
              </label>
              <input
                id="login-password"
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

            <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-cocoa-secondary">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-[18px] w-[18px] shrink-0 cursor-pointer accent-copper"
              />
              Manter conectado neste aparelho
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary group w-full h-11 text-sm rounded-lg mt-2"
            >
              <span>{submitting ? 'Aguarde...' : mode === 'setup' ? 'Criar conta e entrar' : 'Entrar'}</span>
              <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-1" />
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
