import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from '../LanguageContext';
import { resolveLocalizedGuideText } from '../../config/poleGuides';
import SetupGuideLauncherBanner from '../setup-guide/SetupGuideLauncherBanner';

/**
 * Modale Cordel de sélection des parcours guidés complets multi-onglets,
 * filtrés en Double Vue stricte selon les droits effectifs de l'utilisateur.
 */
export default function GuidedToursLauncherModal({
  isOpen,
  availableTours = [],
  onSelectTour,
  onClose,
  hasAccessConfig = false,
  groupId = null,
  uid = null,
  associationData = null,
  onOpenSetupGuide = null
}) {
  const { t, locale, i18n } = useTranslation();
  const activeLang = (typeof i18n !== 'undefined' && i18n?.language) || locale || 'fr';
  const isPt = activeLang === 'pt' || String(activeLang).toLowerCase().startsWith('pt');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isTourCompleted = (tourId) => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(`full_tour_completed_${tourId}`) === 'true';
    } catch {
      return false;
    }
  };

  const content = (
    <div
      className="fixed inset-0 z-[9995] flex items-center justify-center p-3 sm:p-4 bg-encre-noire/70 backdrop-blur-xs select-none"
      role="dialog"
      aria-modal="true"
      aria-label={t('guidedTours.launcherTitle')}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-cordel-card-bg text-encre-noire border-2 border-encre-noire rounded-[8px_14px_9px_12px] shadow-[4px_4px_0px_0px_var(--color-encre-noire)] overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b-2 border-dashed border-encre-noire/20 bg-cordel-bg/80">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-lg shrink-0">🧭</span>
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-cordel-wood truncate">
              {t('guidedTours.launcherTitle')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded border border-encre-noire/40 hover:border-encre-noire bg-cordel-bg-light text-encre-noire text-xs font-black flex items-center justify-center cursor-pointer"
            title={t('guidedTours.closeLauncher')}
            aria-label={t('guidedTours.closeLauncher')}
          >
            ✕
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
          <SetupGuideLauncherBanner
            hasAccessConfig={hasAccessConfig}
            groupId={groupId}
            uid={uid}
            associationData={associationData}
            onOpenSetupGuide={onOpenSetupGuide}
            onCloseLauncher={onClose}
          />

          <p className="text-xs text-encre-noire/80 font-medium leading-relaxed">
            {t('guidedTours.launcherSubtitle')}
          </p>

          <div className="grid grid-cols-1 gap-2.5">
            {availableTours.map((tour) => {
              const completed = isTourCompleted(tour.id);
              return (
                <div
                  key={tour.id}
                  className="p-3.5 bg-cordel-bg-light border-2 border-encre-noire/80 rounded-[6px_9px_7px_8px] shadow-[2px_2px_0px_0px_var(--color-encre-noire)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-[5px_7px_5px_6px] bg-cordel-bg border border-encre-noire/40 flex items-center justify-center text-lg shrink-0">
                      {tour.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-xs font-black uppercase tracking-wide text-cordel-wood">
                          {resolveLocalizedGuideText(tour.title, isPt)}
                        </h4>
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-encre-noire/10 text-encre-noire">
                          {t('guidedTours.stepsCount', { count: tour.steps.length })}
                        </span>
                        {completed && (
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-[var(--color-cordel-vert)] text-white">
                            ✓ {t('guidedTours.completedBadge')}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-encre-noire/80 mt-1 leading-snug">
                        {resolveLocalizedGuideText(tour.description, isPt)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectTour(tour)}
                    className="px-3.5 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border-2 border-encre-noire theme-bg-ocre text-encre-noire hover:brightness-105 shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer shrink-0 self-end sm:self-center"
                  >
                    {completed ? t('guidedTours.restartBtn') : t('guidedTours.startBtn')} →
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
