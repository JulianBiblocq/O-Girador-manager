import React from 'react';
import CordelButton from '../CordelButton';
import EmojiPickerPopover, { EmojiQuickRow } from './EmojiPickerPopover';
import ChatComposerPlusMenu from './ChatComposerPlusMenu';
import VoiceDictationButton from '../common/VoiceDictationButton';

/**
 * Zone de saisie et d'envoi dockée de `PrivateChatView`.
 * Héberge le bouton « + », le bouton Micro pulsant visible durant la dictée continue,
 * la ligne d'émojis rapides et la garde anti-sas d'onboarding.
 */
export default function PrivateChatComposer({
  replyingTo,
  onCancelReply,
  isEmojiPickerOpen,
  setIsEmojiPickerOpen,
  attachmentInputRef,
  privateChatInputRef,
  inputText,
  setInputText,
  sending,
  isUploadingAttachment,
  isSasBlocked,
  groupId,
  isGeneralGroup,
  isGroup,
  conversationName = '',
  voiceDictation,
  onSendMessage,
  onDirectFileUpload,
  t
}) {
  const placeholder = isSasBlocked
    ? (t?.('onboarding.sasWriteBlocked') || '🔒 Finalisez votre inscription pour envoyer des messages.')
    : isGeneralGroup
      ? (t?.('forum.zapPlaceholder') && t('forum.zapPlaceholder') !== 'forum.zapPlaceholder' ? t('forum.zapPlaceholder') : 'Écrire sur le Zap...')
      : isGroup
        ? t('forumExtra.groupMessagePlaceholder', { name: conversationName })
        : (t?.('forum.writeMessagePlaceholder') || 'Rédiger un message...');

  return (
    <div className="shrink-0 flex flex-col border-t-2 border-dashed border-cordel-master-dark/25 p-2.5 pb-[max(env(safe-area-inset-bottom),0.75rem)] bg-[var(--theme-bg)] select-none">
      {replyingTo && (
        <div className="mb-2 p-1.5 bg-amber-100/90 border border-encre-noire rounded flex items-center justify-between text-[10px]">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <span className="font-bold text-cordel-wood shrink-0">
              {t('forumExtra.replyingToPrefix', { name: replyingTo.senderName })}
            </span>
            <span className="truncate italic text-cordel-master-dark">{replyingTo.content}</span>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="text-xs font-bold text-cordel-wood hover:text-red-700 px-1 cursor-pointer shrink-0"
            title={t('forumExtra.cancelReplyTooltip', 'Annuler la réponse')}
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex items-center gap-1.5 px-1 pb-1.5">
        <span className="text-[8px] font-black uppercase text-cordel-wood opacity-75 shrink-0">
          {t('forumExtra.emojisLabel', 'Émojis :')}
        </span>
        <EmojiQuickRow
          onSelectEmoji={(emoji) => { if (!isSasBlocked) setInputText((prev) => (prev || '') + emoji); }}
          onOpenFullPicker={() => { if (!isSasBlocked) setIsEmojiPickerOpen((prev) => !prev); }}
          className="flex-1"
        />
      </div>

      <form onSubmit={onSendMessage} className="relative flex items-end gap-2">
        {isEmojiPickerOpen && !isSasBlocked && (
          <EmojiPickerPopover
            onSelectEmoji={(emoji) => {
              setInputText((prev) => (prev || '') + emoji);
              setIsEmojiPickerOpen(false);
            }}
            onClose={() => setIsEmojiPickerOpen(false)}
          />
        )}

        <input
          ref={attachmentInputRef}
          type="file"
          accept="image/*,image/heic,image/heif,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip,.mp3,.ogg,.wav"
          onChange={onDirectFileUpload}
          disabled={sending || isUploadingAttachment || !groupId || isSasBlocked}
          className="hidden"
        />

        <ChatComposerPlusMenu
          canAttach={Boolean(groupId)}
          isUploading={isUploadingAttachment}
          busy={sending}
          disabled={isSasBlocked}
          onPickAttachment={() => attachmentInputRef.current?.click()}
          onOpenEmoji={() => setIsEmojiPickerOpen((prev) => !prev)}
          voiceDictation={voiceDictation}
        />

        {voiceDictation?.isListening && (
          <VoiceDictationButton
            size="md"
            speech={voiceDictation}
            disabled={sending || isSasBlocked}
            className="mb-0.5"
          />
        )}

        <textarea
          ref={privateChatInputRef}
          rows={1}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (!sending && !isSasBlocked && inputText.trim()) onSendMessage(e);
            }
          }}
          placeholder={placeholder}
          disabled={sending || isSasBlocked}
          className="theme-input text-xs font-bold py-2 bg-cordel-bg-light flex-1 min-w-0 resize-none max-h-32 overflow-y-auto min-h-[38px] leading-relaxed"
        />

        <CordelButton
          type="submit"
          variant="vert"
          useExtremeBorder={true}
          disabled={sending || isSasBlocked || !inputText.trim()}
          className="px-4 py-2 text-[10px] font-black uppercase tracking-wider min-h-[38px] shrink-0 mb-0.5"
        >
          {t('common.send', 'Envoyer')}
        </CordelButton>
      </form>
    </div>
  );
}
