import React, { useState, useRef, useCallback } from 'react';
import { useTranslation } from '../LanguageContext';
import CordelPlusIcon from '../common/CordelPlusIcon';
import useDismissOnOutsideOrEscape from '../../hooks/useDismissOnOutsideOrEscape';

// Classes communes des lignes du menu flottant
const ITEM_CLASS = 'flex items-center gap-2.5 p-1.5 rounded transition-colors text-left w-full text-xs font-bold text-encre-noire';

/**
 * Bouton carré « + » unique (PC et smartphone) à gauche du champ de saisie de la messagerie.
 * Ouvre un menu flottant Cordel : 1. Photo ou fichier, 2. Émoji, 3. Dictée vocale continue.
 * L'état de dictée vocale est hébergé par le parent afin que la fermeture du menu
 * n'interrompe jamais une session de dictée en cours.
 */
export default function ChatComposerPlusMenu({
  canAttach,
  isUploading,
  busy = false,
  disabled = false,
  onPickAttachment,
  onOpenEmoji,
  voiceDictation = null
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef(null);

  const closeMenu = useCallback(() => setIsOpen(false), []);
  useDismissOnOutsideOrEscape(rootRef, isOpen, closeMenu);

  const plusTitle = t('forum.chatPlusTitle');
  const photoDisabled = !canAttach || isUploading || busy || disabled;
  const voiceSupported = Boolean(voiceDictation?.isSupported);
  const isListening = Boolean(voiceDictation?.isListening);

  const handleToggleVoiceFromMenu = () => {
    setIsOpen(false);
    voiceDictation?.toggleListening?.();
  };

  return (
    <div className="relative shrink-0 mb-0.5" ref={rootRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-9 h-[38px] flex items-center justify-center rounded border-2 border-encre-noire bg-cordel-wood transition-all cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed ${
          isOpen ? 'text-white shadow-none scale-95' : 'text-cordel-bg-light hover:opacity-90 shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px]'
        }`}
        title={plusTitle}
        aria-label={plusTitle}
        aria-haspopup="menu"
        aria-expanded={isOpen}
      >
        {isUploading ? <span className="animate-spin text-xs">⏳</span> : <CordelPlusIcon className={`transition-transform duration-200 ${isOpen ? 'rotate-45' : ''}`} />}
      </button>

      {isOpen && (
        <div role="menu" className="absolute bottom-12 left-0 z-40 bg-cordel-bg-light border-2 border-encre-noire p-2 rounded-[6px_8px_6px_8px] shadow-[3px_3px_0px_0px_#181716] flex flex-col gap-1.5 min-w-[210px] animate-fade-in text-left">
          <div className="text-[8px] font-black uppercase tracking-wider text-cordel-wood border-b border-dashed border-encre-noire/20 pb-1 mb-0.5 select-none">
            {t('forum.chatPlusMenuHeading')}
          </div>

          <button
            type="button"
            role="menuitem"
            disabled={photoDisabled}
            onClick={() => {
              setIsOpen(false);
              onPickAttachment();
            }}
            className={`${ITEM_CLASS} bg-[var(--color-cordel-vert,#2d6a4f)]/15 border border-[var(--color-cordel-vert,#2d6a4f)] hover:bg-[var(--color-cordel-vert,#2d6a4f)]/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <span className="text-base shrink-0">📷</span>
            <span className="truncate">{t('forum.chatPlusPhotoFile')}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={disabled}
            onClick={() => {
              setIsOpen(false);
              onOpenEmoji();
            }}
            className={`${ITEM_CLASS} hover:bg-neutral-200/60 cursor-pointer disabled:opacity-50`}
          >
            <span className="text-base shrink-0">😀</span>
            <span className="truncate">{t('forum.chatPlusEmoji')}</span>
          </button>

          {voiceSupported && (
            <button
              type="button"
              role="menuitem"
              disabled={(busy || isUploading || disabled) && !isListening}
              onClick={handleToggleVoiceFromMenu}
              className={`${ITEM_CLASS} justify-between cursor-pointer disabled:opacity-50 ${
                isListening
                  ? 'bg-[var(--color-cordel-rouge,#8b2a1a)]/15 border border-[var(--color-cordel-rouge,#8b2a1a)] text-[var(--color-cordel-rouge,#8b2a1a)]'
                  : 'hover:bg-neutral-200/60'
              }`}
              title={isListening ? t('voiceDictation.listeningStopTitle') : t('forum.chatPlusVoiceTitle')}
            >
              <span className="flex items-center gap-2.5 truncate">
                <span className="text-base shrink-0">{isListening ? '🔴' : '🎙️'}</span>
                <span className="truncate">{isListening ? t('voiceDictation.stopShort') : t('forum.chatPlusVoice')}</span>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
