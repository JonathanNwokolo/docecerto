import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { IngredientsPage } from './pages/IngredientsPage';
import { RecipesPage } from './pages/RecipesPage';
import { ProductsPage } from './pages/ProductsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { QuickCalcPage } from './pages/QuickCalcPage';
import { LoginPage } from './pages/LoginPage';
import { AccountPage } from './pages/AccountPage';
import { ConfirmProvider } from './components/ConfirmDialog';
import { api, SESSION_ENDED_EVENT, type AuthStatusDTO } from './services/api';
import { clearStoredForm } from './utils/calcForm';

function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusDTO | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [unreachable, setUnreachable] = useState(false);

  const refreshAuth = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setAuthStatus(status);
      if (status.authenticated) setSessionEnded(false);
      setUnreachable(false);
    } catch {
      // The session may still be valid: asking for the password again would be wrong
      setUnreachable(true);
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  // The calculation in progress stays saved on the device, so nothing typed there is lost
  useEffect(() => {
    function onSessionEnded() {
      setSessionEnded(true);
      setAuthStatus({ configured: true, authenticated: false, user: null });
    }
    window.addEventListener(SESSION_ENDED_EVENT, onSessionEnded);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onSessionEnded);
  }, []);

  async function handleLogout() {
    try {
      await api.logout();
      clearStoredForm();
    } finally {
      await refreshAuth();
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-linen flex items-center justify-center text-cocoa-secondary text-sm">
        Preparando seu ateliê...
      </div>
    );
  }

  if (unreachable) {
    return (
      <div className="paper min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <div role="alert">
          <h1 className="font-display text-2xl font-semibold text-cocoa">Não foi possível conectar</h1>
          <p className="mt-2 text-sm text-cocoa-secondary">
            Confira sua internet e tente de novo em instantes.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setCheckingAuth(true);
            refreshAuth();
          }}
        >
          Tentar de novo
        </button>
      </div>
    );
  }

  if (!authStatus?.configured) {
    return <LoginPage mode="setup" onAuthenticated={refreshAuth} />;
  }

  if (!authStatus.authenticated) {
    return (
      <LoginPage
        mode="login"
        notice={sessionEnded ? 'Sua sessão terminou. Entre de novo para continuar.' : undefined}
        onAuthenticated={refreshAuth}
      />
    );
  }

  return (
    <ConfirmProvider>
      <BrowserRouter>
        <Routes>
          <Route
            element={
              <Layout
                userName={authStatus?.user?.name}
                onLogout={authStatus?.authenticated ? handleLogout : undefined}
              />
            }
          >
            <Route index element={<QuickCalcPage />} />
            <Route path="/calculo" element={<Navigate to="/" replace />} />
            <Route path="/resumo" element={<DashboardPage userName={authStatus?.user?.name} />} />
            <Route path="/ingredientes" element={<IngredientsPage />} />
            <Route path="/receitas" element={<RecipesPage />} />
            <Route path="/produtos" element={<ProductsPage />} />
            <Route path="/relatorios" element={<ReportsPage />} />
            <Route path="/custos" element={<SettingsPage />} />
            <Route
              path="/conta"
              element={<AccountPage user={authStatus.user} onLogout={handleLogout} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfirmProvider>
  );
}

export default App;
