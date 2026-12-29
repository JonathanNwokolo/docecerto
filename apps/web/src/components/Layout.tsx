import {
  LayoutGrid,
  Wheat,
  BookOpen,
  Tag,
  BarChart3,
  SlidersHorizontal,
  LogOut,
  UserRound,
  Calculator,
  Menu,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { usePresence } from '../utils/usePresence';

interface LayoutProps {
  userName?: string | null;
  onLogout?: () => void;
}

const navItems = [
  { to: '/', label: 'Calcular', icon: Calculator, end: true },
  { to: '/produtos', label: 'Meus doces', icon: Tag, end: false },
  { to: '/ingredientes', label: 'Meus ingredientes', icon: Wheat, end: false },
];

/** Useful, but not needed to find a price: kept out of the main menu */
const moreItems = [
  { to: '/resumo', label: 'Resumo', icon: LayoutGrid },
  { to: '/receitas', label: 'Receitas', icon: BookOpen },
  { to: '/relatorios', label: 'Relatórios e backup', icon: BarChart3 },
  { to: '/custos', label: 'Custos e taxas', icon: SlidersHorizontal },
  { to: '/conta', label: 'Minha conta', icon: UserRound },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Calcular',
  '/resumo': 'Resumo',
  '/ingredientes': 'Meus ingredientes',
  '/receitas': 'Receitas',
  '/produtos': 'Meus doces',
  '/relatorios': 'Relatórios e backup',
  '/custos': 'Custos e taxas',
  '/conta': 'Minha conta',
};

export function Layout({ userName, onLogout }: LayoutProps) {
  const location = useLocation();
  const displayName = userName?.trim() || 'Minha conta';
  const initial = displayName.charAt(0).toUpperCase();
  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'Calcular';
  const [menuOpen, setMenuOpen] = useState(false);

  const menu = usePresence(menuOpen, 160);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <div className="paper min-h-screen text-cocoa flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-[232px] bg-choco text-linen z-30" style={{ backgroundImage: "radial-gradient(circle at 0% 0%, rgba(214,69,107,0.18), transparent 45%), linear-gradient(180deg, #3F2519 0%, #2A1812 100%)" }}>
        <div className="h-16 px-5 flex items-center">
          <Link to="/" className="flex items-center gap-2.5">
<img src="/favicon.svg" alt="" className="w-10 h-10 shrink-0 rotate-[-6deg] drop-shadow-lg" />
            <span className="font-display text-xl font-semibold tracking-tight text-white">Doce Certo</span>
          </Link>
        </div>

        <nav aria-label="Menu principal" className="p-3 flex-1 space-y-0.5">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 h-10 px-3 rounded-xl text-[13px] transition-colors ${
                  isActive
                    ? 'bg-white/10 text-white font-medium ring-1 ring-white/10'
                    : 'text-linen/65 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={16}
                    strokeWidth={isActive ? 2 : 1.75}
                    className={isActive ? 'text-[#F2A66B] shrink-0' : 'text-linen/50 shrink-0'}
                  />
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-0.5">
          {moreItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 h-10 px-3 rounded-xl text-[13px] transition-colors ${
                  isActive
                    ? 'bg-white/10 text-white font-medium ring-1 ring-white/10'
                    : 'text-linen/65 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon size={15} className="text-linen/50 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-2.5 h-10 px-3 rounded-xl text-[13px] text-linen/65 hover:bg-white/5 hover:text-[#F7A3B8] transition-colors"
            >
              <LogOut size={15} className="shrink-0" />
              <span>Sair</span>
            </button>
          )}

          {userName && (
            <div className="pt-3 mt-2 border-t border-white/10 flex items-center gap-2 px-2">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-berry to-copper text-white font-semibold text-xs flex items-center justify-center shrink-0">
                {initial}
              </div>
              <span className="text-xs text-linen/80 truncate">{displayName}</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 lg:pl-[232px]">
        <header className="h-14 border-b border-linen-border/70 bg-linen/80 backdrop-blur-md sticky top-0 z-20 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 lg:hidden min-w-0">
<img src="/favicon.svg" alt="" className="w-9 h-9 shrink-0 rotate-[-6deg] drop-shadow" />
            <span className="font-display text-lg font-semibold text-cocoa truncate">Doce Certo</span>
          </Link>

          <div className="hidden lg:flex items-center text-[13px] text-cocoa-secondary font-medium">
            {currentTitle}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-controls="menu-mais"
              className="lg:hidden h-10 px-3.5 rounded-full border border-linen-border bg-linen-surface text-cocoa-secondary text-xs font-medium inline-flex items-center gap-1.5"
            >
              {menuOpen ? <X size={16} /> : <Menu size={16} />}
              Mais
            </button>
          </div>
        </header>

        {menu.mounted && (
          <>
            <button
              type="button"
              aria-label="Fechar menu"
              data-closing={menu.closing || undefined}
              className="menu-scrim lg:hidden fixed inset-0 z-30 bg-cocoa/25"
              onClick={() => setMenuOpen(false)}
            />
            <nav
              id="menu-mais"
              aria-label="Mais opções"
              data-closing={menu.closing || undefined}
              className="menu-pop lg:hidden fixed top-[60px] right-3 z-40 w-60 bg-white border border-linen-border rounded-2xl shadow-lift p-1.5"
            >
              {moreItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 h-11 px-3 rounded-xl text-sm ${
                      isActive ? 'bg-copper-soft text-copper font-medium' : 'text-cocoa hover:bg-linen'
                    }`
                  }
                >
                  <Icon size={16} />
                  {label}
                </NavLink>
              ))}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full flex items-center gap-3 h-11 px-3 rounded-xl text-sm text-cocoa hover:bg-linen border-t border-linen-border mt-1"
                >
                  <LogOut size={16} />
                  Sair
                </button>
              )}
            </nav>
          </>
        )}

        <main className="flex-1 w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-24 lg:pb-12">
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 bg-linen-surface/95 backdrop-blur-md border-t border-linen-border pb-safe z-30 shadow-[0_-8px_24px_-16px_rgba(58,34,25,0.3)]"
      >
        <div className="grid grid-cols-3">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-2.5 min-h-[54px] transition-colors ${
                  isActive ? 'text-copper font-medium' : 'text-cocoa-subtle'
                }`
              }
            >
              <Icon size={18} strokeWidth={1.8} />
              <span className="text-xs leading-none">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
