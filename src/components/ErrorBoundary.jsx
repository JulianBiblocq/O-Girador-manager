import React from 'react';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { translateStandalone } from '../utils/standaloneI18n';
import { isDemoMode } from '../demo/demoManager';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      prevResetKey: props.resetKey,
      prevTitle: props.title
    };
  }

  static getDerivedStateFromProps(nextProps, prevState) {
    if (
      nextProps.resetKey !== prevState.prevResetKey ||
      nextProps.title !== prevState.prevTitle
    ) {
      return {
        hasError: false,
        error: null,
        errorInfo: null,
        prevResetKey: nextProps.resetKey,
        prevTitle: nextProps.title
      };
    }
    return null;
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  sendTelemetry = (errorType, error, errorInfo = null) => {
    if (isDemoMode()) return;
    try {
      const payload = {
        collectionType: 'crash',
        data: {
          appId: 'organizador',
          type: errorType,
          errorType,
          errorMessage: error?.message || String(error),
          stackTrace: error?.stack || null,
          componentStack: errorInfo?.componentStack || null,
          route: window.location.pathname,
          pageUrl: window.location.href,
          appVersion: import.meta.env.VITE_APP_VERSION || 'N/A',
          userAgent: navigator.userAgent
        },
        // Fallback rétrocompatible
        type: 'crash',
        message: error?.message || String(error),
        stack: error?.stack || null,
        timestamp: new Date().toISOString()
      };

      const hubUrl = import.meta.env.VITE_OGIRADOR_HUB_URL || import.meta.env.VITE_ECOSYSTEM_HUB_URL;
      const apiKey = import.meta.env.VITE_OGIRADOR_HUB_API_KEY || 'o-girador-telemetry-secret-key-2026';
      if (!hubUrl) return;

      const headers = {
        'Content-Type': 'application/json',
        'x-api-key': apiKey
      };

      if (navigator.sendBeacon) {
        fetch(hubUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          keepalive: true
        }).catch(() => {});
      } else {
        fetch(hubUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        }).catch(() => {});
      }
    } catch {
      // Ignorer silencieusement les erreurs de télémétrie
    }
  };

  componentDidMount() {
    this.handleGlobalError = (event) => {
      this.sendTelemetry('window.onerror', event.error || event.message);
    };
    this.handleGlobalPromiseRejection = (event) => {
      this.sendTelemetry('unhandledrejection', event.reason);
    };

    window.addEventListener('error', this.handleGlobalError);
    window.addEventListener('unhandledrejection', this.handleGlobalPromiseRejection);
  }

  componentWillUnmount() {
    window.removeEventListener('error', this.handleGlobalError);
    window.removeEventListener('unhandledrejection', this.handleGlobalPromiseRejection);
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error(`ErrorBoundary [${this.props.title || 'Global'}] a intercepté une erreur :`, error, errorInfo);
    
    // Télémétrie silencieuse
    this.sendTelemetry('react_error_boundary', error, errorInfo);
    
    // Auto-recover if error is caused by stale lazy-loaded chunk after a new deploy
    const msg = String(error?.message || error || '');
    const isChunkError = 
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Importing a module script failed') ||
      msg.includes('Expected a JavaScript-or-Wasm module script') ||
      msg.includes('MIME type') ||
      msg.includes('text/html');

    if (isChunkError) {
      const key = 'chunk_reload_retry';
      const lastReload = sessionStorage.getItem(key);
      if (!lastReload || Date.now() - parseInt(lastReload, 10) > 8000) {
        sessionStorage.setItem(key, String(Date.now()));
        if ('caches' in window) {
          caches.keys().then((keys) => Promise.all(keys.map(k => caches.delete(k))))
            .finally(() => window.location.reload());
        } else {
          window.location.reload();
        }
      }
    }
  }

  handleReload = () => {
    if ('caches' in window) {
      caches.keys().then((keys) => Promise.all(keys.map(k => caches.delete(k))))
        .finally(() => window.location.reload());
    } else {
      window.location.reload();
    }
  };

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render() {
    if (this.state.hasError) {
      const sectionTitle = this.props.title || translateStandalone('lot9Ui.errBoundaryDefaultTitle');
      const isCompact = this.props.compact || Boolean(this.props.title);

      if (isCompact) {
        return (
          <div className="w-full p-3 my-2 select-none">
            <CordelCard variant="ocre" useExtremeBorder={true} className="w-full p-4 text-center flex flex-col gap-3">
              <div className="flex items-center justify-center gap-2">
                <span className="text-xl">⚠️</span>
                <h4 className="font-extrabold text-xs uppercase tracking-wider text-cordel-wood">
                  {translateStandalone('lot9Ui.errBoundaryPrefix')} {sectionTitle}
                </h4>
              </div>
              <p className="text-[11px] leading-relaxed font-semibold opacity-85">
                {translateStandalone('lot9Ui.errBoundaryCompactDesc')}
              </p>
              {this.state.error?.message && (
                <div className="p-2 bg-black/10 dark:bg-white/10 rounded font-mono text-[9px] text-left overflow-x-auto select-text">
                  {this.state.error.message}
                </div>
              )}
              <div className="flex gap-2 justify-center mt-1">
                <CordelButton 
                  variant="default" 
                  onClick={this.handleReset}
                  useExtremeBorder={true}
                  className="text-[10px] font-black uppercase tracking-wider px-3 py-1"
                >
                  {translateStandalone('lot9Ui.errBoundaryRetryBtn')}
                </CordelButton>
                <CordelButton 
                  variant="outline" 
                  onClick={this.handleReload}
                  useExtremeBorder={true}
                  className="text-[10px] font-black uppercase tracking-wider px-3 py-1"
                >
                  {translateStandalone('lot9Ui.errBoundaryReloadShort')}
                </CordelButton>
              </div>
            </CordelCard>
          </div>
        );
      }

      return (
        <div className="min-h-screen w-full flex flex-col justify-center items-center p-4 bg-cordel-bg-light text-encre-noire font-sans select-none">
          <CordelCard variant="ocre" useExtremeBorder={true} className="max-w-md w-full p-6 text-center flex flex-col gap-4">
            <span className="text-3xl animate-bounce">⚠️</span>
            <h3 className="font-extrabold text-sm uppercase tracking-wider text-cordel-wood">
              {sectionTitle}
            </h3>
            <p className="text-xs leading-relaxed font-semibold opacity-85">
              {translateStandalone('lot9Ui.errBoundaryFullDesc')}
            </p>
            {this.state.error?.message && (
              <div className="p-2 bg-black/10 dark:bg-white/10 rounded font-mono text-[9px] text-left overflow-x-auto select-text">
                {this.state.error.message}
              </div>
            )}
            <div className="flex gap-2.5 justify-center mt-2">
              <CordelButton 
                variant="default" 
                onClick={this.handleReset}
                useExtremeBorder={true}
                className="text-xs font-black uppercase tracking-wider"
              >
                {translateStandalone('lot9Ui.errBoundaryRetryBtn')}
              </CordelButton>
              <CordelButton 
                variant="outline" 
                onClick={this.handleReload}
                useExtremeBorder={true}
                className="text-xs font-black uppercase tracking-wider"
              >
                {translateStandalone('lot9Ui.errBoundaryReloadFull')}
              </CordelButton>
            </div>
          </CordelCard>
        </div>
      );
    }

    return this.props.children;
  }
}

