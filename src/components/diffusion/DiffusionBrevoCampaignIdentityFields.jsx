import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS, DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';

/**
 * Champs d'identité et d'en-tête d'un brouillon de campagne Brevo :
 * nom interne, objet, texte d'aperçu, expéditeur (avec suggestions vérifiées) et adresse Reply-To.
 */
export default function DiffusionBrevoCampaignIdentityFields({
  form,
  senders = [],
  onChange,
  disabled = false
}) {
  const { t } = useTranslation();

  return (
    <div className={`${DIFFUSION_PANEL_CLASS} grid grid-cols-1 sm:grid-cols-2 gap-2.5`}>
      <div className="flex flex-col gap-1">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignNameLabel')}</label>
        <input
          type="text"
          value={form.name}
          onChange={(e) => onChange('name', e.target.value)}
          disabled={disabled}
          className={DIFFUSION_INPUT_CLASS}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignSubjectLabel')}</label>
        <input
          type="text"
          value={form.subject}
          onChange={(e) => onChange('subject', e.target.value)}
          disabled={disabled}
          className={DIFFUSION_INPUT_CLASS}
        />
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignPreviewTextLabel')}</label>
        <input
          type="text"
          value={form.previewText}
          onChange={(e) => onChange('previewText', e.target.value)}
          disabled={disabled}
          className={DIFFUSION_INPUT_CLASS}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignSenderNameLabel')}</label>
        <input
          type="text"
          value={form.senderName}
          onChange={(e) => onChange('senderName', e.target.value)}
          disabled={disabled}
          className={DIFFUSION_INPUT_CLASS}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignSenderEmailLabel')}</label>
        <input
          type="email"
          list="brevo-verified-senders"
          value={form.senderEmail}
          onChange={(e) => onChange('senderEmail', e.target.value)}
          disabled={disabled}
          className={`${DIFFUSION_INPUT_CLASS} font-mono`}
        />
        {senders.length > 0 && (
          <datalist id="brevo-verified-senders">
            {senders.map((s) => (
              <option key={s.id || s.email} value={s.email}>{s.name}</option>
            ))}
          </datalist>
        )}
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignReplyToLabel')}</label>
        <input
          type="email"
          value={form.replyToEmail}
          onChange={(e) => onChange('replyToEmail', e.target.value)}
          disabled={disabled}
          className={`${DIFFUSION_INPUT_CLASS} font-mono`}
        />
      </div>
    </div>
  );
}
