import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Bloc compact de rappels pratiques partagé par les modales de planification
 * de vagues et de réglages de relances (réponses directes, annulation Brevo, balises).
 */
export default function DiffusionModalHelpNotes() {
  const { t } = useTranslation();

  return (
    <div className="p-2.5 rounded-lg border border-dashed border-stone-300 bg-stone-50 flex flex-col gap-1.5 text-[10px] leading-relaxed text-stone-700">
      <div className="font-extrabold uppercase tracking-wide text-[var(--encre-noire)]">
        💡 {t('diffusion.crm.waveModalHelpTitle')}
      </div>
      <ul className="list-disc pl-4 space-y-1">
        <li>{t('diffusion.crm.waveModalHelpReplies')}</li>
        <li>{t('diffusion.crm.waveModalHelpCancelBrevo')}</li>
        <li>{t('diffusion.crm.waveModalHelpTags')}</li>
      </ul>
    </div>
  );
}
