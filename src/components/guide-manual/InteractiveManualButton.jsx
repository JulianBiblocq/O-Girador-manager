import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';
import InteractiveManualModal from './InteractiveManualModal';

/**
 * Bouton Cordel ouvrant le Manuel Interactif contextuel (`Organizador` & `Mostrador`).
 */
export default function InteractiveManualButton({
  currentPole = '',
  currentTab = '',
  compact = false,
  className = ''
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        title={t('guideManual.buttonTooltip')}
        aria-label={t('guideManual.buttonAria')}
        className={
          compact
            ? `w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center p-0 rounded-[4px_6px_3px_5px] border-2 border-encre-noire/60 hover:border-encre-noire bg-cordel-bg-light hover:bg-white text-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none transition-all cursor-pointer shrink-0 ${className}`
            : `px-2.5 py-1 min-h-[34px] border-2 border-encre-noire bg-cordel-bg-light hover:bg-white text-encre-noire rounded-[6px_9px_7px_8px] shadow-[1.5px_1.5px_0px_0px_#181716] hover:scale-[1.03] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none transition-all cursor-pointer flex items-center gap-1.5 text-xs font-black select-none shrink-0 ${className}`
        }
      >
        <span className="text-sm leading-none">📖</span>
        {!compact && (
          <span className="text-[11px] font-black uppercase tracking-wide whitespace-nowrap">
            {t('guideManual.buttonLabel')}
          </span>
        )}
      </button>

      <InteractiveManualModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        currentPole={currentPole}
        currentTab={currentTab}
      />
    </>
  );
}
