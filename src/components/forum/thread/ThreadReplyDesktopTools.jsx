import React from 'react';
import VoiceDictationButton from '../../common/VoiceDictationButton';
import { useTranslation } from '../../LanguageContext';

/**
 * Barre d'outils desktop (>= md) de `ThreadReplyBar` :
 * dépliage éditeur, caméra 480p, pièce jointe, émojis, sondage et dictée vocale continue.
 */
export default function ThreadReplyDesktopTools({
  isCompactEmojiOpen,
  onExpandEditor,
  onOpenVideoCapture,
  onToggleEmoji,
  onOpenAddPoll,
  voiceDictation,
  sending = false,
  t: propT
}) {
  const i18n = useTranslation();
  const t = propT || i18n.t;
  return (
    <div className="hidden md:flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={onExpandEditor}
        className="w-7 h-7 flex items-center justify-center font-black text-xs text-cordel-wood hover:text-encre-noire bg-cordel-bg hover:bg-cordel-hover rounded border border-cordel-master-dark/30 cursor-pointer shrink-0 transition-all mb-0.5"
        title={t('commsUi.replyOptionsTooltip')}
      >
        ➕
      </button>

      <button
        type="button"
        onClick={onOpenVideoCapture}
        className="h-7 px-1.5 flex items-center gap-1 font-black text-xs text-cordel-wood hover:text-encre-noire bg-cordel-bg hover:bg-cordel-hover rounded border border-cordel-master-dark/30 cursor-pointer shrink-0 transition-all mb-0.5 shadow-xs"
        title={t('ecoVideo.filmBtnTooltip')}
      >
        <span>🎥</span>
        <span className="text-[9.5px] uppercase tracking-wider hidden lg:inline">
          {t('ecoVideo.filmShortLabel')}
        </span>
      </button>

      <button
        type="button"
        onClick={onExpandEditor}
        className="w-7 h-7 flex items-center justify-center text-xs text-cordel-wood hover:text-encre-noire bg-cordel-bg hover:bg-white rounded border border-cordel-master-dark/30 cursor-pointer shrink-0 transition-all mb-0.5"
        title={t('commsUi.attachExpandTooltip')}
      >
        📎
      </button>

      <button
        type="button"
        onClick={onToggleEmoji}
        className={`w-7 h-7 flex items-center justify-center text-sm rounded border transition-all cursor-pointer shrink-0 mb-0.5 ${
          isCompactEmojiOpen
            ? 'bg-cordel-wood text-white border-encre-noire'
            : 'bg-cordel-bg hover:bg-white border-cordel-master-dark/30'
        }`}
        title={t('commsUi.chooseEmojiTooltip')}
      >
        😀
      </button>

      {onOpenAddPoll && (
        <button
          type="button"
          onClick={onOpenAddPoll}
          className="h-7 px-1.5 flex items-center gap-1 font-black text-xs text-cordel-wood hover:text-encre-noire bg-cordel-bg hover:bg-white rounded border border-cordel-master-dark/30 cursor-pointer shrink-0 transition-all mb-0.5 shadow-xs"
          title={t('commsUi.createPollTooltip')}
        >
          <span>📊</span>
          <span className="text-[9.5px] uppercase tracking-wider hidden lg:inline">{t('commsUi.editorPollShort')}</span>
        </button>
      )}

      <div className="mb-0.5">
        <VoiceDictationButton
          size="sm"
          speech={voiceDictation}
          disabled={sending}
          title={t('commsUi.dictateReplyTooltip')}
        />
      </div>
    </div>
  );
}
