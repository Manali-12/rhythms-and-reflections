import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { App } from './app/App';
/* Layered CSS: tokens → component styles → dark palette (order matters). */
import './styles/tokens.css';
import './index.css';
import './styles/dark.css';
import './styles/patterns.css';

/* Paint theme, appearance (light|dark), calm/punchy, and surface pattern before
   React mounts (no flash). Appearance respects system preference on first load
   when the user has never chosen; Calm/Punch stays independent via data-mode. */
try {
  const root = document.documentElement;
  root.dataset.theme = localStorage.getItem('rr-theme') || 'cream';

  const savedMode = localStorage.getItem('rr-mode');
  const appearance =
    savedMode === 'dark' || savedMode === 'light'
      ? savedMode
      : window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
  root.dataset.appearance = appearance;
  root.dataset.scheme = appearance; // alias for existing CSS selectors
  if (!savedMode) {
    try {
      localStorage.setItem('rr-mode', appearance);
    } catch {
      /* ignore */
    }
  }

  root.dataset.mode = localStorage.getItem('rr-ui-mode') === 'punchy' ? 'punchy' : 'calm';
  root.dataset.pattern = localStorage.getItem('rr-pattern') || 'none';
} catch {
  /* ignore */
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: true, refetchOnReconnect: true, staleTime: 10_000 },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
        <Toaster position="bottom-right" richColors closeButton toastOptions={{ style: { borderRadius: '14px' } }} />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);

// PWA service worker: production only. In dev, remove any old registration/cache
// (older builds registered a cache-first worker here, which could serve a stale shell).
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    });
  } else {
    (async () => {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        const keys = await caches.keys();
        const stale = regs.length > 0 || keys.some((k) => k.startsWith('rr-shell'));
        if (!stale) return;
        await Promise.all(regs.map((r) => r.unregister()));
        await Promise.all(keys.filter((k) => k.startsWith('rr-shell')).map((k) => caches.delete(k)));
        window.location.reload();
      } catch {
        /* ignore */
      }
    })();
  }
}
