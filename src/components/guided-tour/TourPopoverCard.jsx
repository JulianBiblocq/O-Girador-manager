import React from 'react';
import { POLES_CONFIG } from '../../config/appPolesConfig';
import TourPopoverFooter from './TourPopoverFooter';

/**
 * Résout un identifiant technique d'onglet (`config-profile`, `dashboard`...)
 * vers son libellé humain traduit via `POLES_CONFIG` + `t(tab.labelKey)`.
 */
function resolveTourTabLabel(tabId, poleId, t) {
  if (!tabId) return '';
  for (const pole of POLES_CONFIG) {
    const found = (pole.tabs || []).find((item) => item.id === tabId);
    if (found) {
      const key = found.labelKey?.startsWith('poles.') ? found.labelKey : `poles.${found.labelKey}`;
      const translated = found.labelKey ? t(key) : '';
      return translated && translated !== key ? translated : found.label;
    }
  }
  const matchedPole = POLES_CONFIG.find((p) => p.id === (tabId === 'dashboard' ? 'accueil' : poleId));
  if (matchedPole) {
    const translated = matchedPole.labelKey ? t(matchedPole.labelKey) : '';
    return translated && translated !== matchedPole.labelKey ? translated : matchedPole.label;
  }
  return tabId;
}

/**
 * Carte infobulle Cordel du tour guidé (`PoleTourOverlay`), bornée au viewport
 * et dotée d'un défilement interne de sécurité.
 */
export default function TourPopoverCard({
  popoverRef,
  popoverStyle,
  placementClass,
  guideTitle,
  guideDescription,
  stepTabId = '',
  stepPoleId = '',
  stepLocationLabel = '',
  currentStepText,
  currentStepIndex,
  totalSteps,
  targetFound,
  isWaitingTarget = false,
  onClose,
  onPrev,
  onNext,
  onFinish,
  onSelectStep,
  t
}) {
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === totalSteps - 1;
  const resolvedTabName = stepTabId ? resolveTourTabLabel(stepTabId, stepPoleId, t) : '';
  const resolvedLocationLabel = stepLocationLabel
    || (resolvedTabName ? t('guidedTours.stepLocation', { tab: resolvedTabName }) : '');
  const stepCounterText = t('poleGuides.tourStepCounter', {
    current: currentStepIndex + 1,
    total: totalSteps
  }).toLocaleUpperCase();

  return (
    <div
      ref={popoverRef}
      style={popoverStyle}
      className={`bg-cordel-card-bg text-encre-noire border-2 border-encre-noire rounded-[6px_14px_8px_12px] shadow-[3.5px_3.5px_0px_0px_var(--color-encre-noire)] p-4 sm:p-5 flex flex-col gap-3.5 max-h-[calc(100dvh-32px)] overflow-y-auto transition-all duration-200 animate-fade-in ${placementClass}`}
      role="dialog"
      aria-modal="true"
      aria-label={guideTitle}
    >
      <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-encre-noire/20 pb-2.5">
        <div className="flex items-center gap-2 overflow-hidden">
          <span className="w-5 h-5 rounded-full bg-[var(--theme-primary)] text-[var(--theme-bg)] text-[10px] font-black flex items-center justify-center shrink-0">
            {currentStepIndex + 1}
          </span>
          <div className="truncate" title={resolvedLocationLabel || guideTitle}>
            <span className="text-[9px] font-black tracking-widest text-[var(--theme-primary)] block leading-none truncate">
              {stepCounterText}
              {resolvedLocationLabel ? (
                <span className="font-bold tracking-normal"> • {resolvedLocationLabel}</span>
              ) : ''}
            </span>
            <h4 className="text-xs font-black uppercase tracking-wide text-encre-noire truncate mt-0.5">
              {guideTitle}
            </h4>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-6 h-6 rounded border border-encre-noire/40 hover:border-encre-noire bg-cordel-bg-light hover:bg-cordel-bg text-encre-noire text-xs font-black flex items-center justify-center cursor-pointer transition-all shrink-0"
          title={t('poleGuides.tourCloseTooltip')}
          aria-label={t('poleGuides.tourCloseTooltip')}
        >
          ✕
        </button>
      </div>

      <div className="flex flex-col gap-2">
        {isFirstStep && guideDescription && (
          <p className="text-[11px] text-encre-noire/75 italic leading-snug border-l-2 border-[var(--color-cordel-ocre)] pl-2 mb-1">
            {guideDescription}
          </p>
        )}

        <div className="flex items-start gap-2.5 bg-cordel-bg-light p-3 rounded-[4px_6px_3px_5px] border border-encre-noire/20">
          <span className="text-base shrink-0 leading-none mt-0.5">{isLastStep ? '🎯' : '👉'}</span>
          <p className="text-xs sm:text-[13px] font-bold text-encre-noire leading-relaxed">{currentStepText}</p>
        </div>

        {isWaitingTarget ? (
          <span className="text-[10px] text-[var(--theme-primary)] font-medium italic">
            ⏳ {t('guidedTours.waitingTarget')}
          </span>
        ) : !targetFound && (
          <span className="text-[10px] text-[var(--theme-primary)] font-medium italic">
            {t('poleGuides.tourOverviewNotice')}
          </span>
        )}
      </div>

      <TourPopoverFooter
        currentStepIndex={currentStepIndex}
        totalSteps={totalSteps}
        isFirstStep={isFirstStep}
        isLastStep={isLastStep}
        onSelectStep={onSelectStep}
        onClose={onClose}
        onPrev={onPrev}
        onNext={onNext}
        onFinish={onFinish}
        t={t}
      />
    </div>
  );
}
