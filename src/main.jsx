import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import './index.css';
import './styles/organizador-wallpaper.css';
import App from './App.jsx';
import { LanguageProvider } from './components/LanguageContext.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { ConfirmProvider } from './context/ConfirmContext.jsx';
import { TenantProvider } from './context/TenantContext.jsx';
import GlobalCordelToastHost from './components/common/GlobalCordelToastHost.jsx';
import { installChunkErrorRecovery } from './utils/chunkRecovery.js';

// ✂️ Nettoyage silencieux et immédiat du paramètre de cache-busting (_upd) dans l'URL
if (typeof window !== 'undefined') {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('_upd')) {
      url.searchParams.delete('_upd');
      const cleanUrl = url.pathname + (url.search ? url.search : '') + url.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  } catch {}
}

if (typeof window !== 'undefined') {
  installChunkErrorRecovery();

  // Demande de mise à jour du Service Worker uniquement en cas de montée de version réelle
  // (sans supprimer CacheStorage sous les pieds d'un Worker encore actif)
  try {
    const CURRENT_VERSION = import.meta.env.VITE_APP_VERSION || '2.0.0';
    const storedVersion = localStorage.getItem('app_build_version');

    if (storedVersion && storedVersion !== CURRENT_VERSION) {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          registrations.forEach((registration) => {
            registration.update().catch(() => {});
          });
        }).catch(() => {});
      }
    }
    localStorage.setItem('app_build_version', CURRENT_VERSION);
    localStorage.removeItem('app_build_timestamp');
  } catch {}
}

// Montage résilient de l'application React enveloppée au sommet par l'ErrorBoundary global
const rootElement = typeof document !== 'undefined' ? document.getElementById('root') : null;

if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary title="Initialisation de l'application">
        <TenantProvider>
          <HelmetProvider>
            <LanguageProvider>
              <ConfirmProvider>
                <App />
                <GlobalCordelToastHost />
              </ConfirmProvider>
            </LanguageProvider>
          </HelmetProvider>
        </TenantProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
} else {
  console.error("Élément racine #root introuvable dans le DOM.");
}

