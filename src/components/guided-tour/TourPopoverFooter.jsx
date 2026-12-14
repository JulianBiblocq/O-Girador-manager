import React from 'react';

/**
 * Pied de carte de la visite guidée (pastilles de progression et navigation Précédent / Suivant / Terminer).
 */
export default function TourPopoverFooter({
  currentStepIndex,
  totalSteps,
  isFirstStep,
  isLastStep,
  onSelectStep,
  onClose,
  onPrev,
  onNext,
  onFinish,
  t
}) {
  return (
    <>
      <div className="flex items-center justify-between pt-2 border-t border-dashed border-encre-noire/15">
        <div className="flex items-center gap-1.5 flex-wrap">
          {Array.from({ length: totalSteps }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectStep(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === currentStepIndex
                  ? 'w-5 bg-[var(--color-cordel-ocre)]'
                  : idx < currentStepIndex
                    ? 'w-2 bg-[var(--color-cordel-vert)]'
                    : 'w-2 bg-encre-noire/20'
              }`}
              title={t('poleGuides.tourGoToStep', { step: idx + 1 })}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="text-[10px] font-bold uppercase tracking-wider text-encre-noire/60 hover:text-encre-noire cursor-pointer shrink-0"
        >
          {t('poleGuides.tourSkipBtn')}
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={onPrev}
          disabled={isFirstStep}
          className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border-2 transition-all flex items-center gap-1 ${
            isFirstStep
              ? 'opacity-40 cursor-not-allowed border-encre-noire/20 text-encre-noire/40'
              : 'bg-cordel-bg-light hover:bg-cordel-bg text-encre-noire border-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer'
          }`}
        >
          <span>←</span>
          <span>{t('poleGuides.tourPrevBtn')}</span>
        </button>

        {isLastStep ? (
          <button
            type="button"
            onClick={onFinish}
            className="px-4 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border-2 border-encre-noire bg-[var(--color-cordel-vert)] hover:brightness-110 text-white shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer flex items-center gap-1.5 animate-pulse"
          >
            <span>{t('poleGuides.tourFinishBtn')}</span>
            <span>✓</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onNext}
            className="px-4 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border-2 border-encre-noire theme-bg-ocre hover:brightness-105 text-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer flex items-center gap-1"
          >
            <span>{t('poleGuides.tourNextBtn')}</span>
            <span>→</span>
          </button>
        )}
      </div>
    </>
  );
}
