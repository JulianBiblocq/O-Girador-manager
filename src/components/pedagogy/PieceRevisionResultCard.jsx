/**
 * Carte bilan de fin de session du Quiz par morceau (< 40 lignes).
 */
import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';

export default function PieceRevisionResultCard({
  pieceTitre,
  score,
  total,
  promotedToast,
  canOpenCantador,
  hasSequencer,
  inModal,
  onPracticeCantador,
  onPracticeSequencer,
  onExit
}) {
  const { t } = useTranslation();
  return (
    <CordelCard className="p-6 md:p-8 flex flex-col items-center text-center gap-4 bg-[#fdfaf2]">
      <div className="text-4xl">{total === 0 ? '🎼' : '🏆'}</div>
      <h3 className="text-2xl font-heading uppercase tracking-widest text-cordel-wood">
        {pieceTitre || t('pedagogy.student.bilanDuQuiz')}
      </h3>
      {total > 0 && <p className="text-lg font-black text-encre-noire">{score} / {total}</p>}
      {promotedToast && (
        <div className="px-3.5 py-2 rounded border border-[var(--color-cordel-vert)] bg-[var(--color-cordel-vert)]/10 text-xs font-black text-[var(--color-cordel-vert)]">
          🌿 {t('pedagogy.carnet.toastAutoPromotedPratique')}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-3 w-full pt-2">
        {canOpenCantador && <button type="button" onClick={onPracticeCantador} className="px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider bg-[var(--color-cordel-ocre)] text-white border-2 border-encre-noire shadow-[2px_2px_0px_0px_#181716] cursor-pointer">{t('pedagogy.btnPracticeCantador')}</button>}
        {hasSequencer && <button type="button" onClick={onPracticeSequencer} className="px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider bg-[var(--color-cordel-vert)] text-white border-2 border-encre-noire shadow-[2px_2px_0px_0px_#181716] cursor-pointer">{t('pedagogy.btnPracticeSequenciador')}</button>}
        <CordelButton variant="default" onClick={onExit} className="px-5 py-2.5 text-xs font-black uppercase">{inModal ? t('pedagogy.reflex.fermerBouton') : t('pedagogy.backToWorkshop')}</CordelButton>
      </div>
    </CordelCard>
  );
}
