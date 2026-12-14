import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { collection, query, where, onSnapshot, addDoc, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import XiloAvatar from './XiloAvatar';
import { useTerminologie } from '../hooks/useTerminologie';
import { useTranslation } from './LanguageContext';
import useConfirm from '../hooks/useConfirm';
import useHardwareBack from '../hooks/useHardwareBack';
import GroupMembersModal from './forum/GroupMembersModal';
import PrivateChatHeader from './forum/PrivateChatHeader';
import PrivateChatModals from './forum/PrivateChatModals';
import PrivateChatComposer from './forum/PrivateChatComposer';
import { useSpeechToText } from '../hooks/useSpeechToText';
import { appendSpokenSegment } from '../utils/speechSilenceWatchdog';
import { isBlockedByOnboardingSas } from '../utils/lot6PoleAccessUtils';
import { useConversationMessages } from '../hooks/useConversationMessages';
import { uploadChatAttachment, formatAttachmentUploadError } from '../utils/attachmentUploadUtils';
import { dispatchInAppAndPushNotification, NOTIFICATION_TYPES } from '../utils/inAppNotificationService';
import MessageReadReceipt from './forum/MessageReadReceipt';
import ChatYouTubePreview from './forum/ChatYouTubePreview';
import { isMessageReadByAll, shouldMarkConversationAsRead, getTimestampMs } from '../utils/readReceiptUtils';
import { isGeneralGroupConversation, resolveZapDisplayName } from '../utils/generalGroupChatUtils';
import { useAgendaToast } from '../hooks/useAgendaToast';
import AgendaToastBanner from './agenda/AgendaToastBanner';

/**
 * Composant PrivateChatView : discussion privée (1-à-1, Groupe ou Le Zap) avec saut direct vers un message recherché.
 */
export default function PrivateChatView({
  user, conversation, recipientId, otherUser, profileData, usersMap = {}, initialText = '',
  onClose, onBack, onMarkAsRead, onAddParticipants, onRemoveParticipant, onRenameGroup, onLeaveGroup,
  isSystemAdmin = false, highlightMessageId = null, highlightMessageDoc = null,
  onClearHighlightMessage = null, onOpenSearch = null
}) {
  const { tRole } = useTerminologie();
  const { t, locale } = useTranslation();
  const bcp47 = locale === 'pt' ? 'pt-BR' : 'fr-FR';
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const conversationId = conversation?.id;
  const groupId = profileData?.groupId || conversation?.groupId || '';
  const isSasBlocked = isBlockedByOnboardingSas(profileData);

  const [inputText, setInputText] = useState(initialText || '');
  const handleAppendVoiceText = useCallback(
    (spokenText) => setInputText((prev) => appendSpokenSegment(prev, spokenText)),
    []
  );
  const voiceDictation = useSpeechToText({
    onTranscript: handleAppendVoiceText,
    resetKey: `${conversationId || ''}:${recipientId || ''}`
  });
  const [sending, setSending] = useState(false);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [editText, setEditText] = useState('');
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [highlightedId, setHighlightedId] = useState(highlightMessageId || null);
  const messagesEndRef = useRef(null);
  const attachmentInputRef = useRef(null);
  const privateChatInputRef = useRef(null);

  useHardwareBack(Boolean(conversationId || recipientId), () => {
    if (onBack) onBack();
    else if (onClose) onClose();
  });

  useEffect(() => {
    const origBody = document.body.style.overflow;
    const origHtml = document.documentElement.style.overflow;
    const origOver = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = origBody;
      document.documentElement.style.overflow = origHtml;
      document.body.style.overscrollBehavior = origOver;
    };
  }, []);

  // Auto-resize dynamique du champ de saisie jusqu'à max-h-32 (128px)
  useEffect(() => {
    const el = privateChatInputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [inputText]);

  // Synchronisation et écoute temps réel du document de conversation pour actualisation immédiate de readStatus
  const [liveConversation, setLiveConversation] = useState(conversation || null);
  useEffect(() => { if (conversation) setLiveConversation(conversation); }, [conversation]);

  useEffect(() => {
    if (!conversationId) return;

    const unsub = onSnapshot(
      doc(db, 'conversations', conversationId),
      (snap) => {
        if (snap.exists()) {
          setLiveConversation((prev) => ({
            ...(prev || {}),
            id: snap.id,
            ...snap.data()
          }));
        }
      },
      (err) => {
        console.warn('PrivateChatView - Écoute temps réel de la conversation non disponible :', err);
      }
    );

    return () => unsub();
  }, [conversationId]);

  const effectiveConversation = liveConversation || conversation;
  const isGeneralGroup = isGeneralGroupConversation(effectiveConversation, groupId);
  const isGroup = effectiveConversation?.type === 'group' || isGeneralGroup;
  const effectiveReadStatus = effectiveConversation?.readStatus || {};
  const effectiveParticipantIds = effectiveConversation?.participantIds || [];

  // 1. Détermination du partenaire direct ou du groupe
  const effectiveOtherUser = useMemo(() => {
    if (isGroup) return null;
    if (otherUser?.id) return otherUser;
    if (recipientId) return usersMap[recipientId] || { id: recipientId };
    if (effectiveParticipantIds.length > 0) {
      const otherId = effectiveParticipantIds.find((id) => id !== user?.uid);
      return usersMap[otherId] || { id: otherId };
    }
    return null;
  }, [isGroup, otherUser, recipientId, usersMap, effectiveParticipantIds, user?.uid]);

  const headerTitle = useMemo(() => {
    if (isGeneralGroup) {
      const zapLabel = `💬 ${t('forum.zapTitle')}`;
      return resolveZapDisplayName(effectiveConversation?.name, zapLabel);
    }
    if (isGroup) {
      return effectiveConversation?.name || t('forumExtra.privateGroupDefault');
    }
    return `${effectiveOtherUser?.prenom || ''} ${effectiveOtherUser?.nom || ''}`.trim() || effectiveOtherUser?.email || t('common.member');
  }, [isGeneralGroup, isGroup, effectiveConversation?.name, effectiveOtherUser, t]);

  // 2. Gestion des messages via le hook useConversationMessages
  const {
    messages: convMessages,
    sendMessage: sendConvMessage,
    toggleReaction: toggleConvReaction,
    deleteMessage: deleteConvMessage,
    editMessage: editConvMessage
  } = useConversationMessages(
    conversationId,
    groupId,
    user,
    profileData,
    effectiveParticipantIds.length > 0 ? effectiveParticipantIds : (conversation?.participantIds || []),
    effectiveConversation
  );

  // Vérification de la propriété du message (support multi-clés : senderId, authorId, userId, auteurId)
  const isMsgAuthor = (msg) => Boolean(
    msg && user?.uid && (
      msg.senderId === user.uid ||
      msg.authorId === user.uid ||
      msg.userId === user.uid ||
      msg.auteurId === user.uid
    )
  );

  // Suppression d'un de ses propres messages
  const handleDeleteMessage = async (msg) => {
    if (isSasBlocked || !isMsgAuthor(msg)) return;
    const ok = await confirm({
      title: t('forumExtra.deleteMessageTitle'),
      message: t('forumExtra.deleteMessagePrompt'),
      confirmText: t('common.delete'),
      cancelText: t('common.cancel'),
      confirmVariant: 'danger'
    });
    if (!ok) return;

    try {
      if (msg.isLegacy || !conversationId) {
        await deleteDoc(doc(db, 'private_messages', msg.id));
      } else {
        await deleteConvMessage(msg.id);
      }
    } catch (err) {
      console.error('PrivateChatView - Erreur lors de la suppression du message :', err);
      showToast(t('forumExtra.errDeleteMessage', { error: err.message || err }), 'error');
    }
  };

  // Début d'édition d'un de ses propres messages
  const handleStartEdit = (msg) => {
    if (!isMsgAuthor(msg)) return;
    setEditingMessage(msg);
    setEditText(msg.content || '');
  };

  // Enregistrement de l'édition
  const handleSaveEdit = async (e) => {
    if (e) e.preventDefault();
    const trimmed = (editText || '').trim();
    if (isSasBlocked || !editingMessage || !trimmed || isSubmittingEdit) return;

    setIsSubmittingEdit(true);
    try {
      const nowIso = new Date().toISOString();
      if (editingMessage.isLegacy || !conversationId) {
        await updateDoc(doc(db, 'private_messages', editingMessage.id), {
          content: trimmed,
          isEdited: true,
          editedAt: nowIso
        });
      } else {
        await editConvMessage(editingMessage.id, trimmed);
      }
      setEditingMessage(null);
      setEditText('');
    } catch (err) {
      console.error('PrivateChatView - Erreur lors de la modification du message :', err);
      showToast(t('forumExtra.errEditMessage', { error: err.message || err }), 'error');
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  // 3. Récupération résiliente des messages privés historiques (1-à-1 legacy)
  const [legacyMessages, setLegacyMessages] = useState([]);
  useEffect(() => {
    if (isGroup || !user?.uid || !effectiveOtherUser?.id) {
      setLegacyMessages([]);
      return;
    }

    const messagesRef = collection(db, 'private_messages');
    let sentList = [];
    let receivedList = [];

    const syncCombinedLegacy = () => {
      const map = new Map();
      sentList.forEach((m) => map.set(m.id, m));
      receivedList.forEach((m) => map.set(m.id, m));
      const list = Array.from(map.values());
      list.sort((a, b) => new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime());
      setLegacyMessages(list);

      list.forEach((msg) => {
        if (msg.recipientId === user.uid && msg.senderId === effectiveOtherUser.id && !msg.read) {
          updateDoc(doc(db, 'private_messages', msg.id), { read: true }).catch(() => {});
        }
      });
    };

    const qSent = query(messagesRef, where('senderId', '==', user.uid), where('recipientId', '==', effectiveOtherUser.id));
    const unsubSent = onSnapshot(qSent, (snap) => {
      sentList = [];
      snap.forEach((d) => sentList.push({ id: d.id, ...d.data() }));
      syncCombinedLegacy();
    }, (error) => console.warn('PrivateChatView - Erreur écoute messages historiques envoyés :', error));

    const qRecv = query(messagesRef, where('recipientId', '==', user.uid), where('senderId', '==', effectiveOtherUser.id));
    const unsubRecv = onSnapshot(qRecv, (snap) => {
      receivedList = [];
      snap.forEach((d) => receivedList.push({ id: d.id, ...d.data() }));
      syncCombinedLegacy();
    }, (error) => console.warn('PrivateChatView - Erreur écoute messages historiques reçus :', error));

    return () => {
      unsubSent();
      unsubRecv();
    };
  }, [isGroup, user?.uid, effectiveOtherUser?.id]);

  // 4. Fusion unifiée des messages modernes, historiques et du message ciblé par la recherche
  const activeMessages = useMemo(() => {
    const combined = [...convMessages];
    const memberFallback = t('common.member');
    if (!isGroup) {
      const modernLegacyIds = new Set(convMessages.map((m) => m.legacyMessageId || m.id).filter(Boolean));
      const modernSignatures = new Set(convMessages.map((m) => `${m.senderId}_${m.timestamp}_${m.content}`));
      legacyMessages.forEach((legacyMsg) => {
        const sig = `${legacyMsg.senderId}_${legacyMsg.timestamp}_${legacyMsg.content}`;
        if (!modernLegacyIds.has(legacyMsg.id) && !modernSignatures.has(sig)) {
          const isSelf = legacyMsg.senderId === user?.uid;
          const fallbackName = isSelf
            ? (profileData?.prenom ? `${profileData.prenom} ${profileData.nom || ''}`.trim() : user.displayName || memberFallback)
            : (effectiveOtherUser?.prenom ? `${effectiveOtherUser.prenom} ${effectiveOtherUser.nom || ''}`.trim() : effectiveOtherUser?.email || memberFallback);
          combined.push({
            ...legacyMsg,
            isLegacy: true,
            senderName: legacyMsg.senderName || fallbackName,
            senderAvatar: legacyMsg.senderAvatar || (isSelf ? (profileData?.photoURL || user?.photoURL || '') : (effectiveOtherUser?.photoURL || ''))
          });
        }
      });
    }
    if (highlightMessageDoc?.id && !combined.some((m) => m.id === highlightMessageDoc.id)) {
      combined.push(highlightMessageDoc);
    }
    combined.sort((a, b) => new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime());
    return combined;
  }, [isGroup, convMessages, legacyMessages, highlightMessageDoc, user, profileData, effectiveOtherUser, t]);

  // Acquittement sécurisé de lecture de la conversation
  const lastMarkedTimestampRef = useRef(0);
  useEffect(() => {
    if (!conversationId || !user?.uid) return;
    if (shouldMarkConversationAsRead({ activeMessages, currentUserId: user.uid, readStatus: effectiveReadStatus })) {
      const lastMsg = activeMessages[activeMessages.length - 1];
      const lastMsgTime = getTimestampMs(lastMsg?.timestamp || lastMsg?.dateCreation || lastMsg?.createdAt);
      if (lastMsgTime > lastMarkedTimestampRef.current) {
        lastMarkedTimestampRef.current = lastMsgTime;
        if (onMarkAsRead) onMarkAsRead(conversationId);
        else updateDoc(doc(db, 'conversations', conversationId), { [`readStatus.${user.uid}`]: new Date().toISOString() }).catch(() => {});
      }
    }
  }, [conversationId, activeMessages, effectiveReadStatus, user?.uid, onMarkAsRead]);

  // Défilement automatique vers le bas (suspendu lors d'un saut de recherche vers un message précis)
  useEffect(() => {
    if (highlightedId || highlightMessageId) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages, highlightedId, highlightMessageId]);

  // Saut direct et halo temporaire (2,5 s) vers le message trouvé par la recherche unifiée
  useEffect(() => {
    if (!highlightMessageId) return undefined;
    setHighlightedId(highlightMessageId);
    const scrollTimer = setTimeout(() => {
      document.getElementById(`chat-msg-${highlightMessageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 160);
    const clearTimer = setTimeout(() => {
      setHighlightedId(null);
      if (onClearHighlightMessage) onClearHighlightMessage();
    }, 2600);
    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(clearTimer);
    };
  }, [highlightMessageId, activeMessages.length, onClearHighlightMessage]);

  // Notification Push et In-App pour les messages legacy 1-à-1
  const notifyLegacyRecipient = async (textSnippet) => {
    if (!effectiveOtherUser?.id) return;
    try {
      const senderFullName = profileData?.prenom
        ? `${profileData.prenom} ${profileData.nom || ''}`.trim()
        : user.displayName || t('common.member');
      const cleanSnippet = (textSnippet || '').length > 80 ? `${textSnippet.slice(0, 80)}...` : (textSnippet || '');
      await dispatchInAppAndPushNotification({
        recipientId: effectiveOtherUser.id,
        groupId: groupId || profileData?.groupId || '',
        type: NOTIFICATION_TYPES.CHAT_DIRECT,
        titre: `✉️ ${senderFullName}`,
        message: `"${cleanSnippet}"`,
        targetUrl: `/app/forum?tab=inbox&chatUserId=${user.uid}`,
        sendPush: true
      });
    } catch (notifErr) {
      console.warn('PrivateChatView - Erreur envoi notification legacy :', notifErr);
    }
  };

  // Gestion de l'envoi d'un message
  const handleSendMessage = async (e) => {
    e.preventDefault();
    voiceDictation.stopListening();
    const trimmed = inputText.trim();
    if (isSasBlocked || !trimmed || sending) return;

    setSending(true);
    try {
      if (conversationId) {
        await sendConvMessage({ content: trimmed, replyTo: replyingTo });
      } else {
        await addDoc(collection(db, 'private_messages'), {
          senderId: user.uid,
          recipientId: effectiveOtherUser.id,
          content: trimmed,
          timestamp: new Date().toISOString(),
          read: false,
          groupId
        });
        await notifyLegacyRecipient(trimmed);
      }
      setInputText('');
      setReplyingTo(null);
    } catch (err) {
      console.error("PrivateChatView - Erreur lors de l'envoi du message :", err);
      showToast(t('forumExtra.errSendMessage', { error: err.message || err }), 'error');
    } finally {
      setSending(false);
    }
  };

  // Envoi d'une photo ou d'un document directement depuis l'appareil de l'utilisateur
  const handleDirectFileUpload = async (e) => {
    if (isSasBlocked) return;
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 30 * 1024 * 1024) {
      showToast(t('forumExtra.errFileTooLarge30Mb'), 'warning');
      return;
    }

    setIsUploadingAttachment(true);
    try {
      const result = await uploadChatAttachment({ file, groupId });
      if (result?.success && result?.url) {
        const mediaFields = result.isImage
          ? { imageUrl: result.url, thumbnailUrl: result.url, mediaName: result.fileName }
          : { content: `📎 ${result.fileName}`, fileUrl: result.url, fileName: result.fileName };
        if (conversationId) {
          await sendConvMessage({ ...mediaFields, replyTo: replyingTo });
        } else {
          const previewText = result.isImage ? '📷 Photo' : `📎 ${result.fileName}`;
          await addDoc(collection(db, 'private_messages'), {
            senderId: user.uid,
            recipientId: effectiveOtherUser.id,
            content: previewText,
            ...mediaFields,
            timestamp: new Date().toISOString(),
            read: false,
            groupId
          });
          await notifyLegacyRecipient(previewText);
        }
        setReplyingTo(null);
      }
    } catch (err) {
      console.error("PrivateChatView - Erreur lors de l'envoi de la pièce jointe :", err);
      showToast(formatAttachmentUploadError(err, t), 'error');
    } finally {
      setIsUploadingAttachment(false);
      if (attachmentInputRef.current) attachmentInputRef.current.value = '';
    }
  };

  const formatMessageTime = (isoString) => {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString(bcp47, { hour: '2-digit', minute: '2-digit' });
  };

  const handleBackClick = () => {
    if (onBack) onBack();
    else if (onClose) onClose();
  };

  return (
    <div className="fixed inset-x-0 bottom-0 og-fixed-below-banners z-[95] flex flex-col overflow-hidden overscroll-contain w-full bg-cordel-bg text-left select-none">
      {/* 1. En-tête de la discussion (shrink-0) */}
      <PrivateChatHeader
        isGroup={isGroup} isGeneralGroup={isGeneralGroup} headerTitle={headerTitle}
        effectiveOtherUser={effectiveOtherUser} effectiveParticipantIds={effectiveParticipantIds}
        totalUsersCount={Object.keys(usersMap).length} tRole={tRole} t={t}
        onBackClick={handleBackClick} onOpenMembersModal={() => setIsMembersModalOpen(true)}
        onOpenSearch={onOpenSearch}
      />

      {/* 2. Zone des messages : unique zone autorisée à défiler verticalement */}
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
            const senderDisplayName = msg.senderName || `${senderProfile.prenom || ''} ${senderProfile.nom || ''}`.trim() || defaultMember;
            const isHighlighted = highlightedId === msg.id;

            return (
              <div
                key={msg.id}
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
                  <div
                    className={`px-3.5 py-2.5 rounded-[8px_12px_10px_9px] border-2 border-encre-noire flex flex-col gap-1 ${
                      isMe
                        ? 'bg-cordel-wood text-cordel-bg-light shadow-[2.5px_2.5px_0px_0px_rgba(24,23,22,0.15)] rounded-tr-none'
                        : 'bg-white text-encre-noire shadow-[2.5px_2.5px_0px_0px_rgba(24,23,22,0.15)] rounded-tl-none'
                    }`}
                  >
                    {msg.replyTo && (
                      <div className={`p-1.5 mb-1 rounded text-[10px] border-l-2 ${
                        isMe
                          ? 'bg-black/20 border-white/80 text-white/90'
                          : 'bg-amber-50 border-cordel-wood text-encre-noire'
                      }`}>
                        <span className="font-bold block text-[9px] opacity-80">{msg.replyTo.senderName} :</span>
                        <p className="truncate italic">{msg.replyTo.content}</p>
                      </div>
                    )}

                    {msg.imageUrl && (
                      <div
                        className="mt-1 mb-1 rounded-[6px_8px_6px_7px] overflow-hidden border-2 border-encre-noire shadow-[2px_2px_0px_0px_#181716] cursor-pointer bg-black/10 group/img relative max-w-[240px] sm:max-w-[300px]"
                        onClick={() => setLightboxUrl(msg.imageUrl)}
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
                          className={`inline-flex items-center gap-2 px-3 py-2 rounded-[6px] border-2 text-xs font-bold transition-all shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none ${
                            isMe
                              ? 'bg-amber-100/25 text-cordel-bg-light border-white/60 hover:bg-amber-100/35'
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

                    {msg.content && msg.content !== '📷 Photo' && (!msg.fileUrl || msg.content !== `📎 ${msg.fileName}`) && (
                      <p className="text-xs font-semibold whitespace-pre-wrap leading-relaxed select-text">
                        {msg.content}
                      </p>
                    )}

                    {msg.content && <ChatYouTubePreview text={msg.content} />}

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <div className="flex items-center gap-1.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => setReplyingTo({
                            id: msg.id,
                            senderName: isMe ? t('common.you') : senderDisplayName,
                            content: msg.content || (msg.imageUrl ? t('forumExtra.photoLabel') : (msg.fileUrl ? `📎 ${msg.fileName || t('common.file')}` : ''))
                          })}
                          className={`text-[9px] font-bold cursor-pointer ${
                            isMe ? 'text-white/80 hover:text-white' : 'text-cordel-master-dark/70 hover:text-encre-noire'
                          }`}
                          title={t('forumExtra.replyTooltip')}
                        >
                          {t('forumExtra.replyBtn')}
                        </button>

                        {isMe && (
                          <>
                            {msg.content && msg.content !== '📷 Photo' && (!msg.fileUrl || msg.content !== `📎 ${msg.fileName}`) && (
                              <button
                                type="button"
                                onClick={() => handleStartEdit(msg)}
                                className="text-[9px] font-bold cursor-pointer text-amber-200 hover:text-white transition-colors"
                                title={t('forumExtra.editTooltip')}
                              >
                                {t('forumExtra.editBtn')}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(msg)}
                              className="text-[9px] font-bold cursor-pointer text-red-200 hover:text-red-100 transition-colors"
                              title={t('forumExtra.deleteTooltip')}
                            >
                              {t('forumExtra.deleteBtn')}
                            </button>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {msg.isEdited && (
                          <span className={`text-[7px] italic font-semibold ${isMe ? 'text-white/70' : 'text-encre-noire/60'}`}>
                            {t('forumExtra.editedTag')}
                          </span>
                        )}
                        <span className={`text-[8px] font-black uppercase text-right opacity-60 ${
                          isMe ? 'text-cordel-bg-light' : 'text-encre-noire'
                        }`}>
                          {formatMessageTime(msg.timestamp)}
                        </span>
                        {isMe && (
                          <MessageReadReceipt
                            status={
                              isMessageReadByAll({
                                message: msg,
                                currentUserId: user?.uid,
                                readStatus: effectiveReadStatus,
                                participantIds: effectiveParticipantIds,
                                isGroup,
                                otherUserId: effectiveOtherUser?.id
                              })
                                ? 'read'
                                : 'sent'
                            }
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                    <div className={`flex flex-wrap gap-1 mt-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                      {Object.entries(msg.reactions).map(([emoji, uids]) => {
                        if (!Array.isArray(uids) || uids.length === 0) return null;
                        const hasReacted = uids.includes(user.uid);
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => toggleConvReaction && toggleConvReaction(msg.id, emoji)}
                            className={`px-1.5 py-0.5 text-[10px] rounded-full border flex items-center gap-1 cursor-pointer transition-all ${
                              hasReacted
                                ? 'bg-amber-200 border-encre-noire font-black shadow-xs scale-105'
                                : 'bg-white/80 border-cordel-master-dark/20 text-encre-noire hover:bg-amber-50'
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
                    {['👍', '❤️', '👏', '😂'].map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => toggleConvReaction && toggleConvReaction(msg.id, emoji)}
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
          })
        )}
        <div ref={messagesEndRef} className="h-8 shrink-0 pb-6 pointer-events-none" aria-hidden="true" />
      </div>

      {/* 3. Zone de saisie et d'envoi dockée en bas d'écran */}
      <PrivateChatComposer
        replyingTo={replyingTo}
        onCancelReply={() => setReplyingTo(null)}
        isEmojiPickerOpen={isEmojiPickerOpen}
        setIsEmojiPickerOpen={setIsEmojiPickerOpen}
        attachmentInputRef={attachmentInputRef}
        privateChatInputRef={privateChatInputRef}
        inputText={inputText}
        setInputText={setInputText}
        sending={sending}
        isUploadingAttachment={isUploadingAttachment}
        isSasBlocked={isSasBlocked}
        groupId={groupId}
        isGeneralGroup={isGeneralGroup}
        isGroup={isGroup}
        conversationName={conversation?.name || ''}
        voiceDictation={voiceDictation}
        onSendMessage={handleSendMessage}
        onDirectFileUpload={handleDirectFileUpload}
        t={t}
      />

      {isGroup && (
        <GroupMembersModal
          isOpen={isMembersModalOpen}
          onClose={() => setIsMembersModalOpen(false)}
          conversation={conversation}
          currentUserId={user?.uid}
          isSystemAdmin={isSystemAdmin}
          allMembers={Object.values(usersMap)}
          onAddParticipants={onAddParticipants}
          onRemoveParticipant={onRemoveParticipant}
          onRenameGroup={onRenameGroup}
          onLeaveGroup={onLeaveGroup}
          onNotify={showToast}
        />
      )}

      <PrivateChatModals
        lightboxUrl={lightboxUrl}
        onCloseLightbox={() => setLightboxUrl(null)}
        editingMessage={editingMessage}
        editText={editText}
        setEditText={setEditText}
        isSubmittingEdit={isSubmittingEdit}
        onSaveEdit={handleSaveEdit}
        onCancelEdit={() => {
          setEditingMessage(null);
          setEditText('');
        }}
        t={t}
      />

      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
