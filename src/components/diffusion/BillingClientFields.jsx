import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

/**
 * Bloc « Destinataire / Client » partagé par les générateurs de Devis et de Facture
 * (raison sociale, adresse, e-mail et SIRET / identifiant fiscal optionnel).
 */
export default function BillingClientFields({ client, onChange }) {
  const { t } = useTranslation();
  const bind = (key) => ({
    value: client[key] ?? '',
    onChange: (e) => onChange(key, e.target.value),
    className: DIFFUSION_INPUT_CLASS
  });

  return (
    <div className="flex flex-col gap-2 p-3 bg-stone-50 border border-stone-200 rounded">
      <h4 className="text-[11px] font-extrabold uppercase text-cordel-wood border-b pb-1">
        {t('diffusion.billing.clientTitle')}
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.billing.clientName')}</label>
          <input type="text" required placeholder={t('diffusion.billing.clientNamePlaceholder')} {...bind('nom')} />
        </div>
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.billing.clientEmail')}</label>
          <input type="email" placeholder={t('diffusion.billing.clientEmailPlaceholder')} {...bind('email')} />
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.billing.clientAddress')}</label>
          <input type="text" placeholder={t('diffusion.billing.clientAddressPlaceholder')} {...bind('adresse')} />
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.billing.clientSiret')}</label>
          <input type="text" placeholder={t('diffusion.billing.clientSiretPlaceholder')} {...bind('siret')} />
        </div>
      </div>
    </div>
  );
}
