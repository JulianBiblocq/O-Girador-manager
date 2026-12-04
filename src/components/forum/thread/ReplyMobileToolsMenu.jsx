/**
 * Tiroir d'outils mobile (« + ») de la barre de réponse compacte du Porte-Voix :
 * regroupe Émojis, Caméra vidéo 480p, Pièce jointe, Formatage enrichi, Sondage et Dictée vocale (< 140 lignes).
 */

import React, { useRef, useEffect } from 'react';
import VoiceDictationButton from '../../common/VoiceDictationButton';
import { useTranslation } from '../../LanguageContext';

export default function ReplyMobileToolsMenu({
  isOpen,
  setIsOpen,
  onToggleEmoji,
  onOpenVideoCapture,
  onExpandEditor,
  onOpenAddPoll,
  onAppendTranscript,
  sending = false
}) {
  const { t } = useTranslation();
  const menuRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutside = (event) => {
      if (!event?.target?.isConnected) return;
      if (menuRef.current && !menuRef.current.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen, setIsOpen]);

  const itemClass =
    'flex items-center gap-2.5 p-1.5 rounded hover:bg-cordel-hover transition-colors text-left w-full cursor-pointer text-xs font-bold text-encre-noire';

  return (
    <div className="relative md:hidden shrink-0 mb-0.5" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-7 h-7 flex items-center justify-center font-black text-sm rounded border transition-all cursor-pointer select-none ${
          isOpen
            ? 'bg-cordel-wood text-white border-encre-noire shadow-none scale-95'
            : 'bg-cordel-wood text-cordel-bg-light border-encre-noire hover:opacity-90 shadow-[1px_1px_0px_0px_var(--encre-noire)]'
        }`}
        title={t('ecoVideo.replyToolsTitle')}
        aria-expanded={isOpen}
      >
        <span className={`transition-transform duration-200 inline-block leading-none ${isOpen ? 'rotate-45' : ''}`}>＋</span>
      </button>

      {isOpen && (
        <div className="absolute bottom-10 left-0 z-40 bg-cordel-bg-light border-2 border-encre-noire p-2 rounded-[6px_8px_6px_8px] shadow-[3px_3px_0px_0px_var(--encre-noire)] flex flex-col gap-1.5 min-w-[205px] animate-fade-in text-left">
          <div className="text-[8px] font-black uppercase tracking-wider text-cordel-wood border-b border-dashed border-encre-noire/20 pb-1 mb-0.5 select-none">
            {t('ecoVideo.replyToolsTitle')}
          </div>

          <button type="button" onClick={() => { setIsOpen(false); onOpenVideoCapture(); }} className={itemClass}>
            <span className="text-sm shrink-0">🎥</span>
            <span className="truncate">{t('ecoVideo.filmBtn')}</span>
          </button>

          <button type="button" onClick={() => { setIsOpen(false); onToggleEmoji(); }} className={itemClass}>
            <span className="text-sm shrink-0">😀</span>
            <span className="truncate">{t('ecoVideo.emojisLabel')}</span>
          </button>

          <button type="button" onClick={() => { setIsOpen(false); onExpandEditor(); }} className={itemClass}>
            <span className="text-sm shrink-0">📎</span>
            <span className="truncate">{t('ecoVideo.attachPhotoFileLabel')}</span>
          </button>

          <button type="button" onClick={() => { setIsOpen(false); onExpandEditor(); }} className={itemClass}>
            <span className="text-sm shrink-0">📝</span>
            <span className="truncate">{t('ecoVideo.richFormatLabel')}</span>
          </button>

          {onOpenAddPoll && (
            <button type="button" onClick={() => { setIsOpen(false); onOpenAddPoll(); }} className={itemClass}>
              <span className="text-sm shrink-0">📊</span>
              <span className="truncate">{t('forum.pollBadge')}</span>
            </button>
          )}

          <div className="flex items-center justify-between p-1.5 rounded hover:bg-cordel-hover transition-colors">
            <span className="text-xs font-bold text-encre-noire flex items-center gap-2.5">
              <span className="text-sm shrink-0">🎙️</span>
              <span>{t('ecoVideo.voiceDictationLabel')}</span>
            </span>
            <VoiceDictationButton
              size="sm"
              onTranscript={(spoken) => { onAppendTranscript(spoken); setIsOpen(false); }}
              disabled={sending}
              title={t('ecoVideo.voiceDictationLabel')}
            />
          </div>
        </div>
      )}
    </div>
  );
}
