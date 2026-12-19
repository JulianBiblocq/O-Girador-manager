import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';

const POLICY_OPTIONS = [
  { key: 'defer_to_target_month', labelKey: 'monthMismatchPolicyDefer', hintKey: 'monthMismatchPolicyDeferHint' },
  { key: 'exclude', labelKey: 'monthMismatchPolicyExclude', hintKey: 'monthMismatchPolicyExcludeHint' },
  { key: 'force_now', labelKey: 'monthMismatchPolicyForce', hintKey: 'monthMismatchPolicyForceHint' }
];

/**
 * Bandeau d'alerte `mois_cible` affiché dans la modale de planification dès que des fiches
 * sélectionnées portent un mois cible différent du mois d'envoi planifié.
 */
export default function DiffusionMonthMismatchBanner({
  mismatchedByMonth = [],
  mismatchedCount = 0,
  mismatchPolicy = 'defer_to_target_month',
  onChangePolicy,
  disabled = false
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  if (!Array.isArray(mismatchedByMonth) || mismatchedByMonth.length === 0 || mismatchedCount === 0) {
    return null;
  }

  const breakdown = mismatchedByMonth
    .map((group) => `${t(`diffusion.crm.months.${group.month}`)} (${group.contacts.length})`)
    .join(', ');

  return (
    <div className="p-3 rounded-lg border border-[var(--color-cordel-ocre)] bg-amber-50/90 flex flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="text-xs font-extrabold text-[var(--color-cordel-ocre)]">
          ⚠️ {t('diffusion.crm.monthMismatchSummary', { count: mismatchedCount, breakdown })}
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-[10px] font-extrabold uppercase underline text-[var(--color-cordel-ocre)] cursor-pointer"
        >
          {expanded ? t('diffusion.crm.monthMismatchHideList') : t('diffusion.crm.monthMismatchShowList')}
        </button>
      </div>

      {expanded && (
        <div className="max-h-32 overflow-y-auto rounded border border-amber-200 bg-cordel-card-bg p-2 text-[11px] space-y-1">
          {mismatchedByMonth.map((group) => (
            <div key={group.month}>
              <div className="font-extrabold text-[var(--color-cordel-ocre)]">
                📅 {t(`diffusion.crm.months.${group.month}`)} ({group.nextDateIso})
              </div>
              <ul className="pl-3 list-disc text-stone-700">
                {group.contacts.map((c) => (
                  <li key={c.id || c.email}>
                    {c.nom_structure || c.nom_contact || c.email}
                    {c.ville ? ` — ${c.ville}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        {POLICY_OPTIONS.map((opt) => {
          const active = mismatchPolicy === opt.key;
          return (
            <label
              key={opt.key}
              className={`flex items-start gap-2 p-2 rounded border text-xs cursor-pointer transition-colors ${
                active
                  ? 'border-[var(--color-cordel-ocre)] bg-cordel-card-bg font-extrabold text-[var(--encre-noire)]'
                  : 'border-amber-200/80 bg-transparent text-stone-700'
              }`}
            >
              <input
                type="radio"
                name="diffusion_mismatch_policy"
                value={opt.key}
                checked={active}
                disabled={disabled}
                onChange={() => onChangePolicy && onChangePolicy(opt.key)}
                className="mt-0.5 accent-[var(--color-cordel-ocre)]"
              />
              <span className="flex flex-col">
                <span>{t(`diffusion.crm.${opt.labelKey}`)}</span>
                <span className="text-[10px] font-medium text-stone-600">{t(`diffusion.crm.${opt.hintKey}`)}</span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
