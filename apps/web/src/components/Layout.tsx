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
      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-[232px] bg-linen-sidebar border-r border-linen-border z-30">
        <div className="h-14 px-4 flex items-center border-b border-linen-border">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-copper text-white flex items-center justify-center shrink-0">
              <Cake size={15} strokeWidth={2} />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-cocoa">Doce Certo</span>
          </Link>
        </div>

        <nav aria-label="Menu principal" className="p-3 flex-1 space-y-0.5">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 h-9 px-2.5 rounded-md text-[13px] transition-colors ${
                  isActive
                    ? 'bg-white text-cocoa font-medium shadow-editorial border border-linen-border/80'
                    : 'text-cocoa-secondary hover:bg-linen-hover/70 hover:text-cocoa'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={16}
                    strokeWidth={isActive ? 2 : 1.75}
                    className={isActive ? 'text-copper shrink-0' : 'text-cocoa-subtle shrink-0'}
                  />
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-linen-border space-y-0.5">
          <NavLink
            to="/custos"
            className={({ isActive }) =>
              `flex items-center gap-2.5 h-9 px-2.5 rounded-md text-[13px] transition-colors ${
                isActive
                  ? 'bg-white text-cocoa font-medium shadow-editorial border border-linen-border/80'
                  : 'text-cocoa-secondary hover:bg-linen-hover/70 hover:text-cocoa'
              }`
            }
          >
            <SlidersHorizontal size={15} className="text-cocoa-subtle shrink-0" />
            <span>Custos e taxas</span>
          </NavLink>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-2.5 h-9 px-2.5 rounded-md text-[13px] text-cocoa-secondary hover:bg-alert-soft hover:text-alert transition-colors"
            >
              <LogOut size={15} className="shrink-0" />
              <span>Sair</span>
            </button>
          )}

          {userName && (
            <div className="pt-2 mt-2 border-t border-linen-border flex items-center gap-2 px-2">
              <div className="w-6 h-6 rounded-full bg-copper-soft text-copper font-semibold text-[11px] flex items-center justify-center shrink-0">
                {initial}
              </div>
              <span className="text-xs text-cocoa-secondary truncate">{displayName}</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[232px]">
        <header className="h-14 border-b border-linen-border bg-white/90 backdrop-blur-sm sticky top-0 z-20 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 lg:hidden min-w-0">
            <div className="w-7 h-7 rounded-md bg-copper text-white flex items-center justify-center shrink-0">
              <Cake size={14} />
            </div>
            <span className="text-[15px] font-semibold text-cocoa truncate">Doce Certo</span>
          </Link>

          <div className="hidden lg:flex items-center text-[13px] text-cocoa-secondary font-medium">
            {currentTitle}
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/custos"
              aria-label="Custos e taxas"
              className="lg:hidden p-2 rounded-md border border-linen-border bg-white text-cocoa-secondary hover:text-cocoa min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              <SlidersHorizontal size={16} />
            </Link>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sair"
                className="lg:hidden p-2 rounded-md border border-linen-border bg-white text-cocoa-secondary hover:text-alert min-h-[36px] min-w-[36px] flex items-center justify-center"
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
        className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-linen-border pb-safe z-30"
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
