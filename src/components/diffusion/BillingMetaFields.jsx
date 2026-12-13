import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

/**
 * Bandeau des métadonnées d'un document de facturation : numéro chronologique (lecture seule, alloué
 * atomiquement à l'émission), date d'émission et date d'échéance / de validité.
 */
export default function BillingMetaFields({ meta, onChange, numberLabel, dueLabel }) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-cordel-card-bg border border-encre-noire/20 rounded">
      <div className="flex flex-col gap-1">
        <label className={DIFFUSION_LABEL_CLASS}>{numberLabel}</label>
        <input
          type="text"
          readOnly
          value={meta.numero}
          title={t('diffusion.billing.numberAutoHint')}
          className={`${DIFFUSION_INPUT_CLASS} font-mono font-bold opacity-80`}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.billing.issueDate')}</label>
        <input
          type="date"
          required
          value={meta.dateEmission}
          onChange={(e) => onChange('dateEmission', e.target.value)}
          className={DIFFUSION_INPUT_CLASS}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className={DIFFUSION_LABEL_CLASS}>{dueLabel}</label>
        <input
          type="date"
          value={meta.dateEcheance}
          onChange={(e) => onChange('dateEcheance', e.target.value)}
          className={DIFFUSION_INPUT_CLASS}
        />
      </div>
    </div>
  );
}
