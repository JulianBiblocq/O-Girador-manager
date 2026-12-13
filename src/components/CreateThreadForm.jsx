import React, { useState, useEffect } from 'react';
import { collection, addDoc, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { XiloMegaphone } from './XiloIcons';
import { useTranslation } from './LanguageContext';
import RichTextEditor from './RichTextEditor';
import { canUserReadForumChannel } from '../utils/permissionUtils';
import {
  dispatchBulkInAppAndPushNotification,
  getActiveGroupMembers,
  NOTIFICATION_TYPES
} from '../utils/inAppNotificationService';
import { getEffectiveMemberTags } from '../utils/memberUtils';
import CreateThreadPollSection from './forum/CreateThreadPollSection';
import EcoVideoCaptureModal from './forum/video/EcoVideoCaptureModal';
import PendingVideoAttachmentBar from './forum/video/PendingVideoAttachmentBar';
import { sanitizeFirestoreObject } from '../utils/forumThreadSyncUtils';
import { getTagId } from '../utils/tagUtils';
import { stripForbiddenMegaphones } from '../utils/sanitizeIcons';
import { useAgendaToast } from '../hooks/useAgendaToast';
import AgendaToastBanner from './agenda/AgendaToastBanner';

export default function CreateThreadForm({ groupId, channelId, channels = [], user, profileData, allUsers = [], onClose, inModal = false }) {
  const { t } = useTranslation();
  const { toast, showToast, clearToast } = useAgendaToast();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [videoAttachment, setVideoAttachment] = useState(null);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [availableTargets, setAvailableTargets] = useState([]);
  const [tagsDisponibles, setTagsDisponibles] = useState([]);
  const [selectedTarget, setSelectedTarget] = useState('');
  const [saving, setSaving] = useState(false);

  // Résolution du salon actif de destination et de l'association
  const baseGroupId = groupId || profileData?.groupId || user?.groupId || '';
  const targetChannelId = channelId || `${baseGroupId}_general`;
  const currentChannel = (channels || []).find((c) => c.id === targetChannelId);
  const effectiveGroupId = groupId || currentChannel?.groupId || profileData?.groupId || user?.groupId || '';
  const currentChannelName = stripForbiddenMegaphones(currentChannel?.name || 'Général').trim() || 'Général';
  const [sendPushNotification, setSendPushNotification] = useState(true);

  // État du sondage
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollAllowMultiple, setPollAllowMultiple] = useState(false);
  
  // État de ciblage (dépliable pour gain de place)
  const [isTargetingExpanded, setIsTargetingExpanded] = useState(false);

  const handleAddPollOption = () => {
    if (pollOptions.length < 10) {
      setPollOptions(prev => [...prev, '']);
    }
  };

  const handleRemovePollOption = (idx) => {
    if (pollOptions.length > 2) {
      setPollOptions(prev => prev.filter((_, i) => i !== idx));
    }
  };

  const handlePollOptionChange = (idx, val) => {
    setPollOptions(prev => {
      const next = [...prev];
      next[idx] = val;
      return next;
    });
  };

  const [lienDepotForum, setLienDepotForum] = useState('');
  const [consignesDepotForum, setConsignesDepotForum] = useState('');

  // Chargement en temps réel des étiquettes, instruments et lienDepotForum de l'association
  useEffect(() => {
    if (!groupId) return;
    const assocRef = doc(db, 'associations', groupId);
    const unsubscribe = onSnapshot(assocRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const tags = data.tagsDisponibles || [];
        setTagsDisponibles(tags);
        const tagLabels = tags.map(t => getTagId(t)).filter(Boolean);
        const instruments = data.instrumentsDisponibles || [];
        const combined = [...new Set([...tagLabels, ...instruments])].filter(Boolean).sort();
        setAvailableTargets(combined);
        setLienDepotForum(data.lienDepotForum || '');
        setConsignesDepotForum(data.consignesDepotForum || '');
      }
    }, (error) => {
      console.error("CreateThreadForm - Erreur chargement cibles association :", error);
    });
    return () => unsubscribe();
  }, [groupId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanTitle = stripForbiddenMegaphones(title).trim();
    const cleanMessage = stripForbiddenMegaphones(message).trim();
    const hasVideo = Boolean(videoAttachment?.url);
    if (!effectiveGroupId || !cleanTitle || (!cleanMessage && !hasVideo)) return;

    setSaving(true);
    const nowIso = new Date().toISOString();
    const targetChannelId = channelId || `${effectiveGroupId}_general`;
    
    try {
      const authorName = `${profileData.prenom} ${profileData.nom}`;

      let pollPayload = null;
      if (showPollForm && pollQuestion.trim()) {
        const validOpts = pollOptions.filter(o => o.trim() !== '');
        if (validOpts.length >= 2) {
          pollPayload = {
            question: pollQuestion.trim(),
            allowMultiple: pollAllowMultiple,
            isClosed: false,
            options: validOpts.map((label, idx) => ({
              id: `opt_${Date.now()}_${idx}`,
              label: label.trim(),
              votes: []
            }))
          };
        }
      }

      const docRef = await addDoc(collection(db, 'forum'), {
        titre: cleanTitle,
        categorie: currentChannelName,
        channelName: currentChannelName,
        groupId: effectiveGroupId,
        channelId: targetChannelId,
        auteurId: user.uid,
        authorId: user.uid,
        auteurNom: authorName,
        authorName: authorName,
        dateCreation: nowIso,
        derniereModification: nowIso,
        targetTag: selectedTarget || null,
        isPinned: false,
        sendPushNotification: Boolean(sendPushNotification),
        lastPushSentAt: sendPushNotification ? nowIso : null,
        lectures: {
          [user.uid]: { luLe: nowIso, nom: authorName }
        },
        ...(pollPayload ? { poll: pollPayload } : {}),
        reponses: [
          {
            auteurId: user.uid,
            authorId: user.uid,
            auteurNom: authorName,
            authorName: authorName,
            message: cleanMessage,
            dateCreation: nowIso,
            targetTag: selectedTarget || null,
            lectures: { [user.uid]: { luLe: nowIso, nom: authorName } },
            ...(hasVideo ? { videoAttachment: sanitizeFirestoreObject(videoAttachment) } : {})
          }
        ]
      });

      // Notifications automatiques pour 100 % des membres actifs ayant accès au salon de discussion
      try {
        const notifRecipientIds = new Set();
        const targetChannel = (channels || []).find((c) => c.id === targetChannelId);
        const fetchedMembers = await getActiveGroupMembers(effectiveGroupId, user.uid);
        const membersMap = new Map();
        (allUsers || []).forEach((u) => {
          if (u?.id && u.id !== user.uid && u.statut !== 'archive') membersMap.set(u.id, u);
        });
        fetchedMembers.forEach((u) => {
          if (u?.id && u.id !== user.uid) membersMap.set(u.id, u);
        });

        Array.from(membersMap.values()).forEach((u) => {
          if (!u.id || u.id === user.uid || u.statut === 'archive') return;
          if (targetChannel && !canUserReadForumChannel(targetChannel, u, tagsDisponibles, getEffectiveMemberTags(u))) {
            return;
          }
          notifRecipientIds.add(u.id);
        });

        const rawPlain = cleanMessage.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const plainText = rawPlain || (hasVideo ? `🎬 ${videoAttachment.title || cleanTitle}` : '');
        const snippet = plainText.length > 80 ? `${plainText.slice(0, 80)}...` : plainText;
        const channelLabel = currentChannelName || t('menu.forum');

        await dispatchBulkInAppAndPushNotification({
          recipientIds: Array.from(notifRecipientIds),
          groupId: effectiveGroupId,
          type: NOTIFICATION_TYPES.FORUM_NEW_THREAD,
          titre: t('commsUi.newThreadNotifTitle', { author: authorName, channel: channelLabel, title: cleanTitle }),
          message: `"${snippet}"`,
          targetUrl: `/app/forum?threadId=${docRef.id}`,
          sendPush: Boolean(sendPushNotification)
        });
      } catch (notifErr) {
        console.warn("CreateThreadForm - Erreur envoi notifications nouveau sujet :", notifErr);
      }

      if (onClose) onClose();
    } catch (error) {
      console.error("CreateThreadForm - Erreur addDoc :", error);
      showToast(t('common.saveError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const formContent = (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
      {/* 2. Body (Défilable) */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-left">
        <AgendaToastBanner toast={toast} onClose={clearToast} />
        {/* Title */}
        <div className="flex flex-col gap-1">
          <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {t('forum.subjectLabel')}
          </label>
          <input
            type="text" value={title}
            onChange={(e) => setTitle(stripForbiddenMegaphones(e.target.value))}
            required disabled={saving}
            placeholder={t('forum.subjectPlaceholder')}
            className="theme-input w-full disabled:opacity-50"
          />
        </div>

        {/* Salon de destination */}
        <div className="flex items-center justify-between px-3 py-2 bg-cordel-bg-light/60 border border-dashed border-encre-noire/20 rounded-[4px] select-none">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cordel-wood">
            {t('commsUi.publishChannelLabel')}
          </span>
          <span className="text-xs font-black text-encre-noire flex items-center gap-1.5">
            📁 {currentChannelName}
          </span>
        </div>

        {/* Targeting & Mentions (Collapsible) */}
        <div className="flex flex-col gap-2 pt-1 border-t border-dashed border-cordel-master-dark/15 select-none">
          <button
            type="button"
            onClick={() => setIsTargetingExpanded(!isTargetingExpanded)}
            className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark hover:text-cordel-wood flex items-center gap-1.5 w-fit cursor-pointer transition-colors"
          >
            {isTargetingExpanded ? t('commsUi.hideTargetingOptions') : t('commsUi.showTargetingOptions')}
          </button>
          
          {isTargetingExpanded && (
            <div className="flex flex-col gap-3 p-3 bg-cordel-master-light/5 border border-cordel-master-dark/20 rounded">
              {/* Target Group Selector */}
              <div className="flex flex-col gap-1">
                <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
                  🗣️ {t('forum.targetGroup')}
                </label>
                <select
                  value={selectedTarget}
                  onChange={(e) => setSelectedTarget(e.target.value)}
                  disabled={saving}
                  className="theme-input w-full disabled:opacity-50 text-xs py-1.5 font-bold"
                >
                  <option value="">{t('forum.targetAll')}</option>
                  {availableTargets.map((target) => (
                    <option key={target} value={target}>
                      {target}
                    </option>
                  ))}
                </select>
              </div>

              {/* Mentions */}
              <div className="flex flex-col gap-1">
                <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
                  {t('forum.firstMessageLabel')} {t('commsUi.mentionsSuffix')}
                </label>
                {availableTargets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1 select-none">
                    <span className="text-[9px] font-black uppercase text-cordel-master-dark opacity-60">{t('commsUi.mentionPrefix')}</span>
                    {availableTargets.map(tag => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setMessage(prev => prev + `@${tag} `)}
                        className="px-2 py-0.5 text-[9px] font-bold bg-cordel-bg border border-cordel-master-dark/20 rounded hover:border-encre-noire transition-all cursor-pointer shadow-[1px_1px_0px_0px_rgba(24,23,22,0.15)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none"
                      >
                        @{tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* First Message Editor & Capture Vidéo */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {t('forum.firstMessageLabel')}
            </label>
            <button
              type="button" onClick={() => setIsVideoModalOpen(true)} disabled={saving}
              title={t('ecoVideo.filmBtnTooltip')}
              className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded border border-encre-noire bg-cordel-bg hover:bg-cordel-hover text-cordel-wood cursor-pointer shadow-[1px_1px_0px_0px_var(--encre-noire)] disabled:opacity-50"
            >
              {t('ecoVideo.filmBtn')}
            </button>
          </div>

          <PendingVideoAttachmentBar videoAttachment={videoAttachment} onClear={() => setVideoAttachment(null)} disabled={saving} />

          <RichTextEditor
            value={message} onChange={setMessage} disabled={saving} placeholder={t('forum.messagePlaceholder')}
            groupId={effectiveGroupId} lienDepotForum={lienDepotForum} consignesDepotForum={consignesDepotForum}
            allUsers={allUsers} minHeight="140px" onAddPoll={() => setShowPollForm(!showPollForm)}
          />
        </div>

        <CreateThreadPollSection
          showPollForm={showPollForm} pollQuestion={pollQuestion} setPollQuestion={setPollQuestion}
          pollOptions={pollOptions} onAddOption={handleAddPollOption} onRemoveOption={handleRemovePollOption}
          onOptionChange={handlePollOptionChange} pollAllowMultiple={pollAllowMultiple}
          setPollAllowMultiple={setPollAllowMultiple} saving={saving}
        />

        {/* Basculer Notification Push FCM */}
        <div className="flex items-center gap-2 pt-2 border-t border-dashed border-cordel-master-dark/15 text-left select-none">
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer text-cordel-wood">
            <input
              type="checkbox" checked={sendPushNotification} onChange={(e) => setSendPushNotification(e.target.checked)}
              disabled={saving} className="w-4 h-4 border border-encre-noire rounded accent-cordel-wood cursor-pointer"
            />
            <span className="flex items-center gap-1.5">
              <XiloMegaphone size={14} className="text-cordel-wood" />
              {t('commsUi.notifyPushMembers')}
            </span>
          </label>
        </div>

        <EcoVideoCaptureModal
          isOpen={isVideoModalOpen} onClose={() => setIsVideoModalOpen(false)} groupId={effectiveGroupId}
          defaultTitle={title} defaultPupitreId={selectedTarget || null} onVideoReady={setVideoAttachment}
        />
      </div>

      {/* 3. Footer (Fixe en bas) */}
      <div className="flex-shrink-0 p-4 border-t-2 border-dashed border-cordel-master-dark/20 flex gap-3 justify-end bg-cordel-bg">
        {onClose && (
          <CordelButton type="button" variant="default" onClick={onClose} disabled={saving} className="text-xs px-4 py-2">
            {t('common.cancel')}
          </CordelButton>
        )}
        <CordelButton type="submit" variant="ocre" useExtremeBorder={true} disabled={saving} className="text-xs px-4 py-2">
          {saving ? t('forum.creatingMsg') : t('common.confirm')}
        </CordelButton>
      </div>
    </form>
  );

  if (inModal) {
    return formContent;
  }

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="text-left py-6">
      <h4 className="panel-title text-base font-bold mb-4 text-cordel-wood">
        {t('forum.newThreadTitle')}
      </h4>
      {formContent}
    </CordelCard>
  );
}
