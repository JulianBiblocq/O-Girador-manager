import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Pastilles sémantiques compactes affichées sous le nom de structure
 * dans le tableau CRM Diffusion (dont l'indicateur discret « À vérifier »).
 */
export default function DiffusionContactBadges({
  contact,
  monthCode = '',
  pipeline = null,
  isBlocked = false,
  blockReason = 'manual'
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap gap-1 pt-0.5">
      {contact.a_verifier === true && (
        <span
          title={contact.motif_verification || t('diffusion.crm.toVerifyDefaultTooltip')}
          className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-amber-50 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)] cursor-help"
        >
          ⚠️
        </span>
      )}
      {contact.relation_directe === true && (
        <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-emerald-50 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]">
          ★ {t('diffusion.crm.directRelationBadge')}
        </span>
      )}
      {monthCode && (
        <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-stone-100 text-stone-700 border border-stone-300">
          📅 {t(`diffusion.crm.months.${monthCode}`)}
        </span>
      )}
      {pipeline?.status === 'deja_programme' && (
        <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-emerald-50 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]">
          ✓ {t('diffusion.crm.pipelineBookedBadge', { count: pipeline.confirmedCount })}
        </span>
      )}
      {pipeline?.status === 'dossier_en_cours' && (
        <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-amber-50 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]">
          ⏳ {t('diffusion.crm.pipelineInProgressBadge', { count: pipeline.inProgressCount })}
        </span>
      )}
      {isBlocked && (
        <span
          title={t(`diffusion.crm.blockReasonHint.${blockReason}`)}
          className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase rounded bg-red-50 text-[var(--color-cordel-rouge)] border border-[var(--color-cordel-rouge)] cursor-help"
        >
          🚫 {t(`diffusion.crm.blockReason.${blockReason}`)}
        </span>
      )}
    </div>
  );
}
