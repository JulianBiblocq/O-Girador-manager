import React from 'react';
import HeaderSealLogo from '../common/HeaderSealLogo';
import LanguageToggle from '../common/LanguageToggle';

/**
 * Enveloppe de mise en page légère pour les écrans non authentifiés (Login, Onboarding).
 * Garantit l'absence totale d'abonnements temps réel (présence, notifications, push, jeux).
 */
export default function GuestLayoutShell({
  logoUrl,
  associationName,
  associationData,
  forceLight = true,
  children
}) {
  const effectiveAssocName =
    associationName ||
    associationData?.nom ||
    associationData?.name ||
    associationData?.branding?.name ||
    associationData?.branding?.nom ||
    '';

  return (
    <div
      className={`min-h-screen-safe w-full max-w-full m-0 flex flex-col relative isolate ${
        forceLight ? 'bg-cordel-bg-light' : 'bg-cordel-bg-dark'
      } text-encre-noire`}
    >
      <div aria-hidden="true" className="organizador-wallpaper-layer" />
      <header className="relative z-10 w-full min-h-14 py-2 border-b-2 border-cordel-master-dark/30 bg-cordel-bg-light flex items-center justify-between px-4 select-none shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <HeaderSealLogo
            associationData={associationData}
            associationName={effectiveAssocName || 'Organizador'}
            logoUrl={logoUrl}
            size={36}
          />
          <div className="flex flex-col text-left truncate">
            <span className="font-extrabold text-[8px] uppercase tracking-widest text-cordel-master-dark/60 truncate">
              O Girador • Organizador
            </span>
            {effectiveAssocName && (
              <span className="font-black text-[11px] uppercase tracking-wider text-cordel-wood truncate max-w-[180px] -mt-0.5">
                {effectiveAssocName}
              </span>
            )}
          </div>
        </div>
        <LanguageToggle />
      </header>

      <main className="relative z-10 flex-1 w-full max-w-xl mx-auto px-4 pt-4 pb-8 flex flex-col">
        {children}
      </main>
    </div>
  );
}
