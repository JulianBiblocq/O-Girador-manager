import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { XiloClose } from './XiloIcons';
import { useTranslation } from './LanguageContext';
import useConfirm from '../hooks/useConfirm';
import { notifyMembersByTag } from '../utils/inAppNotificationService';
import { getEffectiveMemberTags, isMemberCaOrBureau } from '../utils/memberUtils';
import { canManageReunions } from '../utils/permissionUtils';
import { canUserSeeReunionReportAndAgenda } from '../utils/reunionPrivacyUtils';

/**
 * Ajoute un point à pointsOrdreDuJour s'il n'y figure pas déjà (insensible à la casse).
 */
function appendAgendaPointIfMissing(event, pointId, titre, notesCR = '') {
  const currentPoints = Array.isArray(event.pointsOrdreDuJour) ? event.pointsOrdreDuJour : [];
  const normalized = (titre || '').trim().toLowerCase();
  if (!normalized || currentPoints.some((p) => (p.titre || '').trim().toLowerCase() === normalized)) {
    return {};
  }
  const extra = {
    pointsOrdreDuJour: [...currentPoints, { id: pointId || Date.now().toString(), titre: titre.trim(), notesCR }]
  };
  if (!event.compteRenduStatus) extra.compteRenduStatus = 'brouillon';
  return extra;
}

export default function ReunionAgendaManager({ event, user, profileData }) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const [newTopic, setNewTopic] = useState('');
  const [submittingTopic, setSubmittingTopic] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [statusNotice, setStatusNotice] = useState(null);

  const isAdmin =
    profileData?.role === 'mestre' ||
    profileData?.role === 'super-admin' ||
    profileData?.isSystemAdmin === true ||
    isMemberCaOrBureau(profileData) ||
    canManageReunions(profileData, null, getEffectiveMemberTags(profileData));

  const handleAddTopic = async (e) => {
    e.preventDefault();
    if (!newTopic.trim()) return;
    setStatusNotice(null);
    setSubmittingTopic(true);
    try {
      const currentSujets = event.sujetsProposes || [];
      const authorName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || user?.displayName || t('lot2.reportVote.memberFallback');
      const topicTitle = newTopic.trim();
      const newSujetObj = {
        id: Date.now().toString(),
        titre: topicTitle,
        auteurId: user?.uid || '',
        auteurNom: authorName,
        status: isAdmin ? 'valide' : 'attente'
      };
      const updatePayload = {
        sujetsProposes: [...currentSujets, newSujetObj],
        ...(isAdmin ? appendAgendaPointIfMissing(event, newSujetObj.id, topicTitle) : {})
      };
      await updateDoc(doc(db, 'events', event.id), updatePayload);
      setNewTopic('');
      setStatusNotice({ type: 'success', text: t('lot2.reunionAgenda.okTopicAdded') });

      try {
        notifyMembersByTag({
          groupId: event.groupId || profileData?.groupId,
          tags: ['Secrétaire', 'secretaire', 'Bureau', 'bureau'],
          title: `💡 ${t('lot2.reunionAgenda.agendaBoxTitle')}`,
          message: `${authorName} — ${topicTitle}`,
          targetUrl: `/app/events/${event.id}`,
          icon: '💡'
        }).catch((err) => console.warn('ReunionAgendaManager - Notification ODJ ignorée :', err));
      } catch (notifErr) {
        console.warn('ReunionAgendaManager - Erreur notification ODJ :', notifErr);
      }
    } catch (err) {
      console.error('ReunionAgendaManager - Erreur add topic :', err);
      setStatusNotice({ type: 'error', text: t('lot2.reunionAgenda.errAddTopic') });
    } finally {
      setSubmittingTopic(false);
    }
  };

  const handleSetTopicStatus = async (topicId, newStatus) => {
    setStatusNotice(null);
    try {
      const currentSujets = event.sujetsProposes || [];
      const updated = currentSujets.map((s) => (s.id === topicId ? { ...s, status: newStatus } : s));
      const targetTopic = newStatus === 'valide' ? currentSujets.find((s) => s.id === topicId) : null;
      const updatePayload = {
        sujetsProposes: updated,
        ...(targetTopic?.titre ? appendAgendaPointIfMissing(event, targetTopic.id, targetTopic.titre, targetTopic.description || '') : {})
      };
      await updateDoc(doc(db, 'events', event.id), updatePayload);
    } catch (err) {
      console.error('ReunionAgendaManager - Erreur status topic :', err);
      setStatusNotice({ type: 'error', text: t('lot2.reunionAgenda.errModerateTopic') });
    }
  };

  const handleDeleteTopic = async (topicId) => {
    const confirmDelete = await confirm({
      title: t('lot2.reunionAgenda.confirmRemoveTitle'),
      message: t('lot2.reunionAgenda.confirmRemoveMsg'),
      confirmText: t('lot2.reunionAgenda.confirmRemoveBtn'),
      cancelText: t('lot2.reunionAgenda.cancel'),
      variant: 'danger'
    });
    if (!confirmDelete) return;
    try {
      const updated = (event.sujetsProposes || []).filter((s) => s.id !== topicId);
      await updateDoc(doc(db, 'events', event.id), { sujetsProposes: updated });
    } catch (err) {
      console.error('ReunionAgendaManager - Erreur delete topic :', err);
    }
  };

  const handlePdfUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setStatusNotice(null);

    if (file.type !== 'application/pdf') {
      setStatusNotice({ type: 'error', text: t('lot2.reunionAgenda.errPdfOnly') });
      return;
    }

    const resolvedGroupId = String(event?.groupId || profileData?.groupId || '').trim();
    if (!resolvedGroupId) {
      setStatusNotice({ type: 'error', text: t('lot2.reunionAgenda.errMissingGroup') });
      return;
    }

    setUploadingPdf(true);
    try {
      const safeFileName = (file.name || 'compte_rendu.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `documents/${resolvedGroupId}/reunions/${event.id}/${Date.now()}_${safeFileName}`;
      const snapshot = await uploadBytes(ref(storage, storagePath), file);
      const downloadUrl = await getDownloadURL(snapshot.ref);
      await updateDoc(doc(db, 'events', event.id), { compteRenduUrl: downloadUrl });
      setStatusNotice({ type: 'success', text: t('lot2.reunionAgenda.okPdfUploaded') });
    } catch (err) {
      console.error('ReunionAgendaManager - Erreur upload PDF :', err);
      setStatusNotice({ type: 'error', text: t('lot2.reunionAgenda.errUploadPdf') });
    } finally {
      setUploadingPdf(false);
    }
  };

  const handlePdfDelete = async () => {
    const confirmDelete = await confirm({
      title: t('lot2.reunionAgenda.confirmDetachTitle'),
      message: t('lot2.reunionAgenda.confirmDetachMsg'),
      confirmText: t('lot2.reunionAgenda.confirmDetachBtn'),
      cancelText: t('lot2.reunionAgenda.cancel'),
      variant: 'danger'
    });
    if (!confirmDelete) return;
    try {
      await updateDoc(doc(db, 'events', event.id), { compteRenduUrl: '' });
    } catch (err) {
      console.error('ReunionAgendaManager - Erreur delete PDF :', err);
    }
  };

  const currentUid = user?.uid || null;
  const allSujets = event.sujetsProposes || [];
  const validatedTopics = allSujets.filter((s) => s.status === 'valide');
  const pendingTopics = allSujets.filter((s) => (isAdmin ? s.status === 'attente' : (s.status === 'attente' && Boolean(currentUid) && s.auteurId === currentUid)));
  const rejectedTopics = allSujets.filter((s) => (isAdmin ? s.status === 'refuse' : (s.status === 'refuse' && Boolean(currentUid) && s.auteurId === currentUid)));

  if (!canUserSeeReunionReportAndAgenda(event, profileData, getEffectiveMemberTags(profileData))) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4 text-left select-none">
      {statusNotice?.text && (
        <div
          className={`p-2 rounded border text-xs font-bold flex items-center justify-between gap-2 ${
            statusNotice.type === 'error'
              ? 'border-[var(--color-cordel-rouge)] bg-red-50 text-[var(--color-cordel-rouge)]'
              : 'border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)]'
          }`}
        >
          <span>{statusNotice.type === 'error' ? '⚠️' : '✅'} {statusNotice.text}</span>
          <button type="button" onClick={() => setStatusNotice(null)} className="text-xs font-black px-1 cursor-pointer">✕</button>
        </div>
      )}

      {/* Section Compte-Rendu PDF */}
      <div className="border-b border-dashed border-cordel-master-dark/15 pb-4">
        <h4 className="font-bold text-xs uppercase tracking-wider text-cordel-wood mb-2.5">
          📄 {t('lot2.reunionAgenda.officialReportTitle')}
        </h4>
        {event.compteRenduUrl ? (
          <div className="flex items-center gap-2">
            <CordelButton
              variant="ocre"
              useExtremeBorder={true}
              onClick={() => window.open(event.compteRenduUrl, '_blank')}
              className="py-2.5 flex-1 text-xs font-extrabold flex items-center justify-center gap-2"
            >
              📄 {t('lot2.reunionAgenda.readPdf')}
            </CordelButton>
            {isAdmin && (
              <button
                type="button"
                onClick={handlePdfDelete}
                className="w-10 h-10 border-2 border-encre-noire bg-cordel-wood text-cordel-bg-light rounded-[6px_8px_5px_7px] shadow-[2px_2px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-110 flex items-center justify-center cursor-pointer"
                title={t('lot2.reunionAgenda.deletePdfTitle')}
              >
                <XiloClose size={12} />
              </button>
            )}
          </div>
        ) : (
          <div>
            {isAdmin ? (
              <div className="flex flex-col gap-1.5">
                <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
                  {t('lot2.reunionAgenda.uploadPdfLabel')}
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handlePdfUpload}
                  disabled={uploadingPdf}
                  className="theme-input text-xs w-full py-1 cursor-pointer bg-cordel-bg-light disabled:opacity-50"
                />
                {uploadingPdf && (
                  <span className="text-[9px] uppercase tracking-widest font-black animate-pulse opacity-60">⏳ {t('lot2.reunionAgenda.uploading')}</span>
                )}
              </div>
            ) : (
              <p className="text-[10px] italic opacity-60">{t('lot2.reunionAgenda.noReportYet')}</p>
            )}
          </div>
        )}
      </div>

      {/* Section Ordre du jour & Boîte à idées */}
      <div className="flex flex-col gap-3">
        <h4 className="font-bold text-xs uppercase tracking-wider text-cordel-wood">
          💡 {t('lot2.reunionAgenda.agendaBoxTitle')}
        </h4>

        <div className="flex flex-col gap-1.5">
          <span className="text-[8px] uppercase font-extrabold tracking-wider text-cordel-master-dark opacity-65">
            {t('lot2.reunionAgenda.validatedTopics', { count: validatedTopics.length })}
          </span>
          {validatedTopics.length === 0 ? (
            <p className="text-[10px] italic opacity-50 pl-1">{t('lot2.reunionAgenda.noValidatedTopics')}</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {validatedTopics.map((s) => (
                <CordelCard key={s.id} variant="default" useExtremeBorder={false} className="p-2.5 bg-cordel-bg flex items-center justify-between gap-3 text-left">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-encre-noire leading-snug break-words">{s.titre}</p>
                    <span className="text-[8px] opacity-65 font-semibold">{t('lot2.reunionAgenda.proposedBy', { name: s.auteurNom })}</span>
                  </div>
                  {(isAdmin || (Boolean(currentUid) && s.auteurId === currentUid)) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTopic(s.id)}
                      className="p-1 border border-encre-noire bg-cordel-bg hover:bg-neutral-200 text-encre-noire rounded shadow-[1px_1px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))] cursor-pointer flex items-center justify-center shrink-0"
                      title={t('lot2.reunionAgenda.deleteTopicTitle')}
                    >
                      <XiloClose size={8} />
                    </button>
                  )}
                </CordelCard>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-1.5 border-t border-dashed border-cordel-master-dark/10 pt-2">
          <span className="text-[8px] uppercase font-extrabold tracking-wider text-cordel-master-dark opacity-65">
            {isAdmin
              ? t('lot2.reunionAgenda.moderationTitle', { count: pendingTopics.length })
              : t('lot2.reunionAgenda.myPendingTitle', { count: pendingTopics.length })}
          </span>
          {pendingTopics.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {pendingTopics.map((s) => (
                <CordelCard key={s.id} variant="default" useExtremeBorder={false} className="p-2.5 bg-cordel-bg-light/40 flex flex-col gap-2 text-left">
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-encre-noire leading-snug break-words">{s.titre}</p>
                      <span className="text-[8px] opacity-65">{t('lot2.reunionAgenda.fromAuthor', { name: s.auteurNom })}</span>
                    </div>
                    <span className="theme-stamp-badge theme-stamp-badge-wood text-[6px] rotate-1 px-1.5 py-0 shrink-0">
                      {t('lot2.reunionAgenda.statusPending')}
                    </span>
                  </div>
                  <div className="flex justify-end gap-1.5 border-t border-dashed border-cordel-master-dark/10 pt-1.5">
                    {isAdmin ? (
                      <>
                        <button type="button" onClick={() => handleSetTopicStatus(s.id, 'refuse')} className="text-[8px] px-2 py-0.5 border border-red-600 text-red-600 bg-transparent rounded font-bold hover:bg-red-50 cursor-pointer">
                          {t('lot2.reunionAgenda.refuse')}
                        </button>
                        <button type="button" onClick={() => handleSetTopicStatus(s.id, 'valide')} className="text-[8px] px-2 py-0.5 border border-green-600 text-green-600 bg-transparent rounded font-bold hover:bg-green-50 cursor-pointer">
                          {t('lot2.reunionAgenda.validate')}
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={() => handleDeleteTopic(s.id)} className="text-[8px] px-2 py-0.5 border border-encre-noire bg-transparent text-encre-noire rounded font-bold hover:bg-neutral-100 cursor-pointer flex items-center gap-1">
                        {t('lot2.reunionAgenda.withdraw')}
                      </button>
                    )}
                  </div>
                </CordelCard>
              ))}
            </div>
          )}
        </div>

        {rejectedTopics.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-dashed border-cordel-master-dark/10 pt-2">
            <span className="text-[8px] uppercase font-extrabold tracking-wider text-red-600 opacity-75">
              {isAdmin ? t('lot2.reunionAgenda.rejectedAdminTitle') : t('lot2.reunionAgenda.rejectedMemberTitle')}
            </span>
            <div className="flex flex-col gap-1.5">
              {rejectedTopics.map((s) => (
                <CordelCard key={s.id} variant="default" useExtremeBorder={false} className="p-2.5 bg-transparent border-red-300 flex items-center justify-between gap-3 text-left">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-neutral-500 leading-snug line-through break-words">{s.titre}</p>
                    <span className="text-[8px] opacity-60">{t('lot2.reunionAgenda.byAuthor', { name: s.auteurNom })}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isAdmin && (
                      <button type="button" onClick={() => handleSetTopicStatus(s.id, 'valide')} className="text-[8px] px-1.5 py-0.5 border border-green-600 text-green-600 rounded font-bold hover:bg-green-50 cursor-pointer">
                        {t('lot2.reunionAgenda.reactivate')}
                      </button>
                    )}
                    <button type="button" onClick={() => handleDeleteTopic(s.id)} className="p-1 border border-red-600 bg-transparent text-red-600 rounded cursor-pointer flex items-center justify-center" title={t('lot2.reunionAgenda.deleteForeverTitle')}>
                      <XiloClose size={8} />
                    </button>
                  </div>
                </CordelCard>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleAddTopic} className="flex flex-col gap-1 border-t border-dashed border-cordel-master-dark/15 pt-3">
          <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {t('lot2.reunionAgenda.suggestLabel')}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              disabled={submittingTopic}
              required
              maxLength={120}
              placeholder={t('lot2.reunionAgenda.suggestPlaceholder')}
              className="theme-input text-xs flex-1 py-1.5 disabled:opacity-50"
            />
            <CordelButton
              type="submit"
              variant="default"
              disabled={submittingTopic || !newTopic.trim()}
              className="text-[10px] px-3 py-1.5 font-bold uppercase shrink-0"
            >
              {submittingTopic ? '...' : t('lot2.reunionAgenda.suggestBtn')}
            </CordelButton>
          </div>
        </form>
      </div>
    </div>
  );
}
