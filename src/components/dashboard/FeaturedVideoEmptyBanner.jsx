import React from 'react';
import CordelCard from '../CordelCard';

/**
 * Bandeau d'invitation affiché uniquement aux profils autorisés lorsque
 * aucune vidéo n'est encore active sur la carte « À la une ».
 */
export default function FeaturedVideoEmptyBanner({ onConfigure, className = '', t }) {
  return (
    <CordelCard
      variant="default"
      useExtremeBorder={true}
      className={`p-3.5 sm:p-4 bg-cordel-bg text-left select-none flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-2 border-dashed border-cordel-master-dark/30 ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="text-xl shrink-0">🎬</span>
        <div>
          <h4 className="font-sans font-black text-xs uppercase tracking-wider text-cordel-wood">
            {t('lot9Ui.featuredVideoHomeTitle')}
          </h4>
          <p className="text-[10px] text-cordel-master-dark/75 font-semibold mt-0.5">
            {t('lot9Ui.featuredVideoEmptyDesc')}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onConfigure}
        className="text-[10px] sm:text-xs font-black uppercase tracking-wider px-3 py-1.5 bg-[var(--color-cordel-vert)] text-white border-2 border-encre-noire rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_var(--color-encre-noire)] hover:brightness-105 cursor-pointer shrink-0 self-start sm:self-center transition-all"
      >
        {t('lot9Ui.featuredVideoAddBtn')}
      </button>
    </CordelCard>
  );
}
