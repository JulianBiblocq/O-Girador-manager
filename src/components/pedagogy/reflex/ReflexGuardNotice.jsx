import React from 'react';
import { useTranslation } from '../../LanguageContext';

/**
 * Écrans garde-fous du Défi Réflexe « Temps 1 » (< 50 lignes).
 * Bloque proprement toute session sans audio, sans piste percussive réelle ou sans signal interactif (0 / 0).
 */
export default function ReflexGuardNotice({
  audioUrl,
  hasRealPresetTracks,
  hasSelectedPupitreTrack,
  pausePointsCount,
  interactiveSignalsCount
}) {
  const { t } = useTranslation();

  if (!audioUrl) {
    return (
      <div className="p-6 bg-red-50 border-2 border-[var(--color-cordel-rouge,#8b2a1a)] text-[var(--color-cordel-rouge,#8b2a1a)] rounded-lg text-center flex flex-col gap-2">
        <span className="text-2xl">⚠️</span>
        <p className="text-sm font-black">{t('pedagogy.reflex.aucunEnregistrementAudioRattacheA')}</p>
        <p className="text-xs text-encre-noire/70">{t('pedagogy.reflex.pourLancerLeSimulateurDe')}</p>
      </div>
    );
  }

  if (!hasRealPresetTracks || !hasSelectedPupitreTrack) {
    return (
      <div className="p-6 bg-amber-50 border-2 border-[var(--color-cordel-ocre)] text-encre-noire rounded-lg text-center flex flex-col gap-2">
        <span className="text-2xl">🥁</span>
        <p className="text-sm font-black text-cordel-wood">{t('pedagogy.reflex.noExplicitTrackTitle')}</p>
        <p className="text-xs text-encre-noire/75">{t('pedagogy.reflex.noExplicitTrackDesc')}</p>
      </div>
    );
  }

  if (pausePointsCount === 0) {
    return (
      <div className="p-6 bg-amber-50 border-2 border-amber-300 text-amber-950 rounded-lg text-center flex flex-col gap-2">
        <span className="text-2xl">🖐️</span>
        <p className="text-sm font-black">{t('pedagogy.reflex.aucunSignalDuMestreN')}</p>
        <p className="text-xs text-encre-noire/70">{t('pedagogy.reflex.leMestrePeutConfigurer')}</p>
      </div>
    );
  }

  if (interactiveSignalsCount === 0) {
    return (
      <div className="p-6 bg-amber-50 border-2 border-[var(--color-cordel-ocre)] text-encre-noire rounded-lg text-center flex flex-col gap-2">
        <span className="text-2xl">👁️</span>
        <p className="text-sm font-black text-cordel-wood">{t('pedagogy.reflex.noInteractiveSignalsTitle')}</p>
        <p className="text-xs text-encre-noire/75">{t('pedagogy.reflex.noInteractiveSignalsDesc')}</p>
      </div>
    );
  }

  return null;
}
