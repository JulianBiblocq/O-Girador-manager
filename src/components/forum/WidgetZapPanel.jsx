import React, { useState, useEffect, useRef, useMemo } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import CordelButton from '../CordelButton';
import XiloAvatar from '../XiloAvatar';
import { getGeneralConversationId, ensureGeneralGroupConversation } from '../../utils/generalGroupChatUtils';
import { useConversationMessages } from '../../hooks/useConversationMessages';
import { useZapPhotoUpload } from '../../hooks/useZapPhotoUpload';
import CordelPlusIcon from '../common/CordelPlusIcon';
import { extractFirstYouTubeIdFromText } from './ChatYouTubePreview';
import ChatDaySeparator from './chat/ChatDaySeparator';
import {
  getChatLocalDayKey,
  formatChatBubbleTime,
  formatChatDaySeparator
} from '../../utils/chatDateUtils';
import { useTranslation } from '../LanguageContext';
import { isBlockedByOnboardingSas } from '../../utils/lot6PoleAccessUtils';
import '../../styles/zap-bubbles.css';

/** Mini-tchat interactif branché en temps réel sur « 💬 Le Zap » (`general_${groupId}`). */
export default function WidgetZapPanel({
  groupId, user, profileData, isMobile = false, onOpenZap, onUnreadCountChange, t: propT, locale: propLocale
}) {
  const i18n = useTranslation();
  const t = propT || i18n.t;
  const activeLocale = propLocale || i18n.locale;

  const effectiveUser = useMemo(
    () => user || auth?.currentUser || (profileData?.uid ? { uid: profileData.uid } : null),
    [user, profileData]
  );
  const currentUserId = effectiveUser?.uid || profileData?.id || '';
  const effectiveGroupId = (groupId || profileData?.groupId || '').trim();
  const generalConvId = useMemo(() => getGeneralConversationId(effectiveGroupId), [effectiveGroupId]);
  const isSasBlocked = isBlockedByOnboardingSas(profileData);

  const [convDoc, setConvDoc] = useState(null);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef(null);
  const desktopListRef = useRef(null);

  useEffect(() => {
    const hasAuthSession = Boolean(currentUserId || auth?.currentUser?.uid) || isDemoMode();
    if (!generalConvId || !hasAuthSession || isSasBlocked) return;
    ensureGeneralGroupConversation({ userId: currentUserId, groupId: effectiveGroupId });
    const unsub = onSnapshot(doc(db, 'conversations', generalConvId), (snap) => {
      if (snap.exists()) setConvDoc({ id: snap.id, ...snap.data() });
    }, () => {});
    return () => unsub();
  }, [generalConvId, currentUserId, effectiveGroupId, isSasBlocked]);

  const { messages, sendMessage } = useConversationMessages(
    generalConvId, effectiveGroupId, effectiveUser, profileData, convDoc?.participantIds || [], convDoc
  );
  const { uploadingPhoto, photoError, clearPhotoError, handlePhotoChange } = useZapPhotoUpload({
    groupId: effectiveGroupId, sendMessage, caption: inputText, onSent: () => setInputText(''), t
  });

  const unreadZapCount = useMemo(() => {
    if (!currentUserId) return 0;
    const lastReadMs = convDoc?.readStatus?.[currentUserId] ? new Date(convDoc.readStatus[currentUserId]).getTime() : 0;
    if (messages.length > 0) {
      return messages.filter((m) => m.senderId && m.senderId !== currentUserId && (lastReadMs <= 0 || new Date(m.timestamp || 0).getTime() > lastReadMs)).length;
    }
    if (convDoc?.lastMessage && convDoc.lastMessage.senderId !== currentUserId) {
      return lastReadMs <= 0 || new Date(convDoc.lastMessage.timestamp || 0).getTime() > lastReadMs ? 1 : 0;
    }
    return 0;
  }, [messages, convDoc, currentUserId]);

  useEffect(() => { if (onUnreadCountChange) onUnreadCountChange(unreadZapCount); }, [unreadZapCount, onUnreadCountChange]);
  const displayedMessages = useMemo(() => messages.slice(isMobile ? -3 : -5), [messages, isMobile]);

  useEffect(() => {
    if (!isMobile && desktopListRef.current) desktopListRef.current.scrollTop = desktopListRef.current.scrollHeight;
  }, [displayedMessages.length, isMobile]);

  const handleOpen = () => { if (onOpenZap && generalConvId) onOpenZap(generalConvId); };

  const handleSendText = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = inputText.trim();
    if (isSasBlocked || !trimmed || sending || uploadingPhoto) return;
    setSending(true);
    try { setInputText(''); await sendMessage({ content: trimmed }); } finally { setSending(false); }
  };

  const todayKey = getChatLocalDayKey(new Date());
  let prevDayKey = null;

  return (
    <div className="flex flex-col justify-between gap-2.5 w-full h-full text-left select-none">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-cordel-master-dark/20">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {!isMobile && (
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[var(--zap-own-border)] text-white border-2 border-encre-noire flex items-center justify-center text-sm shrink-0 shadow-[1px_1px_0px_0px_var(--encre-noire)]">💬</div>
          )}
          <div className="min-w-0">
            {!isMobile && (
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs uppercase font-black tracking-wider text-encre-noire truncate">{t?.('widgetForum.zapTitle') || 'Le Zap'}</h3>
                {unreadZapCount > 0 && <span className="px-1.5 py-0.5 text-[9px] font-black rounded-full bg-red-600 text-white animate-pulse">{unreadZapCount}</span>}
              </div>
            )}
            <p className="text-[10px] font-bold text-cordel-master-dark/75 truncate">{t?.('widgetForum.zapSubtitle') || "Le tchat de toute l'asso"}</p>
          </div>
        </div>
        <CordelButton type="button" variant="default" onClick={handleOpen} className="text-[10px] px-2.5 py-1 font-bold uppercase tracking-wider shrink-0">
          {t?.('widgetForum.openBtn') || 'Ouvrir →'}
        </CordelButton>
      </div>

      <div
        ref={isMobile ? null : desktopListRef} onClick={handleOpen} role="button" tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleOpen(); } }}
        className={`w-full flex flex-col justify-end gap-2 cursor-pointer rounded-[6px_8px_6px_8px] p-2 bg-cordel-bg-light/60 border border-encre-noire/15 hover:border-encre-noire/35 transition-colors ${isMobile ? '' : 'lg:h-[240px] lg:overflow-y-auto'}`}
      >
        {displayedMessages.length === 0 ? (
          <p className="text-[11px] font-semibold text-cordel-master-dark/70 italic text-center py-6">
            {t?.('widgetForum.liveGeneralEmpty') || 'Aucun message pour le moment. Écrivez le premier mot sur le Zap !'}
          </p>
        ) : (
          displayedMessages.map((msg, idx) => {
            const isMe = Boolean(currentUserId && msg.senderId === currentUserId);
            const shortName = (msg.senderName || t('common.member', 'Membre')).trim().split(/\s+/)[0];
            const ytId = extractFirstYouTubeIdFromText(msg.content);
            const hasUrl = !ytId && /(https?:\/\/[^\s]+)/i.test(msg.content || '');
            const dayKey = getChatLocalDayKey(msg.timestamp);
            const showDaySeparator = Boolean(
              dayKey && (
                (idx === 0 && dayKey !== todayKey) ||
                (idx > 0 && prevDayKey && dayKey !== prevDayKey)
              )
            );
            if (dayKey) prevDayKey = dayKey;
            return (
              <React.Fragment key={msg.id}>
                {showDaySeparator && (
                  <ChatDaySeparator
                    compact
                    label={formatChatDaySeparator(msg.timestamp, activeLocale, t)}
                  />
                )}
                <div className={`flex items-end gap-1.5 w-full ${isMe ? 'justify-end' : 'justify-start'}`}>
                  {!isMe && <XiloAvatar src={msg.senderAvatar} name={msg.senderName || shortName} size={22} />}
                  <div className={`max-w-[85%] px-2.5 py-1.5 border text-[11px] shadow-2xs flex flex-col gap-0.5 ${isMe ? 'bg-[var(--zap-own-bg)] border-[var(--zap-own-border-soft)] rounded-[10px_2px_10px_8px] text-[var(--zap-own-text)]' : 'bg-cordel-bg border-encre-noire/25 rounded-[2px_10px_8px_10px] text-encre-noire'}`}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={`text-[9.5px] font-black ${isMe ? 'text-[var(--zap-own-accent)]' : 'text-cordel-wood'}`}>{shortName}</span>
                      <span className={`text-[8px] font-bold shrink-0 ${isMe ? 'text-[var(--zap-own-muted)]' : 'opacity-60'}`}>{formatChatBubbleTime(msg.timestamp, activeLocale)}</span>
                    </div>
                    {(msg.thumbnailUrl || msg.imageUrl) && <img src={msg.thumbnailUrl || msg.imageUrl} alt={msg.mediaName || t('forum.sharedPhotoAlt', 'Photo')} loading="lazy" className="mt-0.5 max-h-16 w-auto rounded border border-encre-noire/25 object-cover self-start" />}
                    {ytId && <span className={`text-[9.5px] font-extrabold ${isMe ? 'text-[var(--zap-own-accent)]' : 'text-cordel-wood'}`}>🎥 {t('commsUi.youtubeLabel')}</span>}
                    {hasUrl && <span className={`text-[9.5px] font-extrabold ${isMe ? 'text-[var(--zap-own-accent)]' : 'text-cordel-wood'}`}>🔗 {t('common.url', 'Lien')}</span>}
                    {msg.content && <p className="font-semibold leading-snug line-clamp-2 break-words">{msg.content}</p>}
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
      </div>

      {photoError && (
        <div role="alert" onClick={(e) => { e.stopPropagation(); clearPhotoError(); }} title={t('common.close', 'Fermer')} className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-bold rounded-[4px_6px_4px_6px] border border-[var(--color-cordel-rouge)] bg-[var(--color-cordel-rouge)]/10 text-[var(--color-cordel-rouge)] cursor-pointer">⚠️ {photoError}</div>
      )}

      <form onSubmit={handleSendText} onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 pt-1 w-full">
        <input ref={fileInputRef} type="file" accept="image/*,image/heic,image/heif,.heic,.heif" onChange={(e) => { if (!isSasBlocked) handlePhotoChange(e); }} className="hidden" />
        <button type="button" disabled={isSasBlocked || uploadingPhoto || sending || !effectiveGroupId} onClick={() => fileInputRef.current?.click()} title={t?.('widgetForum.sendPhotoTitle') || 'Envoyer une photo sur le Zap'} aria-label={t?.('widgetForum.sendPhotoTitle') || 'Envoyer une photo sur le Zap'} className="w-8 h-8 rounded-[5px_7px_4px_6px] border-2 border-encre-noire bg-cordel-wood text-cordel-bg-light hover:opacity-90 flex items-center justify-center text-xs shadow-[1px_1px_0px_0px_var(--encre-noire)] cursor-pointer shrink-0 disabled:opacity-50">
          {uploadingPhoto ? '⏳' : <CordelPlusIcon size={16} />}
        </button>
        <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)} disabled={isSasBlocked || sending || uploadingPhoto} placeholder={isSasBlocked ? (t?.('onboarding.sasWriteBlocked') || '🔒 Finalisez votre inscription') : (t?.('widgetForum.zapPlaceholder') || 'Écrire sur le Zap...')} className="theme-input text-xs font-semibold py-1.5 px-2.5 flex-1 min-w-0 h-8 bg-cordel-bg-light" />
        <CordelButton type="submit" variant="vert" disabled={isSasBlocked || sending || uploadingPhoto || !inputText.trim()} title={t?.('widgetForum.sendBtnTitle') || 'Envoyer'} className="h-8 px-2.5 text-xs font-black flex items-center justify-center shrink-0">
          {sending ? '⏳' : '➤'}
        </CordelButton>
      </form>
    </div>
  );
}
