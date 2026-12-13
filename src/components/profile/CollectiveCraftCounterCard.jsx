import React from 'react';
import CordelCard from '../CordelCard';

/**
 * Carte interactive de comptage déclaratif des pièces confectionnées par le membre
 * pour le stock commun de l'association (`CollectiveWorkshopView`).
 */
export default function CollectiveCraftCounterCard({
  piecesCount = 0,
  isEditingCount = false,
  setIsEditingCount,
  manualCountInput = '0',
  setManualCountInput,
  updatingCount = false,
  onUpdatePiecesCount,
  t
}) {
  const unitKey = piecesCount > 1 ? 'wardrobeUi.pieceUnitPlural' : 'wardrobeUi.pieceUnitSingular';

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="p-4 bg-cordel-bg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-dashed border-cordel-master-dark/15 pb-3">
        <div className="flex flex-col">
          <span className="text-[9px] uppercase font-black tracking-widest text-cordel-wood">
            {t('costumerie.mesConfectionsPourLaTroupe')}
          </span>
          <h3 className="text-sm font-heading font-black text-encre-noire uppercase tracking-wider mt-0.5">
            {t('costumerie.piecesApporteesAuStockCommun')}
          </h3>
          <p className="text-[10px] text-cordel-master-dark/75 font-semibold mt-0.5">
            {t('costumerie.declarezIciLeNombreDe')}
          </p>
        </div>

        {/* Widget interactif de comptage */}
        <div className="flex items-center gap-2 bg-white/70 p-2 rounded-[var(--theme-border-radius,6px_8px_5px_7px)] border border-cordel-master-dark/25 shadow-xs self-start sm:self-center">
          {isEditingCount ? (
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="0"
                value={manualCountInput}
                onChange={(e) => setManualCountInput(e.target.value)}
                className="w-16 px-2 py-1 text-center font-black text-sm rounded border border-cordel-master-dark/40 bg-white"
                autoFocus
              />
              <button
                type="button"
                onClick={() => onUpdatePiecesCount(manualCountInput)}
                disabled={updatingCount}
                className="px-2 py-1 text-[10px] font-black uppercase bg-emerald-800 text-white rounded hover:bg-emerald-900 cursor-pointer"
              >
                {t('costumerie.ok')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditingCount(false);
                  setManualCountInput(String(piecesCount));
                }}
                aria-label={t('common.cancel')}
                className="px-1.5 py-1 text-[10px] font-black text-stone-500 hover:text-stone-800 cursor-pointer"
              >
                ✕
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onUpdatePiecesCount(piecesCount - 1)}
                disabled={piecesCount <= 0 || updatingCount}
                title={t('costumerie.diminuer')}
                className="w-7 h-7 rounded border border-cordel-master-dark/30 bg-cordel-bg hover:bg-stone-200 disabled:opacity-30 disabled:cursor-not-allowed font-black text-sm flex items-center justify-center cursor-pointer transition-colors"
              >
                −
              </button>

              <div
                onClick={() => setIsEditingCount(true)}
                title={t('costumerie.cliquerPourModifierDirectementLe')}
                className="px-3 py-1 flex items-baseline gap-1 cursor-pointer hover:bg-white/80 rounded transition-colors"
              >
                <span className="text-xl font-heading font-black text-encre-noire">
                  {piecesCount}
                </span>
                <span className="text-[10px] font-extrabold uppercase text-cordel-master-dark/80">
                  {t(unitKey)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onUpdatePiecesCount(piecesCount + 1)}
                disabled={updatingCount}
                title={t('costumerie.ajouterUnePieceConfectionnee')}
                className="w-7 h-7 rounded border border-emerald-800 bg-emerald-800 text-white hover:bg-emerald-900 font-black text-sm flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
              >
                +
              </button>
            </>
          )}
        </div>
      </div>

      {/* Message d'encouragement selon le compteur */}
      <div className="pt-2.5 flex items-center gap-2 text-[10px] font-semibold text-cordel-master-dark/85">
        {piecesCount === 0 ? (
          <span>{t('costumerie.vousNAvezPasEncore')}</span>
        ) : piecesCount < 5 ? (
          <span className="text-emerald-900 flex items-center gap-1">
            <span>🌟</span> {t('costumerie.merciPourVotreContributionAu')}
          </span>
        ) : (
          <span className="text-emerald-950 font-bold flex items-center gap-1">
            <span>🏆</span> {t('costumerie.formidableInvestissementVousFaitesPartie')}
          </span>
        )}
      </div>
    </CordelCard>
  );
}
