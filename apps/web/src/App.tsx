import { useCallback, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Sidebar } from './components/layout/Sidebar';
import { MainArea } from './components/layout/MainArea';
import { useAppStore } from './store/app-store';
import { InstallGate } from './components/InstallGate';
import { ContextMenu, type ContextMenuState } from './components/shared/ContextMenu';
import { getConversations } from './lib/api';
import { normalizeConversation } from './lib/normalize';
import { LandingPage } from './landing/LandingPage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 10_000, retry: 1 } },
});

function AppLayout() {
  const theme = useAppStore((s) => s.theme);
  const setConversations = useAppStore((s) => s.setConversations);
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    getConversations()
      .then(({ conversations }) => {
        setConversations(conversations.map(normalizeConversation));
      })
      .catch(() => {/* backend may not be running yet */});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY });
  }, []);

  return (
    <div
      onContextMenu={handleContextMenu}
      style={{
        display: 'flex', height: '100vh', width: '100vw',
        overflow: 'hidden', background: 'var(--bg-primary)',
      }}
    >
      <Sidebar />
      <MainArea />
      <ContextMenu menu={ctxMenu} onClose={() => setCtxMenu(null)} />
    </div>
  );
}

function AppInner() {
  return (
    <InstallGate>
      <AppLayout />
    </InstallGate>
  );
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function getRoute(): 'landing' | 'app' {
  if (typeof window === 'undefined') return 'landing';
  if (isStandalone()) return 'app';
  const p = window.location.pathname;
  if (p === '/' || p === '') return 'landing';
  return 'app';
}

function App() {
  const [route, setRoute] = useState<'landing' | 'app'>(getRoute);

  useEffect(() => {
    const onPop = () => setRoute(getRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigateToApp = useCallback(() => {
    if (window.location.pathname !== '/app') {
      window.history.pushState({}, '', '/app');
    }
    setRoute('app');
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {route === 'landing' ? (
        <LandingPage onNavigateToApp={navigateToApp} />
      ) : (
        <AppInner />
      )}
    </QueryClientProvider>
  );
}

export default App;
