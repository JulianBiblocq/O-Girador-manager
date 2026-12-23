import React from 'react';
import PrivateChatMessageBubble from '../../chat/PrivateChatMessageBubble';
import ChatDaySeparator from './ChatDaySeparator';
import {
  getChatLocalDayKey,
  formatChatBubbleTime,
  formatChatDaySeparator
} from '../../../utils/chatDateUtils';

/**
 * Zone scrollable des messages d'une discussion privée, de groupe ou du Zap.
 * Insère un bandeau séparateur avant le premier message daté et à chaque
 * changement de jour civil local, tout en conservant `HH:mm` seul dans chaque bulle.
 */
export default function PrivateChatMessageList({
  activeMessages = [],
  isGroup = false,
  isMsgAuthor,
  usersMap = {},
  highlightedId = null,
  currentUserId,
  effectiveReadStatus = {},
  effectiveParticipantIds = [],
  effectiveOtherUser = null,
  locale = 'fr',
  messagesEndRef,
  onOpenLightbox,
  onReply,
  onStartEdit,
  onDelete,
  onToggleReaction,
  t
}) {
  let lastDayKey = null;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-2 pb-6 flex flex-col gap-3.5 bg-cordel-bg-light/40 scrollbar-thin">
      {activeMessages.length === 0 ? (
        <div className="flex-1 flex flex-col justify-center items-center opacity-50 select-none">
          <span className="text-xl mb-2">{isGroup ? '👥' : '✉️'}</span>
          <span className="text-[10px] font-bold uppercase tracking-wider">
            {isGroup ? t('forumExtra.emptyGroupLoop') : t('forumExtra.emptyDirectLoop')}
          </span>
        </div>
      ) : (
        activeMessages.map((msg) => {
          const isMe = isMsgAuthor(msg);
          const defaultMember = t('common.member');
          const senderProfile = usersMap[msg.senderId] || { prenom: msg.senderName || defaultMember };
          const senderDisplayName =
            msg.senderName ||
            `${senderProfile.prenom || ''} ${senderProfile.nom || ''}`.trim() ||
            defaultMember;
          const isHighlighted = highlightedId === msg.id;

          const dayKey = getChatLocalDayKey(msg.timestamp);
          const showSeparator = Boolean(dayKey && dayKey !== lastDayKey);
          if (dayKey) {
            lastDayKey = dayKey;
          }

          return (
            <React.Fragment key={msg.id}>
              {showSeparator && (
                <ChatDaySeparator
                  label={formatChatDaySeparator(msg.timestamp, locale, t)}
                />
              )}
              <PrivateChatMessageBubble
                msg={msg}
                isMe={isMe}
                isGroup={isGroup}
                isHighlighted={isHighlighted}
                senderProfile={senderProfile}
                senderDisplayName={senderDisplayName}
                currentUserId={currentUserId}
                readStatus={effectiveReadStatus}
                participantIds={effectiveParticipantIds}
                otherUserId={effectiveOtherUser?.id}
                formattedTime={formatChatBubbleTime(msg.timestamp, locale)}
                onOpenLightbox={onOpenLightbox}
                onReply={onReply}
                onStartEdit={onStartEdit}
                onDelete={onDelete}
                onToggleReaction={onToggleReaction}
                t={t}
              />
            </React.Fragment>
          );
        })
      )}
      <div ref={messagesEndRef} className="h-8 shrink-0 pb-6 pointer-events-none" aria-hidden="true" />
    </div>
  );
}
