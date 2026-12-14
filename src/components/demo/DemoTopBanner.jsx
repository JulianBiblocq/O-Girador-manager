/**
 * Bandeau interactif du Mode Démo (« Maracatu Na Chuva »).
 * Propose un sélecteur de point de vue (Persona) en 1 clic, la bascule
 * Vitrine Mostrador ↔ Organizador, la réinitialisation et la sortie (100 % FR | PT-BR).
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  DEMO_PERSONAS,
  getActiveDemoPersonaKey,
  switchDemoPersona,
  resetDemoData,
  exitDemoMode
} from '../../demo/demoManager';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';

export default function DemoTopBanner({ isVitrine }) {
  const { t } = useTranslation();
  const [resetting, setResetting] = useState(false);
  const [activePersona, setActivePersona] = useState(() => getActiveDemoPersonaKey());
  const bannerRef = useRef(null);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const syncHeight = () => {
      const h = bannerRef.current ? bannerRef.current.offsetHeight : 0;
      document.documentElement.style.setProperty('--og-demo-banner-h', `${h}px`);
    };
    syncHeight();
    window.addEventListener('resize', syncHeight);
    return () => {
      window.removeEventListener('resize', syncHeight);
      document.documentElement.style.setProperty('--og-demo-banner-h', '0px');
    };
  }, []);

  const currentIsVitrine = isVitrine !== undefined
    ? isVitrine
    : (typeof window !== 'undefined' && (
      new URLSearchParams(window.location.search).get('app') === 'mostrador' ||
      window.location.pathname.includes('/vitrine') ||
      window.location.pathname.includes('/mostrador')
    ));

  const handleSelectPersona = (personaKey) => {
    switchDemoPersona(personaKey);
    setActivePersona(personaKey);
    if (typeof window === 'undefined') return;
    if (currentIsVitrine) {
      window.location.href = '/demo?demo=true&app=organizador';
    } else {
      window.location.href = '/demo?demo=true&app=organizador';
    }
  };

  const handleReset = () => {
    if (resetting) return;
    setResetting(true);
    resetDemoData();
    setActivePersona('mestre');
    setTimeout(() => {
      setResetting(false);
      window.location.href = '/demo?demo=true&app=organizador';
    }, 250);
  };

  const handleToggleView = () => {
    window.location.href = currentIsVitrine
      ? '/demo?demo=true&app=organizador'
      : '/demo?demo=true&app=mostrador';
  };

  return (
    <aside
      ref={bannerRef}
      role="status"
      aria-label={t('demoBanner.ariaLabel')}
      className="sticky top-0 z-[110] shrink-0 w-full bg-[#f4ecd8] border-b-2 border-encre-noire text-encre-noire px-2.5 sm:px-3 py-1.5 shadow-xs select-none transition-all"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-sans">
        {/* Identité de la démo */}
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-base leading-none">🥁</span>
          <p className="font-bold text-[11px] sm:text-xs truncate">
            <strong className="text-[var(--color-cordel-ocre,#c05621)]">
              {t('demoBanner.brandLabel')}
            </strong>
            <span className="hidden md:inline">
              {' — '}
              {currentIsVitrine ? t('demoBanner.modeVitrine') : t('demoBanner.modeManager')}
            </span>
          </p>
        </div>

        {/* Sélecteur de Persona en 1 clic (4 points de vue) */}
        <div className="flex items-center gap-1 flex-wrap" role="group" aria-label={t('demoBanner.personaLabel')}>
          {DEMO_PERSONAS.map((persona) => {
            const isSelected = !currentIsVitrine && activePersona === persona.key;
            return (
              <button
                key={persona.key}
                type="button"
                onClick={() => handleSelectPersona(persona.key)}
                title={t(persona.titleKey)}
                aria-pressed={isSelected}
                className={`px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded border transition-all cursor-pointer flex items-center gap-1 ${
                  isSelected
                    ? 'bg-[var(--color-cordel-vert,#2d6a4f)] text-white border-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716]'
                    : 'bg-white/80 text-encre-noire border-encre-noire/35 hover:border-encre-noire hover:bg-white'
                }`}
              >
                <span>{persona.icon}</span>
                <span className="hidden sm:inline">{t(persona.labelKey)}</span>
              </button>
            );
          })}
        </div>

        {/* Actions globales : Mostrador ↔ Organizador, Réinitialiser & Quitter */}
        <div className="flex items-center gap-1.5 shrink-0">
          <CordelButton
            variant="vert"
            size="small"
            onClick={handleToggleView}
            className="text-[10px] py-0.5 px-2 font-bold uppercase tracking-wider cursor-pointer shadow-xs"
            title={currentIsVitrine ? t('demoBanner.btnManagerTitle') : t('demoBanner.btnVitrineTitle')}
          >
            {currentIsVitrine ? `🛠️ ${t('demoBanner.btnManager')}` : `🌍 ${t('demoBanner.btnVitrine')}`}
          </CordelButton>

          <CordelButton
            variant="ocre"
            size="small"
            onClick={handleReset}
            disabled={resetting}
            className="text-[10px] py-0.5 px-2 font-bold uppercase tracking-wider cursor-pointer"
            title={t('demoBanner.btnResetTitle')}
          >
            🔄 {resetting ? t('demoBanner.btnResetting') : t('demoBanner.btnReset')}
          </CordelButton>

          <CordelButton
            variant="rouge"
            size="small"
            onClick={exitDemoMode}
            className="text-[10px] py-0.5 px-2 font-bold uppercase tracking-wider cursor-pointer"
            title={t('demoBanner.btnExitTitle')}
          >
            🚪 {t('demoBanner.btnExit')}
          </CordelButton>
        </div>
      </div>
    </aside>
  );
}
