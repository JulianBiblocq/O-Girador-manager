import React from 'react';
import MessageReadReceipt from '../forum/MessageReadReceipt';
import { isMessageReadByAll } from '../../utils/readReceiptUtils';

/**
 * Sous-composant regroupant les citations et pièces jointes (photo / fichier)
 * affichées à l'intérieur d'une bulle de conversation privée ou du Zap.
 */
export function PrivateChatBubbleAttachments({ msg, isMe, onOpenLightbox, t }) {
  return (
    <>
      {msg.replyTo && (
        <div className={`p-1.5 mb-1 rounded text-[10px] border-l-2 ${isMe ? 'bg-[var(--zap-own-surface)] border-[var(--zap-own-border)] text-[var(--zap-own-text)]' : 'bg-amber-50 border-[var(--color-cordel-rouge)] text-encre-noire'}`}>
          <span className="font-bold block text-[9px] opacity-85">{msg.replyTo.senderName} :</span>
          <p className="truncate italic">{msg.replyTo.content}</p>
        </div>
      )}

      {msg.imageUrl && (
        <div
          className="mt-1 mb-1 rounded-[6px_8px_6px_7px] overflow-hidden border-2 border-encre-noire shadow-[2px_2px_0px_0px_var(--encre-noire)] cursor-pointer bg-black/10 group/img relative max-w-[240px] sm:max-w-[300px]"
          onClick={() => onOpenLightbox(msg.imageUrl)}
          title={t('forumExtra.clickToZoomPhoto')}
        >
          <img
            src={msg.thumbnailUrl || msg.imageUrl}
            alt={msg.mediaName || t('forum.sharedPhotoAlt')}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              if (msg.imageUrl && e.target.src !== msg.imageUrl) e.target.src = msg.imageUrl;
            }}
            className="w-full max-h-60 object-cover object-center block group-hover/img:scale-105 transition-transform duration-200"
          />
          <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1 select-none">
            <span>{t('forumExtra.zoomBtn')}</span>
          </div>
        </div>
      )}

      {msg.fileUrl && (
        <div className="mt-1 mb-1">
          <a
            href={msg.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-[6px] border-2 text-xs font-bold transition-all shadow-[1.5px_1.5px_0px_0px_var(--encre-noire)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none ${
              isMe
                ? 'bg-[var(--zap-own-surface)] text-[var(--zap-own-text)] border-[var(--zap-own-border)] hover:opacity-90'
                : 'bg-cordel-bg text-encre-noire border-encre-noire hover:bg-amber-50'
            }`}
            title={t('forumExtra.downloadAttachmentTitle')}
          >
            <span className="text-sm shrink-0">📄</span>
            <span className="truncate max-w-[190px] underline decoration-dashed">
              {msg.fileName || t('forumExtra.attachedDocDefault')}
            </span>
            <span className="text-[10px] opacity-75 shrink-0 font-mono">↗</span>
          </a>
        </div>
      )}
    </>
  );
}

/**
 * Pied de bulle : boutons d'action (Répondre, Éditer, Supprimer), mention modifié,
 * horodatage et indicateur de lecture.
 */
export function PrivateChatBubbleFooter({
  msg,
  isMe,
  hasTextContent,
  senderDisplayName,
  currentUserId,
  readStatus,
  participantIds,
  isGroup,
  otherUserId,
  formattedTime,
  onReply,
  onStartEdit,
  onDelete,
  t
}) {
  const receiptStatus = isMe && isMessageReadByAll({
    message: msg,
    currentUserId,
    readStatus,
    participantIds,
    isGroup,
    otherUserId
  })
    ? 'read'
    : 'sent';

  return (
    <div className="flex items-center justify-between gap-2 mt-0.5">
      <div className="flex items-center gap-1.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => onReply({
            id: msg.id,
            senderName: isMe ? t('common.you') : senderDisplayName,
            content: msg.content || (msg.imageUrl ? t('forumExtra.photoLabel') : (msg.fileUrl ? `📎 ${msg.fileName || t('common.file')}` : ''))
          })}
          className={`text-[9px] font-bold cursor-pointer ${
            isMe ? 'text-[var(--zap-own-accent)] hover:underline' : 'text-encre-noire/75 hover:text-encre-noire'
          }`}
          title={t('forumExtra.replyTooltip')}
        >
          {t('forumExtra.replyBtn')}
        </button>

        {isMe && (
          <>
            {hasTextContent && (
              <button
                type="button"
                onClick={() => onStartEdit(msg)}
                className="text-[9px] font-bold cursor-pointer text-[var(--zap-own-accent)] hover:underline transition-colors"
                title={t('forumExtra.editTooltip')}
              >
                {t('forumExtra.editBtn')}
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(msg)}
              className="text-[9px] font-bold cursor-pointer text-[var(--zap-own-danger)] hover:underline transition-colors"
              title={t('forumExtra.deleteTooltip')}
            >
              {t('forumExtra.deleteBtn')}
            </button>
          </>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {msg.isEdited && (
          <span className={`text-[7px] italic font-semibold ${isMe ? 'text-[var(--zap-own-muted)]' : 'text-encre-noire/60'}`}>
            {t('forumExtra.editedTag')}
          </span>
        )}
        <span className={`text-[8px] font-black uppercase text-right ${isMe ? 'text-[var(--zap-own-muted)]' : 'text-encre-noire opacity-70'}`}>
          {formattedTime}
        </span>
        {isMe && <MessageReadReceipt status={receiptStatus} />}
      </div>
    </div>
  );
}
