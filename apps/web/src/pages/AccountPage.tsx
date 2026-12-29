import { useState } from 'react';
import { Check, LogOut } from 'lucide-react';
import { api, type AuthStatusDTO } from '../services/api';

const MIN_LENGTH = 8;

interface AccountPageProps {
  user: AuthStatusDTO['user'];
  onLogout: () => void;
}

export function AccountPage({ user, onLogout }: AccountPageProps) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setChanged(false);
    try {
      setSaving(true);
      await api.changePassword({ current_password: current, new_password: next });
      setCurrent('');
      setNext('');
      setVisible(false);
      setChanged(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível trocar a senha.');
    } finally {
      setSaving(false);
    }
  }

  const type = visible ? 'text' : 'password';

  return (
    <div className="mx-auto max-w-[560px] space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-cocoa">Minha conta</h1>
        <p className="mt-0.5 text-sm text-cocoa-secondary">Seus dados de acesso ao Doce Certo.</p>
      </header>

      <section className="editorial-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="min-w-0">
          <p className="font-display truncate text-xl font-semibold text-cocoa">
            {user?.name?.trim() || 'Minha conta'}
          </p>
          <p className="truncate text-sm text-cocoa-secondary">{user?.email}</p>
        </div>
        <button type="button" onClick={onLogout} className="btn-secondary">
          <LogOut size={14} />
          <span>Sair</span>
        </button>
      </section>

      <form onSubmit={handleSubmit} className="editorial-card space-y-4 p-6">
        <div>
          <h2 className="text-base font-semibold text-cocoa">Trocar senha</h2>
          <p className="mt-0.5 text-sm text-cocoa-secondary">
            Os outros aparelhos conectados vão precisar entrar de novo.
          </p>
        </div>

        {/* Lets password managers know which account this is */}
        <input type="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden />

        <div>
          <label htmlFor="current-password" className="field-label">
            Senha atual
          </label>
          <input
            id="current-password"
            type={type}
            required
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className="input-editorial"
          />
        </div>
        <div>
          <label htmlFor="new-password" className="field-label">
            Nova senha (mínimo {MIN_LENGTH} caracteres)
          </label>
          <input
            id="new-password"
            type={type}
            required
            minLength={MIN_LENGTH}
            maxLength={128}
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className="input-editorial"
          />
        </div>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-cocoa-secondary">
          <input
            type="checkbox"
            checked={visible}
            onChange={(e) => setVisible(e.target.checked)}
            className="h-[18px] w-[18px] shrink-0 cursor-pointer accent-copper"
          />
          Mostrar as senhas
        </label>

        {error && (
          <p role="alert" className="notice-alert">
            {error}
          </p>
        )}
        {changed && (
          <p role="status" className="notice-ok">
            <Check size={15} className="shrink-0" /> Senha trocada. Este aparelho continua conectado.
          </p>
        )}

        <button type="submit" disabled={saving} className="btn-primary !h-11 w-full !text-sm sm:w-auto">
          {saving ? 'Trocando...' : 'Trocar senha'}
        </button>
      </form>
    </div>
  );
}
