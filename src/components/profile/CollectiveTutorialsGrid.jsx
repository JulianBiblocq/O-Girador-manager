import React from 'react';
import CordelCard from '../CordelCard';

/**
 * Grille des tutoriels et fiches de confection disponibles dans `CollectiveWorkshopView`.
 * Formate le coût estimé dans la devise active de l'association (`EUR | BRL`).
 */
export default function CollectiveTutorialsGrid({
  tutorials = [],
  formatAmount,
  onSelectTutorial,
  t
}) {
  return (
    <CordelCard variant="default" useExtremeBorder={false} className="p-4 bg-cordel-bg">
      <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-dashed border-cordel-master-dark/15">
        <div className="flex items-center gap-1.5">
          <span className="text-base">📖</span>
          <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood">
            {t('costumerie.tutorielsFichesDeConfection')}
          </h3>
        </div>
        <span className="text-[9px] uppercase font-bold text-cordel-master-dark/70">
          {tutorials.length} {t('costumerie.ficheS')}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {tutorials.map((tuto) => (
          <div
            key={tuto.id}
            className="p-3 rounded border border-cordel-master-dark/20 bg-white/60 hover:bg-white transition-all flex flex-col justify-between text-left shadow-2xs"
          >
            <div>
              <h4 className="text-[11px] font-black uppercase text-encre-noire leading-snug line-clamp-2">
                {tuto.titre}
              </h4>
              {tuto.description && (
                <p className="text-[9px] text-cordel-master-dark/80 font-medium mt-1 line-clamp-3 leading-snug">
                  {tuto.description}
                </p>
              )}
            </div>

            <div className="mt-3 pt-2 border-t border-dashed border-cordel-master-dark/15 flex items-center justify-between gap-2">
              {tuto.cost > 0 ? (
                <span className="text-[8.5px] font-black text-cordel-wood">
                  ~{formatAmount(tuto.cost)}
                </span>
              ) : (
                <span className="text-[8.5px] text-stone-400 font-medium">{t('costumerie.libre')}</span>
              )}

              <button
                type="button"
                onClick={() => onSelectTutorial(tuto)}
                className="text-[9px] font-black uppercase px-2.5 py-1 rounded bg-cordel-wood text-white hover:bg-cordel-wood/90 cursor-pointer shadow-2xs"
              >
                {t('costumerie.voirFiche')}
              </button>
            </div>
          </div>
        ))}
      </div>
    </CordelCard>
  );
}
