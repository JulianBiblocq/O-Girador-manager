import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_LABEL_CLASS, DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';

const INACTIVE_BTN = 'border-stone-300 bg-cordel-card-bg text-[var(--encre-noire)]';
const ACTIVE_VERT_BTN = 'border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)]';

/**
 * Sélecteur de périmètre source pour la modale de planification par tranches
 * (sélection manuelle prioritaire si active, vue filtrée courante ou « À contacter ce mois »).
 */
export default function DiffusionWaveScopePanel({
  scope,
  onScopeChange,
  selectedCount = 0,
  filteredCount = 0,
  disabled = false
}) {
  const { t } = useTranslation();

  return (
    <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-2`}>
      <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveModalScopeLabel')}</label>
      <div className={`grid grid-cols-1 ${selectedCount > 0 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2`}>
        {selectedCount > 0 && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onScopeChange('selected')}
            className={`p-2 rounded border text-xs font-extrabold cursor-pointer ${scope === 'selected' ? ACTIVE_VERT_BTN : INACTIVE_BTN}`}
          >
            ✓ {t('diffusion.crm.waveModalScopeSelected', { count: selectedCount })}
          </button>
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={() => onScopeChange('current')}
          className={`p-2 rounded border text-xs font-extrabold cursor-pointer ${scope === 'current' ? ACTIVE_VERT_BTN : INACTIVE_BTN}`}
        >
          {t('diffusion.crm.waveModalScopeCurrent', { count: filteredCount })}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onScopeChange('due_this_month')}
          className={`p-2 rounded border text-xs font-extrabold cursor-pointer ${scope === 'due_this_month' ? ACTIVE_VERT_BTN : INACTIVE_BTN}`}
        >
          {t('diffusion.crm.waveModalScopeDueMonth')}
        </button>
      </div>
    </div>
  );
}
