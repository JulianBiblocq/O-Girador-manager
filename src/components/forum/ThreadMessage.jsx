/**
 * ThreadMessage.jsx
 * Composant de message de discussion pour le Porte-Voix avec accusé de lecture passif horodaté
 * façon WhatsApp (IntersectionObserver >= 70 % pendant > 1,5 s).
 */

import React, { useRef } from 'react';
import FormattedMessageContent from '../FormattedMessageContent';
import ForumVideoAttachmentCard from './video/ForumVideoAttachmentCard';
import ThreadReactionBar from './thread/ThreadReactionBar';
import { usePresenceContext } from '../../context/PresenceContext';
import { useReadReceipt } from '../../hooks/useReadReceipt';
import ReadReceiptBadge from '../common/ReadReceiptBadge';
import { useTranslation } from '../LanguageContext';

/**
 * Message individuel du Porte-Voix mémoïsé avec détection d'accusé de lecture passif.
 */
function ThreadMessage({
  reply,
  index = 0,
  threadId,
  collectionName = 'forum',
  userId,
  profileData,
  isModeratorOrAdmin = false,
  onDeleteReply,
  onMoveReply,
  onEditReply,
  onReplyToMessage,
  onToggleReaction,
  allUsers = [],
  t: propT,
  formattedTime
}) {
  const i18n = useTranslation();
  const t = propT || i18n.t;
  const { onlineUserIds, isPresenceEnabled } = usePresenceContext();
  const messageDomRef = useRef(null);

  const isCurrentUser = reply.auteurId === userId;
  const isAuthorOnline = isPresenceEnabled !== false && reply.auteurId && onlineUserIds.has(reply.auteurId);

  // Vérification si le message cible des étiquettes ou instruments du membre
  const userPlaysInstrument = (profileData?.instrumentsJoues && profileData.instrumentsJoues.includes(reply.targetTag)) ||
    (profileData?.instrument === reply.targetTag);
  const userHasTag = profileData?.tags && profileData.tags.includes(reply.targetTag);
  const isTagTargeted = reply.targetTag && (userPlaysInstrument || userHasTag);

  // Vérification si le membre est directement nommé/mentionné avec @Prénom Nom
  const userFullName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim().toLowerCase();
  const userFirstName = (profileData?.prenom || '').trim().toLowerCase();
  const rawMsg = (reply.message || '').toLowerCase();

  const isDirectlyMentioned = Boolean(
    (userFullName && rawMsg.includes(`@${userFullName}`)) ||
    (userFirstName && rawMsg.includes(`@${userFirstName}`)) ||
    (reply.mentionedUserIds && Array.isArray(reply.mentionedUserIds) && reply.mentionedUserIds.includes(userId))
  );

  // Accusé de lecture passif via IntersectionObserver
  const currentUserName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || t('commsUi.roleMember');
  const documentTargetId = reply.id || threadId;
  const lecturesMap = reply.lectures || {};
  const isAlreadyRead = Boolean(userId && lecturesMap[userId]);

  useReadReceipt({
    targetRef: messageDomRef,
    collectionName: reply.id ? 'forum_messages' : collectionName,
    documentId: documentTargetId,
    authorId: reply.auteurId,
    currentUserId: userId,
    currentUserName,
    isAlreadyRead,
    enabled: Boolean(documentTargetId && userId),
    minVisibility: 0.7,
    minDurationMs: 1500
  });

  return (
    <div
      ref={messageDomRef}
      className={`
        flex flex-col w-full max-w-[85%]
        ${isCurrentUser ? 'self-end items-end ml-auto' : 'self-start items-start mr-auto'}
      `}
    >
      <div
        className={`
          border-2 p-3 shadow-[2px_2px_0px_0px_#181716] transition-colors relative group min-w-[220px] max-w-full
          ${isDirectlyMentioned
            ? 'theme-bg-jaune border-cordel-wood rounded-[6px_10px_6px_10px] shadow-[3px_3px_0px_0px_#8b2a1a] ring-2 ring-cordel-wood/40 text-encre-noire'
            : isTagTargeted
              ? 'theme-bg-jaune border-cordel-wood rounded-[6px_10px_6px_10px] shadow-[2.5px_2.5px_0px_0px_#8b2a1a] text-encre-noire'
              : isCurrentUser
                ? 'theme-bg-vert border-encre-noire text-white rounded-[10px_2px_8px_10px]'
                : 'bg-white border-encre-noire text-encre-noire rounded-[2px_10px_10px_8px]'}
        `}
      >
        {isDirectlyMentioned ? (
          <span className="text-[8.5px] font-black text-cordel-wood block mb-1 uppercase tracking-wider animate-pulse select-none bg-amber-200/70 border border-cordel-wood/40 px-2 py-0.5 rounded-[4px] w-fit shadow-xs">
            {t('commsUi.mentionedBanner')}
          </span>
        ) : isTagTargeted ? (
          <span className="text-[8px] font-black text-cordel-wood block mb-1 uppercase tracking-wider animate-pulse select-none">
            {t('commsUi.targetedTagBanner', { tag: reply.targetTag })}
          </span>
        ) : null}

        <div className="flex justify-between items-start gap-4 mb-1">
          {!isCurrentUser ? (
            <span className="text-[8px] font-extrabold uppercase tracking-widest text-cordel-wood select-none flex items-center gap-1.5">
              <span>{reply.auteurNom}</span>
              {isAuthorOnline && (
                <span className="relative flex h-2 w-2" title={t('commsUi.memberOnlineTooltip')}>
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
                </span>
              )}
            </span>
          ) : <span />}

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onReplyToMessage && onReplyToMessage(reply)}
              className="text-[10px] font-black cursor-pointer leading-none select-none opacity-70 hover:opacity-100 p-0.5"
              title={t('commsUi.replyMessageTooltip')}
            >
              💬
            </button>
            {isCurrentUser && (
              <button
                type="button"
                onClick={() => onEditReply && onEditReply(index, reply)}
                className="text-[10px] font-black cursor-pointer leading-none select-none opacity-70 hover:opacity-100 p-0.5"
                title={t('commsUi.editMessageTooltip')}
              >
                ✏️
              </button>
            )}
            {isModeratorOrAdmin && (
              <button
                type="button"
                onClick={() => onMoveReply && onMoveReply(index, reply)}
                className="text-[10px] font-black cursor-pointer leading-none select-none opacity-70 hover:opacity-100 p-0.5"
                title={t('commsUi.moveMessageTooltip')}
              >
                ➡️
              </button>
            )}
            {(isCurrentUser || isModeratorOrAdmin) && (
              <button
                type="button"
                onClick={() => onDeleteReply && onDeleteReply(index)}
                className="text-red-600 hover:text-red-800 text-[10px] font-black cursor-pointer leading-none select-none p-0.5 ml-0.5"
                title={t('common.delete')}
              >
                🗑️
              </button>
            )}
          </div>
        </div>

        {reply.message ? (
          <FormattedMessageContent
            content={reply.message}
            className={isCurrentUser ? '!text-white [&_*]:!text-white' : '!text-encre-noire [&_*]:!text-encre-noire'}
          />
        ) : null}
        {reply.videoAttachment?.url && <ForumVideoAttachmentCard videoAttachment={reply.videoAttachment} />}

        <ThreadReactionBar
          reactions={reply.reactions}
          currentUserId={userId}
          onToggle={(emoji) => onToggleReaction && onToggleReaction(index, emoji)}
          allUsers={allUsers}
          t={t}
        />

        {/* Pied du message : accusé de lecture WhatsApp Cordel & horodatage */}
        <div className="flex items-center justify-between gap-2 mt-2 select-none border-t border-dashed border-encre-noire/10 pt-1.5">
          <div className="flex items-center gap-1">
            <ReadReceiptBadge
              lectures={lecturesMap}
              currentUserId={userId}
              authorId={reply.auteurId}
              isAuthorOrBureau={isCurrentUser || isModeratorOrAdmin}
              allMembers={allUsers}
              title={t('commsUi.readReceiptTitle', { author: reply.auteurNom || '' })}
            />
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            {reply.isEdited && (
              <span className="text-[7px] italic font-semibold opacity-50">
                {t('commsUi.editedTag')}
              </span>
            )}
            <span className="text-[7px] font-black opacity-60">
              {formattedTime}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default React.memo(ThreadMessage);
