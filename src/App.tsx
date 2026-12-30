import React, { useEffect, useState } from 'react';
import { Sidebar, type NavRoute } from './components/Sidebar';
import { ToastProvider } from './components/Toast';
import { DashboardPage } from './pages/DashboardPage';
import { QuoteBuilderPage } from './pages/QuoteBuilderPage';
import { QuotesListPage } from './pages/QuotesListPage';
import { ServiceOrdersPage } from './pages/ServiceOrdersPage';
import { ProductsPage } from './pages/ProductsPage';
import { ClientsPage } from './pages/ClientsPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';
import type { User } from './shared/types';

export function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem('orcamentotop_user');
      return saved ? (JSON.parse(saved) as User) : null;
    } catch {
      return null;
    }
  });
  const [route, setRoute] = useState<NavRoute>('dashboard');
  const [editQuoteId, setEditQuoteId] = useState<number | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    localStorage.setItem('orcamentotop_user', JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('orcamentotop_user');
  };

  const navigate = (next: NavRoute) => {
    if (next === 'new-quote') {
      setEditQuoteId(null);
    }
    setRoute(next);
  };

  const handleEditQuote = (id: number) => {
    setEditQuoteId(id);
    setRoute('new-quote');
  };

  if (!currentUser) {
    return (
      <ToastProvider>
        <LoginPage onLogin={handleLogin} />
      </ToastProvider>
    );
  }

  return (
    <ToastProvider>
      <div className="min-h-screen flex bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
        <Sidebar
          active={route}
          onNavigate={navigate}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          currentUser={currentUser}
          onLogout={handleLogout}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {route === 'dashboard' && (
            <DashboardPage
              onNewQuote={() => navigate('new-quote')}
              onEditQuote={handleEditQuote}
              onOpenOS={() => navigate('service-orders')}
            />
          )}
          {route === 'new-quote' && (
            <QuoteBuilderPage
              editQuoteId={editQuoteId}
              onDoneNavigate={(target) => navigate(target)}
            />
          )}
          {route === 'quotes' && (
            <QuotesListPage
              onNewQuote={() => navigate('new-quote')}
              onEditQuote={handleEditQuote}
              onOpenOS={() => navigate('service-orders')}
            />
          )}
          {route === 'service-orders' && <ServiceOrdersPage />}
          {route === 'products' && <ProductsPage />}
          {route === 'clients' && <ClientsPage />}
          {route === 'settings' && <SettingsPage currentUser={currentUser} />}
        </main>
      </div>
    </ToastProvider>
  );
}

export default App;
