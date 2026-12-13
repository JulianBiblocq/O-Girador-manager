import React, { useState, useRef, useCallback } from 'react';
import CordelButton from '../../CordelButton';
import RichTextEditor from '../../RichTextEditor';
import EmojiPickerPopover, { EmojiQuickRow } from '../EmojiPickerPopover';
import { MentionDropdown, getMentionQueryAtCursor, filterUsersByMentionQuery } from '../MentionAutocomplete';
import { getTagId } from '../../../utils/tagUtils';
import VoiceDictationButton from '../../common/VoiceDictationButton';
import ReplyMobileToolsMenu from './ReplyMobileToolsMenu';
import ThreadReplyDesktopTools from './ThreadReplyDesktopTools';
import EcoVideoCaptureModal from '../video/EcoVideoCaptureModal';
import PendingVideoAttachmentBar from '../video/PendingVideoAttachmentBar';
import { useSpeechToText } from '../../../hooks/useSpeechToText';
import { appendSpokenSegment } from '../../../utils/speechSilenceWatchdog';
import { isBlockedByOnboardingSas } from '../../../utils/lot6PoleAccessUtils';
import { hasValidReplyContent } from '../../../utils/threadReplyPayloadHelper';
import { useTranslation } from '../../LanguageContext';

export default function ThreadReplyBar({
  isReadOnly = false,
  replyText = '',
  setReplyText,
  videoAttachment = null,
  setVideoAttachment,
  sending = false,
  onSubmit,
  selectedTarget = '',
  setSelectedTarget,
  availableTargets = [],
  profileData,
  lienDepotForum = '',
  allUsers = [],
  thread, groupId = '', user,
  isModeratorOrAdmin: _isModeratorOrAdmin = false,
  replyingTo = null,
  onCancelReply,
  onOpenAddPoll,
  onExpand,
  onAutoResize,
  t: propT
}) {
  const i18n = useTranslation();
  const t = propT || i18n.t;
  const [isReplyExpanded, setIsReplyExpanded] = useState(false);
  const [isTargetingExpanded, setIsTargetingExpanded] = useState(false);
  const [isCompactEmojiOpen, setIsCompactEmojiOpen] = useState(false);
  const [isMobileToolsOpen, setIsMobileToolsOpen] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [compactMentionQuery, setCompactMentionQuery] = useState(null);
  const compactInputRef = useRef(null);
  const effectiveGroupId = thread?.groupId || profileData?.groupId || user?.groupId || groupId || '';
  const isSasBlocked = isBlockedByOnboardingSas(profileData);

  const handleAppendVoice = useCallback(
    (spokenText) => setReplyText((prev) => appendSpokenSegment(prev, spokenText)),
    [setReplyText]
  );
  const voiceDictation = useSpeechToText({
    onTranscript: handleAppendVoice,
    resetKey: `${thread?.id || ''}:${isReplyExpanded ? 'exp' : 'cmp'}`
  });

  const handleReplySubmit = (event) => {
    if (isSasBlocked) {
      event?.preventDefault?.();
      return;
    }
    voiceDictation.stopListening();
    onSubmit(event);
  };

  // Défilement automatique vers le bas lors du dépliage du champ de saisie
  React.useEffect(() => {
    if (!isReplyExpanded || !onExpand) return undefined;
    const timer = setTimeout(() => onExpand(), 100);
    return () => clearTimeout(timer);
  }, [isReplyExpanded, onExpand]);

  // Ajustement dynamique de la hauteur du champ de saisie compact (auto-resize jusqu'à max-h-32 = 128px)
  React.useEffect(() => {
    const el = compactInputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
    if (onAutoResize) onAutoResize();
  }, [replyText, isReplyExpanded, onAutoResize]);

  if (isReadOnly || isSasBlocked) {
    return (
      <div className="p-3 text-center border-2 border-dashed border-cordel-wood/30 bg-cordel-bg rounded-md select-none mt-2">
        <span className="text-xs font-black text-cordel-wood">
          {isSasBlocked ? t('onboarding.sasWriteBlocked') : t('commsUi.readOnlyChannelBanner')}
        </span>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleReplySubmit}
      className="shrink-0 border-t border-dashed border-cordel-master-dark/25 bg-[var(--theme-bg)] pt-2 pb-[max(env(safe-area-inset-bottom),0.75rem)] flex flex-col gap-2 select-none"
    >
      {/* Bandeau contextuel élégant de réponse / citation */}
      {replyingTo && (
        <div className="flex items-center justify-between gap-2 p-1.5 px-3 bg-amber-500/15 border-l-4 border-cordel-wood rounded-r text-left animate-fade-in shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs shrink-0">↩️</span>
            <div className="flex flex-col min-w-0">
              <span className="text-[9px] font-black uppercase tracking-wider text-cordel-wood truncate">
                {t('commsUi.replyingToBanner', { author: replyingTo.authorName })}
              </span>
              <span className="text-[10px] text-stone-700 dark:text-stone-300 truncate italic">
                "{replyingTo.snippet}"
              </span>
            </div>
          </div>
          {onCancelReply && (
            <button
              type="button"
              onClick={onCancelReply}
              className="text-stone-500 hover:text-cordel-rouge p-1 text-xs font-black cursor-pointer shrink-0 transition-colors"
              title={t('commsUi.cancelQuoteTooltip')}
            >
              ✕
            </button>
          )}
        </div>
      )}

      <PendingVideoAttachmentBar
        videoAttachment={videoAttachment}
        onClear={() => setVideoAttachment && setVideoAttachment(null)}
        disabled={sending}
      />

      {!isReplyExpanded ? (
        /* Barre compacte fixée avec ligne d'émoticônes */
        <div className="flex flex-col gap-1">
          {/* Petite ligne d'émoticônes fréquents en accès direct */}
          <div className="flex items-center gap-1.5 px-1">
            <span className="text-[8px] font-black uppercase text-cordel-wood opacity-75 shrink-0 select-none">
              {t('commsUi.editorEmojisPrefix')}
            </span>
            <EmojiQuickRow
              onSelectEmoji={(emoji) => setReplyText((prev) => (prev || '') + emoji)}
              onOpenFullPicker={() => setIsCompactEmojiOpen((prev) => !prev)}
              className="flex-1"
            />
          </div>

          <div className="relative flex items-end gap-1.5 sm:gap-2 p-1.5 bg-cordel-bg-light border-2 border-encre-noire rounded-[6px_8px_6px_8px] shadow-[1.5px_1.5px_0px_0px_#181716]">
            {isCompactEmojiOpen && (
              <EmojiPickerPopover
                onSelectEmoji={(emoji) => {
                  setReplyText((prev) => (prev || '') + emoji);
                  setIsCompactEmojiOpen(false);
                }}
                onClose={() => setIsCompactEmojiOpen(false)}
              />
            )}

            {/* Autocomplétion lors de la saisie d'un @ dans la barre compacte */}
            {compactMentionQuery && (
              <MentionDropdown
                suggestions={filterUsersByMentionQuery(allUsers, compactMentionQuery.query)}
                onSelectUser={(targetUser) => {
                  const fullName = `${targetUser.prenom || ''} ${targetUser.nom || ''}`.trim() || targetUser.email || t('commsUi.roleMember');
                  const mentionInsert = `@${fullName} `;
                  const nextText = replyText.slice(0, compactMentionQuery.start) + mentionInsert + replyText.slice(compactMentionQuery.end);
                  setReplyText(nextText);
                  setCompactMentionQuery(null);
                  if (compactInputRef.current) compactInputRef.current.focus();
                }}
                onClose={() => setCompactMentionQuery(null)}
                position="top"
              />
            )}

            {/* 1. Mode mobile (< md) : Bouton d'action unique carré « + » + micro pulsant visible si écoute active */}
            <ReplyMobileToolsMenu
              isOpen={isMobileToolsOpen}
              setIsOpen={setIsMobileToolsOpen}
              onToggleEmoji={() => setIsCompactEmojiOpen((prev) => !prev)}
              onOpenVideoCapture={() => setIsVideoModalOpen(true)}
              onExpandEditor={() => setIsReplyExpanded(true)}
              onOpenAddPoll={onOpenAddPoll}
              voiceDictation={voiceDictation}
              sending={sending}
            />
            {voiceDictation.isListening && (
              <div className="md:hidden shrink-0 mb-0.5">
                <VoiceDictationButton size="sm" speech={voiceDictation} disabled={sending} />
              </div>
            )}

            {/* 2. Mode grand écran (>= md) : Affichage en ligne */}
            <ThreadReplyDesktopTools
              isCompactEmojiOpen={isCompactEmojiOpen}
              onExpandEditor={() => setIsReplyExpanded(true)}
              onOpenVideoCapture={() => setIsVideoModalOpen(true)}
              onToggleEmoji={() => setIsCompactEmojiOpen((prev) => !prev)}
              onOpenAddPoll={onOpenAddPoll}
              voiceDictation={voiceDictation}
              sending={sending}
              t={t}
            />

            <textarea
              ref={compactInputRef}
              rows={1}
              value={replyText ? (replyText.includes('<') ? replyText.replace(/<[^>]*>/g, '') : replyText) : ''}
              onChange={(e) => {
                const val = e.target.value;
                setReplyText(val);
                setCompactMentionQuery(getMentionQueryAtCursor(val, e.target.selectionStart));
              }}
              onKeyDown={(e) => {
                // Touche Entrée simple (sans Shift) : envoi du message si aucune suggestion de mention ouverte
                if (e.key === 'Enter' && !e.shiftKey && !compactMentionQuery) {
                  e.preventDefault();
                  if (!sending && hasValidReplyContent(replyText, videoAttachment)) {
                    handleReplySubmit(e);
                  }
                }
              }}
              placeholder={t('forum.writeReplyPlaceholder')}
              disabled={sending}
              className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-encre-noire placeholder:opacity-50 outline-none px-1 resize-none max-h-32 overflow-y-auto leading-relaxed py-1 min-h-[28px]"
            />
            <CordelButton
              type="submit"
              variant="ocre"
              disabled={sending || !hasValidReplyContent(replyText, videoAttachment)}
              className="text-xs px-3 py-1 uppercase font-bold tracking-wider shrink-0 mb-0.5"
            >
              {sending ? '...' : '➤'}
            </CordelButton>
          </div>
        </div>
      ) : (
        /* Vue dépliée à la demande */
        <div className="flex flex-col gap-2 bg-cordel-bg-light p-3 border-2 border-encre-noire rounded-[6px_8px_6px_8px] shadow-[2px_2px_0px_0px_#181716]">
          <div className="flex justify-between items-center pb-1 border-b border-dashed border-cordel-master-dark/20">
            <span className="text-[9px] font-black uppercase tracking-wider text-cordel-wood">
              ✍️ {t('forum.writeReplyPlaceholder')}
            </span>
            <button
              type="button"
              onClick={() => setIsReplyExpanded(false)}
              className="text-[9px] font-black text-cordel-master-dark/60 hover:text-encre-noire hover:underline cursor-pointer"
              title={t('commsUi.collapseToCompactTooltip')}
            >
              {t('commsUi.collapseBtn')}
            </button>
          </div>

          {/* Options de ciblage & mentions (dépliables) */}
          <div className="flex flex-col gap-2 pt-1 pb-2 border-b border-dashed border-cordel-master-dark/15 select-none">
            <button
              type="button"
              onClick={() => setIsTargetingExpanded(!isTargetingExpanded)}
              className="text-[9px] font-black uppercase tracking-wider text-cordel-master-dark hover:text-cordel-wood flex items-center gap-1.5 w-fit cursor-pointer transition-colors"
            >
              {isTargetingExpanded ? t('commsUi.hideTargetingOptions') : t('commsUi.showTargetingOptions')}
            </button>

            {isTargetingExpanded && (
              <div className="flex flex-col gap-2 p-2 bg-cordel-master-light/5 border border-cordel-master-dark/20 rounded">
                {/* Sélecteur de groupe cible */}
                <div className="flex flex-col gap-1">
                  <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
                    🗣️ {t('forum.targetGroup')}
                  </label>
                  <select
                    value={selectedTarget}
                    onChange={(e) => setSelectedTarget(e.target.value)}
                    disabled={sending}
                    className="theme-input w-full disabled:opacity-50 text-[10px] py-1 font-bold bg-cordel-bg"
                  >
                    <option value="">{t('forum.targetAll')}</option>
                    {availableTargets.map((target) => (
                      <option key={target} value={target}>
                        {target}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Étiquettes de mention rapide */}
                {availableTargets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 select-none mt-1">
                    <span className="text-[9px] font-black uppercase text-cordel-master-dark opacity-60">{t('commsUi.mentionPrefix')}</span>
                    {availableTargets.map((tag) => {
                      const tagLabel = typeof tag === 'string' ? tag : getTagId(tag);
                      return (
                        <button
                          key={tagLabel}
                          type="button"
                          onClick={() => setReplyText((prev) => (prev || '') + `@${tagLabel} `)}
                          className="px-2 py-0.5 text-[9px] font-bold bg-cordel-bg border border-cordel-master-dark/20 rounded hover:border-encre-noire transition-all cursor-pointer shadow-[1px_1px_0px_0px_rgba(24,23,22,0.15)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none"
                        >
                          @{tagLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Éditeur enrichi TipTap */}
          <RichTextEditor
            value={replyText}
            onChange={setReplyText}
            disabled={sending}
            placeholder={t('forum.writeReplyPlaceholder')}
            groupId={thread?.groupId || profileData?.groupId || user?.groupId || groupId || ''}
            lienDepotForum={lienDepotForum}
            allUsers={allUsers}
            minHeight="85px"
            onAddPoll={onOpenAddPoll}
          />

          <div className="flex justify-between items-center pt-1 border-t border-dashed border-cordel-master-dark/15">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsReplyExpanded(false)}
                className="text-[10px] font-bold text-cordel-master-dark hover:underline cursor-pointer"
              >
                {t('commsUi.compactModeBtn')}
              </button>
              <button
                type="button"
                onClick={() => setIsVideoModalOpen(true)}
                className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-cordel-wood hover:text-encre-noire bg-cordel-bg hover:bg-cordel-hover rounded border border-cordel-master-dark/30 cursor-pointer transition-all flex items-center gap-1 shadow-xs"
                title={t('ecoVideo.filmBtnTooltip')}
              >
                <span>{t('ecoVideo.filmBtn')}</span>
              </button>
              {onOpenAddPoll && (
                <button
                  type="button"
                  onClick={onOpenAddPoll}
                  className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-cordel-wood hover:text-encre-noire bg-cordel-bg hover:bg-cordel-hover rounded border border-cordel-master-dark/30 cursor-pointer transition-all flex items-center gap-1 shadow-xs"
                >
                  <span>📊</span>
                  <span>{t('commsUi.editorPollShort')}</span>
                </button>
              )}
            </div>
            <CordelButton
              variant="ocre"
              useExtremeBorder={true}
              disabled={sending || !hasValidReplyContent(replyText, videoAttachment)}
              className="text-xs px-5 py-2 uppercase font-bold tracking-widest"
            >
              {sending ? t('forum.sendingMsg') : t('common.send')}
            </CordelButton>
          </div>
        </div>
      )}

      <EcoVideoCaptureModal
        isOpen={isVideoModalOpen}
        onClose={() => setIsVideoModalOpen(false)}
        groupId={effectiveGroupId}
        defaultTitle={thread?.titre || ''}
        defaultPupitreId={selectedTarget || null}
        onVideoReady={(att) => setVideoAttachment && setVideoAttachment(att)}
      />
    </form>
  );
}
