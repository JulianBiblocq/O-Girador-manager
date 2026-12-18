import React from 'react';
import CordelCard from '../../CordelCard';

/**
 * États transitoires plein écran du Porte-Voix (chargement, sujet introuvable ou salon privé interdit).
 */
export default function ThreadStateFallback({ loading = false, notFound = false, t }) {
  if (loading) {
    return (
      <div className="flex-1 flex justify-center items-center py-12 select-none">
        <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">
          ⏳ {t('common.loading')}
        </span>
      </div>
    );
  }

  return (
    <div className="p-4 flex-1">
      <CordelCard variant="default" className="p-8 text-center select-none">
        <p className={notFound ? 'text-xs opacity-75 font-semibold' : 'text-xs font-black text-cordel-wood'}>
          {notFound ? t('forum.notFound') : t('commsUi.privateChannelForbidden')}
        </p>
      </CordelCard>
    </div>
  );
}
