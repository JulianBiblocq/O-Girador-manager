import React from 'react';
import XiloAvatar from '../XiloAvatar';
import ChatYouTubePreview from '../forum/ChatYouTubePreview';
import { PrivateChatBubbleAttachments, PrivateChatBubbleFooter } from './PrivateChatBubbleMedia';
import '../../styles/zap-bubbles.css';

const URL_SPLIT_RE = /(https?:\/\/[^\s]+)/g;
const URL_TEST_RE = /^https?:\/\/[^\s]+$/;
const QUICK_REACTIONS = ['👍', '❤️', '👏', '😂'];

/** Rend les liens HTTP(S) cliquables avec un contraste adapté à la bulle. */
function renderMessageWithLinks(content, isMe) {
  const parts = String(content || '').split(URL_SPLIT_RE);
  const linkClass = isMe
    ? 'text-[var(--zap-own-accent)] underline break-all hover:opacity-80'
    : 'text-cordel-wood underline break-all hover:opacity-80';

  return parts.map((part, idx) => {
    if (URL_TEST_RE.test(part)) {
      return (
        <a key={idx} href={part} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Bulle de message complète pour PrivateChatView (1-à-1, Groupe et Le Zap).
 * Applique les jetons CSS immuables Vert Sauge (`--zap-own-*`) sur les messages envoyés.
 */
export default function PrivateChatMessageBubble({
  msg,
  isMe,
  isGroup,
  isHighlighted,
  senderProfile,
  senderDisplayName,
  currentUserId,
  readStatus,
  participantIds,
  otherUserId,
  formattedTime,
  onOpenLightbox,
  onReply,
  onStartEdit,
  onDelete,
  onToggleReaction,
  t
}) {
  const hasTextContent = Boolean(
    msg.content && msg.content !== '📷 Photo' && (!msg.fileUrl || msg.content !== `📎 ${msg.fileName}`)
  );

  const bubbleClasses = isMe
    ? 'bg-[var(--zap-own-bg)] text-[var(--zap-own-text)] border-2 border-[var(--zap-own-border)] shadow-[2.5px_2.5px_0px_0px_rgba(24,23,22,0.15)] rounded-tr-none'
    : 'bg-[var(--cordel-master-bg)] text-encre-noire border-2 border-encre-noire shadow-[2.5px_2.5px_0px_0px_rgba(24,23,22,0.15)] rounded-tl-none';

  return (
    <div
      id={`chat-msg-${msg.id}`}
      className={`flex flex-col w-full transition-all duration-300 ${isMe ? 'items-end' : 'items-start'} ${isHighlighted ? 'ring-2 ring-[var(--color-cordel-ocre)] bg-amber-100/50 rounded-lg p-1.5' : ''}`}
    >
      {isGroup && !isMe && (
        <div className="flex items-center gap-1.5 mb-1 pl-1">
          <XiloAvatar src={msg.senderAvatar || senderProfile.photoURL} name={senderDisplayName} size={18} />
          <span className="text-[10px] font-extrabold text-cordel-wood">{senderDisplayName}</span>
        </div>
      )}

      <div className="relative group max-w-[80%] flex flex-col">
        <div className={`px-3.5 py-2.5 rounded-[8px_12px_10px_9px] flex flex-col gap-1 ${bubbleClasses}`}>
          <PrivateChatBubbleAttachments
            msg={msg}
            isMe={isMe}
            onOpenLightbox={onOpenLightbox}
            t={t}
          />

          {hasTextContent && (
            <p className="text-xs font-semibold whitespace-pre-wrap leading-relaxed select-text">
              {renderMessageWithLinks(msg.content, isMe)}
            </p>
          )}

          {msg.content && <ChatYouTubePreview text={msg.content} />}

          <PrivateChatBubbleFooter
            msg={msg}
            isMe={isMe}
            hasTextContent={hasTextContent}
            senderDisplayName={senderDisplayName}
            currentUserId={currentUserId}
            readStatus={readStatus}
            participantIds={participantIds}
            isGroup={isGroup}
            otherUserId={otherUserId}
            formattedTime={formattedTime}
            onReply={onReply}
            onStartEdit={onStartEdit}
            onDelete={onDelete}
            t={t}
          />
        </div>

        {msg.reactions && Object.keys(msg.reactions).length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
            {Object.entries(msg.reactions).map(([emoji, uids]) => {
              if (!Array.isArray(uids) || uids.length === 0) return null;
              const hasReacted = uids.includes(currentUserId);
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onToggleReaction && onToggleReaction(msg.id, emoji)}
                  className={`px-1.5 py-0.5 text-[10px] rounded-full border flex items-center gap-1 cursor-pointer transition-all ${
                    hasReacted
                      ? 'bg-amber-200 border-encre-noire text-encre-noire font-black shadow-xs scale-105'
                      : 'bg-white/90 border-encre-noire/25 text-encre-noire hover:bg-amber-50'
                  }`}
                  title={t('forumExtra.reactionsCountTooltip', { count: uids.length })}
                >
                  <span>{emoji}</span>
                  <span className="text-[8px]">{uids.length}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className={`opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 mt-0.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
          {QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onToggleReaction && onToggleReaction(msg.id, emoji)}
              className="text-xs hover:scale-125 transition-transform p-0.5 cursor-pointer"
              title={t('forumExtra.reactWithTooltip', { emoji })}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
