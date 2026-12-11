import {
  LayoutGrid,
  Wheat,
  BookOpen,
  Tag,
  BarChart3,
  SlidersHorizontal,
  LogOut,
  Cake,
  Calculator,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

interface LayoutProps {
  userName?: string | null;
  onLogout?: () => void;
}

const navItems = [
  { to: '/', label: 'Início', mobileLabel: 'Início', icon: LayoutGrid, end: true },
  { to: '/calculo', label: 'Cálculo rápido', mobileLabel: 'Calcular', icon: Calculator, end: false },
  { to: '/ingredientes', label: 'Ingredientes', mobileLabel: 'Insumos', icon: Wheat, end: false },
  { to: '/receitas', label: 'Receitas', mobileLabel: 'Receitas', icon: BookOpen, end: false },
  { to: '/produtos', label: 'Produtos', mobileLabel: 'Produtos', icon: Tag, end: false },
  { to: '/relatorios', label: 'Relatórios', mobileLabel: 'Relatórios', icon: BarChart3, end: false },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Início',
  '/ingredientes': 'Ingredientes',
  '/receitas': 'Receitas',
  '/produtos': 'Produtos e precificação',
  '/relatorios': 'Relatórios e backup',
  '/custos': 'Custos e taxas',
};

export function Layout({ userName, onLogout }: LayoutProps) {
  const location = useLocation();
  const displayName = userName?.trim() || 'Minha conta';
  const initial = displayName.charAt(0).toUpperCase();
  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'Início';

  return (
    <div className="min-h-screen bg-linen text-cocoa flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-[232px] bg-choco text-linen z-30" style={{ backgroundImage: "radial-gradient(circle at 0% 0%, rgba(214,69,107,0.18), transparent 45%), linear-gradient(180deg, #3F2519 0%, #2A1812 100%)" }}>
        <div className="h-16 px-5 flex items-center">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-berry to-copper text-white flex items-center justify-center shrink-0 shadow-lift rotate-[-6deg]">
              <Cake size={17} strokeWidth={2} />
            </div>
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
          <NavLink
            to="/custos"
            className={({ isActive }) =>
              `flex items-center gap-2.5 h-10 px-3 rounded-xl text-[13px] transition-colors ${
                isActive
                  ? 'bg-white/10 text-white font-medium ring-1 ring-white/10'
                  : 'text-linen/65 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <SlidersHorizontal size={15} className="text-linen/50 shrink-0" />
            <span>Custos e taxas</span>
          </NavLink>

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
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-berry to-copper text-white font-semibold text-[11px] flex items-center justify-center shrink-0">
                {initial}
              </div>
              <span className="text-xs text-linen/80 truncate">{displayName}</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[232px]">
        <header className="h-14 border-b border-linen-border/70 bg-linen/80 backdrop-blur-md sticky top-0 z-20 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 lg:hidden min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-berry to-copper text-white flex items-center justify-center shrink-0 rotate-[-6deg] shadow-soft">
              <Cake size={15} />
            </div>
            <span className="font-display text-lg font-semibold text-cocoa truncate">Doce Certo</span>
          </Link>

          <div className="hidden lg:flex items-center text-[13px] text-cocoa-secondary font-medium">
            {currentTitle}
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/custos"
              aria-label="Custos e taxas"
              className="lg:hidden p-2 rounded-full border border-linen-border bg-linen-surface text-cocoa-secondary hover:text-cocoa min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              <SlidersHorizontal size={16} />
            </Link>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sair"
                className="lg:hidden p-2 rounded-full border border-linen-border bg-linen-surface text-cocoa-secondary hover:text-alert min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-24 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 bg-linen-surface/95 backdrop-blur-md border-t border-linen-border pb-safe z-30 shadow-[0_-8px_24px_-16px_rgba(58,34,25,0.3)]"
      >
        <div className="grid grid-cols-6">
          {navItems.map(({ to, mobileLabel, icon: Icon, end }) => (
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
              <span className="text-[10px] leading-none">{mobileLabel}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
