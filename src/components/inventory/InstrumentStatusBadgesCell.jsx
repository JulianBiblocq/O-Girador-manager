import React from 'react';
import { getCautionTypeLabel } from './inventoryConstants';

/**
 * Badges compacts du régime de mise à disposition et de la caution
 * pour une ligne du tableau d'inventaire.
 */
export default function InstrumentStatusBadgesCell({ attr, formatAmount, t }) {
  return (
    <div className="flex flex-wrap items-center gap-1 mt-1">
      {attr.regimeMiseADisposition === 'pret_gratuit' && (
        <span
          className="text-[8px] font-bold text-[var(--color-cordel-vert)] bg-white/70 dark:bg-stone-800/70 px-1 py-0.5 rounded border border-[#2d6a4f]/25"
          title={t('logistics.pretGracieuxTitle')}
        >
          {t('logistics.pretGratuitBadge')}
        </span>
      )}
      {attr.regimeMiseADisposition === 'cotisation' && (
        <span
          className="text-[8px] font-bold text-[var(--color-cordel-ocre)] bg-white/70 dark:bg-stone-800/70 px-1 py-0.5 rounded border border-[#c05621]/25"
          title={t('logistics.misADispositionCotisationSimpleTitle')}
        >
          {t('logistics.cotisationBadge')}
        </span>
      )}
      {attr.regimeMiseADisposition === 'personnel' && (
        <span
          className="text-[8px] font-bold text-stone-600 dark:text-stone-300 bg-white/70 dark:bg-stone-800/70 px-1 py-0.5 rounded border border-stone-300"
          title={t('logistics.instrumentPersonnelMembreTitle')}
        >
          {t('logistics.personnelBadge')}
        </span>
      )}

      {attr.cautionRequise && (
        <span
          className={`text-[8px] font-black px-1 py-0.5 rounded border ${
            attr.caution.statut === 'recue'
              ? 'bg-[var(--color-cordel-vert)]/10 text-[var(--color-cordel-vert)] border-[#2d6a4f]/30'
              : attr.caution.statut === 'restituee'
                ? 'bg-stone-100 text-stone-600 border-stone-300'
                : 'bg-[var(--color-cordel-ocre)]/10 text-[var(--color-cordel-ocre)] border-[#c05621]/30'
          }`}
          title={
            attr.caution.referencePiece
              ? t('logisticsUi.cautionTooltipRef', {
                type: getCautionTypeLabel(attr.caution.type, t),
                ref: attr.caution.referencePiece
              })
              : t('logisticsUi.cautionTooltip', {
                type: getCautionTypeLabel(attr.caution.type, t)
              })
          }
        >
          {attr.caution.statut === 'recue' && t('logisticsUi.cautionBadgeShortReceived', { amount: formatAmount(attr.caution.montant) })}
          {attr.caution.statut === 'en_attente' && t('logisticsUi.cautionBadgeShortPending', { amount: formatAmount(attr.caution.montant) })}
          {attr.caution.statut === 'restituee' && t('logisticsUi.cautionBadgeReturned')}
        </span>
      )}
    </div>
  );
}
