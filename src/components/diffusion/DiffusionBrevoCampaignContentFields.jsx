import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS, DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';

/**
 * Champs éditables du générateur automatique d'e-mail illustré Brevo :
 * texte de prospection (`{{ contact.VILLE }}`), lien YouTube, Vitrine Mostrador et plaquette PDF optionnelle.
 */
export default function DiffusionBrevoCampaignContentFields({
  form,
  onChange,
  disabled = false
}) {
  const { t } = useTranslation();

  return (
    <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-3`}>
      <div className="flex flex-col gap-1">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignBodyLabel')}</label>
        <textarea
          rows={6}
          value={form.bodyText}
          onChange={(e) => onChange('bodyText', e.target.value)}
          disabled={disabled}
          className={`${DIFFUSION_INPUT_CLASS} font-sans leading-relaxed`}
        />
        <p className="text-[10px] text-stone-500">{t('diffusion.crm.campaignBodyPersonalizationHint')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignVitrineUrlLabel')}</label>
          <input
            type="url"
            value={form.vitrineUrl}
            onChange={(e) => onChange('vitrineUrl', e.target.value)}
            disabled={disabled}
            placeholder="https://mostrador.o-girador.com/..."
            className={`${DIFFUSION_INPUT_CLASS} font-mono`}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignVideoUrlLabel')}</label>
          <input
            type="url"
            value={form.videoUrl}
            onChange={(e) => onChange('videoUrl', e.target.value)}
            disabled={disabled}
            placeholder="https://youtu.be/..."
            className={`${DIFFUSION_INPUT_CLASS} font-mono`}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignBrochureUrlLabel')}</label>
        <input
          type="url"
          value={form.brochureUrl}
          onChange={(e) => onChange('brochureUrl', e.target.value)}
          disabled={disabled}
          placeholder="https://..."
          className={`${DIFFUSION_INPUT_CLASS} font-mono`}
        />
        <p className="text-[10px] text-stone-500">{t('diffusion.crm.campaignBrochureOptionalHint')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignPrimaryCtaLabel')}</label>
          <input
            type="text"
            value={form.primaryCtaLabel}
            onChange={(e) => onChange('primaryCtaLabel', e.target.value)}
            disabled={disabled}
            className={DIFFUSION_INPUT_CLASS}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignBrochureCtaLabel')}</label>
          <input
            type="text"
            value={form.brochureCtaLabel}
            onChange={(e) => onChange('brochureCtaLabel', e.target.value)}
            disabled={disabled || !form.brochureUrl.trim()}
            className={DIFFUSION_INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  );
}
