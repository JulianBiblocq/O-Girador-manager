/**
 * Écran bilan final du Blind-test Audio scoré (< 45 lignes).
 */

import React from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';

export default function BlindTestSummaryCard({ score = 0, total = 0, onReplay, onClose }) {
  const { t } = useTranslation();
  const isPerfect = total > 0 && score === total;
  const isGood = score >= Math.ceil(total * 0.6);
  const summaryEmoji = isPerfect ? '🏆' : (isGood ? '🥁' : '🌱');
  const summaryMessage = isPerfect
    ? t('pedagogy.blindTestPerfectMsg')
    : (isGood ? t('pedagogy.blindTestGoodMsg') : t('pedagogy.blindTestKeepGoingMsg'));

  return (
    <div className="p-4 flex flex-col items-center text-center gap-4 animate-fadeIn">
      <span className="text-5xl">{summaryEmoji}</span>
      <p className="text-xs font-black uppercase tracking-widest text-cordel-master-dark/70">
        {t('pedagogy.blindTestScoreSummary')}
      </p>
      <div className="text-4xl font-black text-[var(--color-cordel-vert)]">
        {score} / {total}
      </div>
      <p className="text-xs font-bold text-encre-noire/80 max-w-xs">{summaryMessage}</p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full">
        <CordelButton variant="ocre" onClick={onReplay} className="text-xs px-5 py-2 font-black uppercase">
          🔁 {t('pedagogy.blindTestBtnReplay')}
        </CordelButton>
        <CordelButton variant="default" onClick={onClose} className="text-xs px-5 py-2 font-black uppercase">
          {t('pedagogy.blindTestBtnClose')}
        </CordelButton>
      </div>
    </div>
  );
}
