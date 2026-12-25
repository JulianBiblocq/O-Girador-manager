import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { WELCOME_TOUR_OVERVIEW_CARDS, WELCOME_TOUR_STEPS } from '../../config/welcomeTourSteps';
import { isCaptureMode } from '../../utils/captureModeUtils';

/**
 * Modale de bienvenue et visite guidée pas-à-pas bilingue (FR / PT-BR, Style Cordel)
 * affichée après l'inscription d'un nouvel adhérent.
 */
export default function WelcomeTourModal({
  isOpen = true,
  nomAssociation = '',
  userId = '',
  onClose,
  onComplete
}) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);

  const handleFinish = useCallback(() => {
    if (userId) {
      try {
        localStorage.setItem(`welcome_tour_completed_${userId}`, 'true');
      } catch (err) {
        console.warn('Erreur enregistrement localStorage tour :', err);
      }
    }
    if (onComplete) onComplete();
    else if (onClose) onClose();
  }, [userId, onComplete, onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleFinish();
      else if (e.key === 'ArrowRight') setStep((prev) => (prev < 4 ? prev + 1 : prev));
      else if (e.key === 'ArrowLeft') setStep((prev) => (prev > 0 ? prev - 1 : prev));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleFinish]);

  if (!isOpen || isCaptureMode()) return null;

  const currentStepData = step > 0 ? WELCOME_TOUR_STEPS[step - 1] : null;
  const welcomeTitleText = nomAssociation
    ? t('welcomeTour.welcomeTitleWithGroup', { name: nomAssociation })
    : t('welcomeTour.welcomeTitle');

  const content = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-neutral-900/70 backdrop-blur-xs animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-tour-title"
    >
      <div
        className="w-full max-w-lg bg-cordel-card-bg text-encre-noire border-2 border-encre-noire rounded-[8px_12px_9px_14px] shadow-[4px_4px_0px_0px_var(--color-encre-noire)] overflow-hidden flex flex-col relative max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b-2 border-dashed border-encre-noire/20 bg-cordel-bg/80">
          <div className="flex items-center gap-2">
            <span className="text-lg">🧭</span>
            <span className="text-[10px] font-black uppercase tracking-widest text-cordel-wood">
              {step === 0
                ? t('welcomeTour.welcomeBadge')
                : t('welcomeTour.stepProgressBadge', {
                    badge: t('welcomeTour.guideBadge'),
                    step,
                    total: WELCOME_TOUR_STEPS.length
                  })}
            </span>
          </div>

          <button
            type="button"
            onClick={handleFinish}
            className="text-[11px] font-black uppercase tracking-wider text-encre-noire/65 hover:text-cordel-wood transition-colors cursor-pointer px-2 py-0.5 rounded"
            title={t('welcomeTour.skipTooltip')}
          >
            {t('welcomeTour.skip')}
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {step === 0 ? (
            <div className="text-center py-2 space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-cordel-bg border-2 border-encre-noire shadow-[2px_2px_0px_0px_var(--color-encre-noire)] text-3xl">
                🥁
              </div>

              <div>
                <h2 id="welcome-tour-title" className="text-xl sm:text-2xl font-black uppercase tracking-wider text-cordel-wood font-serif">
                  {welcomeTitleText}
                </h2>
                <p className="text-xs sm:text-sm font-medium text-encre-noire/80 mt-2 max-w-sm mx-auto leading-relaxed">
                  {t('welcomeTour.introText')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-left pt-2">
                {WELCOME_TOUR_OVERVIEW_CARDS.map((card) => (
                  <div key={card.id} className="p-2.5 bg-white/75 border border-encre-noire/30 rounded-[5px_7px_6px_8px] shadow-[1px_1px_0px_0px_var(--color-encre-noire)]">
                    <div className="text-sm font-black flex items-center gap-1.5">
                      <span>{card.icon}</span>
                      <span className="text-[11px] uppercase tracking-wide">{t(card.titleKey)}</span>
                    </div>
                    <p className="text-[10px] text-encre-noire/70 mt-0.5">{t(card.descKey)}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-1">
              <div className="flex items-start gap-3">
                <div className="shrink-0 w-12 h-12 rounded-[6px_9px_7px_8px] bg-white border-2 border-encre-noire shadow-[2px_2px_0px_0px_var(--color-encre-noire)] flex items-center justify-center text-2xl">
                  {currentStepData.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="inline-block text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]/30 mb-0.5">
                    {t(currentStepData.badgeKey)}
                  </div>
                  <h3 id="welcome-tour-title" className="text-lg sm:text-xl font-black uppercase tracking-wide text-encre-noire font-serif">
                    {t(currentStepData.titleKey)}
                  </h3>
                  <p className="text-[11px] font-bold text-encre-noire/65">
                    {t(currentStepData.subtitleKey)}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                {currentStepData.items.map((item, idx) => (
                  <div key={idx} className="p-3 bg-white/80 border border-encre-noire/30 rounded-[6px_8px_7px_9px] shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] flex items-start gap-2.5">
                    <span className="text-base select-none shrink-0 pt-0.5">{item.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-encre-noire uppercase tracking-wide">
                        {t(item.titleKey)}
                      </div>
                      <p className="text-[11px] text-encre-noire/80 mt-0.5 leading-snug">
                        {t(item.textKey)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 border-t-2 border-dashed border-encre-noire/20 bg-cordel-bg/60 flex flex-col gap-3">
          <div className="flex items-center justify-center gap-2">
            {[0, 1, 2, 3, 4].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={t('welcomeTour.goToStepAria', { step: idx })}
                className={`transition-all rounded-full border border-encre-noire cursor-pointer ${
                  step === idx ? 'w-6 h-2 bg-[var(--color-cordel-ocre)]' : 'w-2 h-2 bg-white/80 hover:bg-[var(--color-cordel-ocre)]/40'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            {step === 0 ? (
              <>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-encre-noire/70 hover:text-cordel-wood transition-colors cursor-pointer"
                >
                  {t('welcomeTour.skipBtn')}
                </button>

                <CordelButton variant="vert" useExtremeBorder={true} onClick={() => setStep(1)} className="text-xs font-black uppercase tracking-wider text-white px-5 py-2.5">
                  {t('welcomeTour.discoverBtn')}
                </CordelButton>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStep((prev) => prev - 1)}
                  className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-encre-noire/80 hover:text-encre-noire transition-colors cursor-pointer border border-encre-noire/30 rounded-[5px_7px_6px_8px] bg-white/60 hover:bg-white"
                >
                  {step === 1 ? t('welcomeTour.backHome') : t('welcomeTour.prev')}
                </button>

                {step < 4 ? (
                  <CordelButton variant="ocre" useExtremeBorder={true} onClick={() => setStep((prev) => prev + 1)} className="text-xs font-black uppercase tracking-wider px-5 py-2">
                    {t('welcomeTour.next')}
                  </CordelButton>
                ) : (
                  <CordelButton variant="vert" useExtremeBorder={true} onClick={handleFinish} className="text-xs font-black uppercase tracking-wider text-white px-5 py-2 animate-bounce hover:animate-none">
                    {t('welcomeTour.letsGo')}
                  </CordelButton>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
