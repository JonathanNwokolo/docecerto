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
import { api, type AuthStatusDTO } from './services/api';
import { clearStoredForm } from './utils/calcForm';

function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusDTO | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setAuthStatus(status);
    } catch {
      setAuthStatus({ configured: false, authenticated: false, user: null });
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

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

  if (!authStatus?.configured) {
    return <LoginPage mode="setup" onAuthenticated={refreshAuth} />;
  }

  if (!authStatus.authenticated) {
    return <LoginPage mode="login" onAuthenticated={refreshAuth} />;
  }

  return (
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
