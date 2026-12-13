/**
 * Grille des cartes thématiques Solo du plateau Défis (< 95 lignes utiles).
 * Affiche conditionnellement Portugais & Paroles, Culture & Traditions, Blind-test Audio (>= 4 audios)
 * et Pas & Postures Dançador (si le groupe possède des pas).
 */

import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { useTerminologyContext } from '../TerminologyContext';

export default function SoloChallengeCardsGrid({
  leadingCard = null,
  enabledModules = {},
  audioPiecesCount = 0,
  dancadorStepsCount = 0,
  onStartParoles,
  onStartCulture,
  onStartBlindTest,
  onStartDance
}) {
  const { t } = useTranslation();
  const { hasDanceSection } = useTerminologyContext();

  const showChantCard = enabledModules?.monParcoursChant !== false;
  const showCultureCard = enabledModules?.monParcoursCulture !== false;
  const showBlindTestCard = audioPiecesCount >= 4 && enabledModules?.monParcoursPercussion !== false;
  const showDanceCard = hasDanceSection && dancadorStepsCount > 0 && enabledModules?.monParcoursDanse !== false;

  if (!leadingCard && !showChantCard && !showCultureCard && !showBlindTestCard && !showDanceCard) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
      {leadingCard}

      {showChantCard && (
        <CordelCard className="h-full p-6 flex flex-col items-center justify-between text-center gap-4 bg-[#fdfaf2] border-2 border-encre-noire shadow-[2px_3px_0px_0px_#181716] group">
          <div className="text-5xl group-hover:scale-110 transition-transform">🇧🇷</div>
          <h3 className="text-base font-black uppercase text-encre-noire tracking-wider">
            {t('pedagogy.cardSongsTitle')}
          </h3>
          <p className="text-xs font-bold text-encre-noire/70 leading-relaxed">
            {t('pedagogy.cardSongsDesc')}
          </p>
          <div className="mt-auto pt-3 w-full">
            <CordelButton
              variant="wood"
              onClick={onStartParoles}
              className="w-full text-xs py-2 uppercase tracking-widest font-black shadow-xs"
            >
              {t('pedagogy.btnLaunchRevision')}
            </CordelButton>
          </div>
        </CordelCard>
      )}

      {showCultureCard && (
        <CordelCard className="h-full p-6 flex flex-col items-center justify-between text-center gap-4 bg-[#fdfaf2] border-2 border-encre-noire shadow-[2px_3px_0px_0px_#181716] group">
          <div className="text-5xl group-hover:scale-110 transition-transform">📜</div>
          <h3 className="text-base font-black uppercase text-encre-noire tracking-wider">
            {t('pedagogy.cardCultureQuizTitle')}
          </h3>
          <p className="text-xs font-bold text-encre-noire/70 leading-relaxed">
            {t('pedagogy.cardCultureQuizDesc')}
          </p>
          <div className="mt-auto pt-3 w-full">
            <CordelButton
              variant="ocre"
              onClick={onStartCulture}
              className="w-full text-xs py-2 uppercase tracking-widest font-black shadow-xs"
            >
              {t('pedagogy.btnLaunchQuiz')}
            </CordelButton>
          </div>
        </CordelCard>
      )}

      {showBlindTestCard && (
        <CordelCard className="h-full p-6 flex flex-col items-center justify-between text-center gap-4 bg-[#fdfaf2] border-2 border-encre-noire shadow-[2px_3px_0px_0px_#181716] group">
          <div className="text-5xl group-hover:scale-110 transition-transform">🎧</div>
          <h3 className="text-base font-black uppercase text-encre-noire tracking-wider">
            {t('pedagogy.cardBlindTestTitle')}
          </h3>
          <p className="text-xs font-bold text-encre-noire/70 leading-relaxed">
            {t('pedagogy.cardBlindTestDesc')}
          </p>
          <div className="mt-auto pt-3 w-full">
            <CordelButton
              variant="primary"
              onClick={onStartBlindTest}
              className="w-full text-xs py-2 uppercase tracking-widest font-black shadow-xs bg-[var(--color-cordel-vert)] text-white hover:brightness-110"
            >
              {t('pedagogy.btnLaunchBlindTest')}
            </CordelButton>
          </div>
        </CordelCard>
      )}

      {showDanceCard && (
        <CordelCard className="h-full p-6 flex flex-col items-center justify-between text-center gap-4 bg-[#fdfaf2] border-2 border-encre-noire shadow-[2px_3px_0px_0px_#181716] group">
          <div className="text-5xl group-hover:scale-110 transition-transform">💃</div>
          <h3 className="text-base font-black uppercase text-encre-noire tracking-wider">
            {t('pedagogy.cardDanceTitle')}
          </h3>
          <p className="text-xs font-bold text-encre-noire/70 leading-relaxed">
            {t('pedagogy.cardDanceDesc')}
          </p>
          <div className="mt-auto pt-3 w-full">
            <CordelButton
              variant="wood"
              onClick={onStartDance}
              className="w-full text-xs py-2 uppercase tracking-widest font-black shadow-xs"
            >
              {t('pedagogy.btnLaunchDance')}
            </CordelButton>
          </div>
        </CordelCard>
      )}
    </div>
  );
}
