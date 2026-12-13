import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';

/**
 * Écran d'accès refusé du module Trésorerie.
 * Extrait de `TreasuryManager.jsx` (protocole anti-monolithe).
 */
export default function TreasuryAccessDeniedCard({ onBack, t }) {
  return (
    <div className="text-center py-12 select-none">
      <CordelCard variant="default" useExtremeBorder={true} className="p-8">
        <h2 className="text-xl font-bold text-cordel-wood">
          🚨 {t('widgetTreasury.accessDenied') || 'ACCÈS REFUSÉ'}
        </h2>
        <p className="text-xs opacity-75 mt-3 leading-relaxed">
          {t('widgetTreasury.accessDeniedDesc') || 'Vous devez être administrateur pour accéder au module de trésorerie.'}
        </p>
        <div className="mt-6 flex justify-center">
          <CordelButton variant="default" onClick={onBack} className="text-xs">
            ⬅️ {t('common.back')}
          </CordelButton>
        </div>
      </CordelCard>
    </div>
  );
}
