import React from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';

/**
 * Bouclier anti-doublon affiché dans `GigEventCreateModal` lorsqu'un événement Agenda
 * est déjà rattaché au dossier de prestation.
 */
export default function GigEventCreateShield({ existingEventId, onOpenAgendaEvent, onClose }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center p-8 bg-amber-50/90 border-2 border-[var(--color-cordel-ocre)] rounded-lg text-center gap-4 my-2">
      <div className="text-4xl">⚠️</div>
      <div className="flex flex-col gap-1 max-w-lg">
        <h4 className="text-base font-black uppercase text-amber-950">{t('diffusion.event.shieldTitle')}</h4>
        <p className="text-xs text-stone-700 leading-relaxed">
          {t('diffusion.event.shieldText')} <span className="font-mono font-bold text-amber-950">{existingEventId}</span>
        </p>
      </div>
      <div className="flex items-center gap-3 pt-2">
        <CordelButton type="button" variant="ocre" onClick={onOpenAgendaEvent} className="text-xs font-black uppercase">
          📅 {t('diffusion.event.viewEvent')}
        </CordelButton>
        <CordelButton type="button" variant="default" onClick={onClose} className="text-xs">
          {t('diffusion.common.close')}
        </CordelButton>
      </div>
    </div>
  );
}
