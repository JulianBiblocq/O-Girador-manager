import React from 'react';
import HeaderSealLogo from '../common/HeaderSealLogo';

/**
 * En-tête du tiroir de navigation mobile (Drawer Header) :
 * affiche le sceau de l'association, son nom et l'accès à la recherche rapide (< 50 lignes).
 */
export default function MobileDrawerHeader({
  associationData,
  effectiveAssocName,
  currentGroupId,
  logoUrl,
  combinedLogoUrl,
  onOpenCommandPalette,
  t
}) {
  return (
    <div className="flex flex-col items-center gap-2 mt-4 mb-4 pb-4 border-b border-dashed border-cordel-master-dark/20 text-center">
      <HeaderSealLogo
        associationData={associationData}
        associationName={effectiveAssocName}
        currentGroupId={currentGroupId}
        logoUrl={logoUrl}
        combinedLogoUrl={combinedLogoUrl}
        isLogoTilting={false}
        size={64}
      />
      <span className="font-extrabold text-[9px] uppercase tracking-widest text-cordel-master-dark/50">
        O Girador
      </span>
      {effectiveAssocName && (
        <span className="font-black text-xs uppercase tracking-wider text-cordel-wood leading-tight text-center break-words max-w-[200px]">
          {effectiveAssocName}
        </span>
      )}

      {/* Bouton Palette de Commande Mobile dans le Drawer */}
      <button
        type="button"
        onClick={onOpenCommandPalette}
        className="mt-1 w-full py-1.5 px-2 rounded-[6px_9px_5px_8px] text-[9px] font-black uppercase tracking-wider border-2 border-encre-noire bg-cordel-bg hover:bg-white text-encre-noire transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-[1.5px_1.5px_0px_0px_#181716]"
      >
        <span>🔍 {t('menu.quickSearchBtn')}</span>
      </button>
    </div>
  );
}

