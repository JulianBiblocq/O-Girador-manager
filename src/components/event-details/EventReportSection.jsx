import React, { useState, useEffect, useRef, useMemo } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { updateAgendaEvent } from '../../services/agendaEventService';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import useConfirm from '../../hooks/useConfirm';
import ImportAgendaModal from '../agenda/ImportAgendaModal';
import { notifyMembersByTag } from '../../utils/inAppNotificationService';
import { publishReportDefinitive } from '../../utils/reportPublicationUtils';
import EventEmargementSection from './EventEmargementSection';
import ReportValidatorsSelector from './ReportValidatorsSelector';
import EventReportVoteSection from './EventReportVoteSection';
import { getEffectiveMemberTags, getCanonicalTagKey, isMemberCaOrBureau } from '../../utils/memberUtils';
import { canManageReunions } from '../../utils/permissionUtils';
import {
  resolveReunionPrivacyConfig,
  canUserSeeReunionReportAndAgenda,
  getTargetGroupDisplayName,
  getDefaultPrivacyForTargetGroup
} from '../../utils/reunionPrivacyUtils';
import ReunionPrivacyBadge from '../agenda/ReunionPrivacyBadge';
import { useEventReportDraft } from '../../hooks/useEventReportDraft';
import { useReportMembersAndTags } from '../../hooks/useReportMembersAndTags';
import {
  resolveReportValidators,
  resolveEffectiveReportValidators,
  startSpeechRecognitionSession,
  formatReportDate
} from '../../utils/eventReportSpeechHelper';
import {
  propagateReunionPollUpdates,
  submitReportForReviewDoc,
  revertReportToDraftDoc,
  persistImportedAgendaTemplate,
  downloadOfficialReportPdf
} from '../../services/eventReportActionsService';

export default function EventReportSection({ event, user, profileData, associationSettings }) {
  const { t, locale } = useTranslation();
  const { confirm } = useConfirm();
  const {
    localPoints, latestPointsRef, isDirty, isDraftRestored, draftContainerRef,
    handleNotesChange, appendSpeechToPoint, mutateLocalPoints,
    markSavedIfCurrent, getCurrentEditVersion, discardRestoredDraft
  } = useEventReportDraft(event);

  const [newPointTitle, setNewPointTitle] = useState('');
  const [activeMicPointId, setActiveMicPointId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [comment, setComment] = useState('');
  const [editingPointId, setEditingPointId] = useState(null);
  const [editingPointTitle, setEditingPointTitle] = useState('');
  const [reportNotice, setReportNotice] = useState(null);
  const noticeTimerRef = useRef(null);

  const [localAudience, setLocalAudience] = useState(event?.audience || event?.portee || 'publique');
  const [autoValidateAfter7Days, setAutoValidateAfter7Days] = useState(Boolean(event?.autoValidateAfter7Days ?? false));
  const autoValidatedRef = useRef(false);

  const targetGroupId = event?.groupId || profileData?.groupId || user?.groupId || '';
  const { members, availableTags } = useReportMembersAndTags(targetGroupId);

  const [validationMode, setValidationMode] = useState(event?.compteRenduValidationMode || 'all_presents');
  const [selectedValidationTags, setSelectedValidationTags] = useState(
    Array.isArray(event?.compteRenduValidationTags) ? event.compteRenduValidationTags : []
  );
  const [selectedCustomUserIds, setSelectedCustomUserIds] = useState(() => (
    Array.isArray(event?.compteRenduValidators) && event.compteRenduValidators.length > 0
      ? event.compteRenduValidators.map((v) => (typeof v === 'object' ? v.uid : v))
      : []
  ));

  const [newSuggestionTitle, setNewSuggestionTitle] = useState('');
  const [secretaryResponses, setSecretaryResponses] = useState({});
  const [isSubmittingSuggestion, setIsSubmittingSuggestion] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [showVoters, setShowVoters] = useState(false);
  const [newPropositionText, setNewPropositionText] = useState({});
  const recognitionRef = useRef(null);

  const showNotice = (text, type = 'success') => {
    setReportNotice({ text, type });
    clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setReportNotice(null), 6000);
  };

  useEffect(() => () => {
    clearTimeout(noticeTimerRef.current);
    if (recognitionRef.current) recognitionRef.current.stop();
  }, []);

  const presents = event.inscriptions?.filter((ins) => ins.status === 'present') || [];

  const effectiveMemberTags = getEffectiveMemberTags(profileData);
  const isGlobalAdmin =
    profileData?.role === 'mestre' ||
    profileData?.role === 'super-admin' ||
    profileData?.role === 'secretaire' ||
    profileData?.isSystemAdmin === true ||
    isMemberCaOrBureau(profileData) ||
    canManageReunions(
      profileData,
      associationSettings?.permissionsMatrice || event?.associationSettings?.permissionsMatrice || null,
      effectiveMemberTags
    );

  const isRedacteur = event.redacteurId === user?.uid;
  const isAdmin = isGlobalAdmin || isRedacteur;

  const [approvals, setApprovals] = useState(() => event?.compteRenduApprovals || {});
  const [reportStatus, setReportStatus] = useState(() => event?.compteRenduStatus || '');

  useEffect(() => {
    setApprovals(event?.compteRenduApprovals || {});
    setReportStatus(event?.compteRenduStatus || '');
  }, [event?.id, event?.compteRenduApprovals, event?.compteRenduStatus]);

  useEffect(() => {
    if (event?.audience || event?.portee) setLocalAudience(event.audience || event.portee || 'publique');
  }, [event?.audience, event?.portee]);

  useEffect(() => {
    setAutoValidateAfter7Days(Boolean(event?.autoValidateAfter7Days ?? false));
  }, [event?.autoValidateAfter7Days]);

  useEffect(() => {
    if (event?.compteRenduValidationMode) {
      setValidationMode(event.compteRenduValidationMode);
    } else if (localAudience === 'ca' || event?.audience === 'ca') {
      setValidationMode('all_presents');
    }
  }, [event?.compteRenduValidationMode, localAudience, event?.audience]);

  useEffect(() => {
    if (Array.isArray(event?.compteRenduValidationTags)) {
      setSelectedValidationTags(event.compteRenduValidationTags);
    }
  }, [event?.compteRenduValidationTags]);

  const handlePublishDefinitive = async (pointsToPublish = localPoints, approvalsToPublish = approvals, isAutomatic = false) => {
    recognitionRef.current?.stop();
    setIsSaving(true);
    try {
      await publishReportDefinitive({
        event: {
          ...event,
          audience: localAudience || event.audience || 'publique',
          portee: localAudience || event.portee || 'publique'
        },
        points: pointsToPublish,
        approvals: approvalsToPublish,
        isAutomatic,
        associationSettings: associationSettings || event.associationSettings || 'O Girador'
      });
      setApprovals(approvalsToPublish);
      setReportStatus('publie');
      markSavedIfCurrent(getCurrentEditVersion());
      if (!isAutomatic) {
        showNotice(t('eventReportUi.publishedSuccess'), 'success');
      }
    } catch (err) {
      console.error('Error publishing report:', err);
      if (!isAutomatic) showNotice(t('eventReportUi.publishError', { message: err.message }), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Fallback Frontend : Auto-validation à J+7 si échéance atteinte et sans opposition démocratique
  useEffect(() => {
    if (
      reportStatus === 'attente_relecture' &&
      event?.autoValidateAfter7Days &&
      event?.compteRenduAutoValidateAt &&
      !autoValidatedRef.current &&
      !isSaving
    ) {
      const autoDate = new Date(event.compteRenduAutoValidateAt);
      const hasRejection = Object.values(approvals || {}).some((v) => v && v.approved === false);
      if (!isNaN(autoDate.getTime()) && new Date() >= autoDate && !hasRejection) {
        autoValidatedRef.current = true;
        handlePublishDefinitive(localPoints, approvals || {}, true);
      }
    }
  }, [reportStatus, event?.autoValidateAfter7Days, event?.compteRenduAutoValidateAt, approvals, isSaving]);

  const resolvedValidators = useMemo(
    () => resolveReportValidators({ validationMode, presents, selectedValidationTags, selectedCustomUserIds, members }),
    [validationMode, presents, selectedValidationTags, selectedCustomUserIds, members]
  );

  const effectiveValidators = useMemo(
    () => resolveEffectiveReportValidators(event.compteRenduValidators, presents),
    [event.compteRenduValidators, presents]
  );

  const handleToggleValidationTag = (tag) => {
    setSelectedValidationTags((prev) => {
      const exists = prev.some((item) => item === tag || getCanonicalTagKey(item) === getCanonicalTagKey(tag));
      return exists
        ? prev.filter((item) => item !== tag && getCanonicalTagKey(item) !== getCanonicalTagKey(tag))
        : [...prev, tag];
    });
  };

  const handleToggleCustomUser = (userId) =>
    setSelectedCustomUserIds((prev) => (prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]));

  const handleSelectAllCustomUsers = () => setSelectedCustomUserIds(presents.map((p) => p.userId));
  const handleDeselectAllCustomUsers = () => setSelectedCustomUserIds([]);

  const patchReportEvent = (updates) =>
    updateAgendaEvent({ eventId: event.id, groupId: event.groupId || profileData?.groupId || '', updates });

  const handleAddPoint = async (e) => {
    e.preventDefault();
    if (!newPointTitle.trim()) return;
    const newPoint = { id: Date.now().toString(), titre: newPointTitle.trim(), notesCR: '' };
    const { updatedPoints, version } = mutateLocalPoints((prev) => [...prev, newPoint]);
    setNewPointTitle('');

    try {
      await patchReportEvent({
        pointsOrdreDuJour: updatedPoints,
        compteRenduUpdatedAt: new Date().toISOString(),
        ...(reportStatus === '' ? { compteRenduStatus: 'brouillon' } : {})
      });
      markSavedIfCurrent(version);
    } catch (err) {
      console.error('Error adding point:', err);
      showNotice(t('eventReportUi.addPointError'), 'error');
    }
  };

  const handleUpdateAudience = async (newTargetOrAudience) => {
    const preset = getDefaultPrivacyForTargetGroup(newTargetOrAudience);
    setLocalAudience(preset.audience);
    try {
      const updates = {
        audience: preset.audience,
        portee: preset.portee,
        targetGroup: preset.targetGroup,
        reunionPrivacyMode: preset.reunionPrivacyMode,
        hideAgendaFromNonTarget: preset.hideAgendaFromNonTarget
      };
      await patchReportEvent(updates);
      await propagateReunionPollUpdates(event, updates);
    } catch (err) {
      console.error('EventReportSection - Erreur mise à jour portée réunion :', err);
    }
  };

  // Initialisation immédiate d'un compte-rendu libre en cas de réunion sans ODJ préalable
  const handleInitFreeReport = async () => {
    const freePoint = { id: Date.now().toString(), titre: t('eventReportUi.freeReportDefaultTitle'), notesCR: '' };
    const { updatedPoints, version } = mutateLocalPoints((prev) => [...prev, freePoint]);

    try {
      await patchReportEvent({
        pointsOrdreDuJour: updatedPoints,
        compteRenduUpdatedAt: new Date().toISOString(),
        ...(reportStatus === '' ? { compteRenduStatus: 'brouillon' } : {})
      });
      markSavedIfCurrent(version);
    } catch (err) {
      console.error('EventReportSection - Erreur initialisation CR libre :', err);
      showNotice(t('eventReportUi.initReportError'), 'error');
    }
  };

  const handleStartEditPoint = (point) => {
    setEditingPointId(point.id);
    setEditingPointTitle(point.titre);
  };

  const handleSavePointTitle = async (pointId) => {
    if (!editingPointTitle.trim()) return;
    const { updatedPoints: updated, version } = mutateLocalPoints((prev) =>
      prev.map((p) => (p.id === pointId ? { ...p, titre: editingPointTitle.trim() } : p))
    );
    setEditingPointId(null);

    try {
      await patchReportEvent({ pointsOrdreDuJour: updated, compteRenduUpdatedAt: new Date().toISOString() });
      markSavedIfCurrent(version);
    } catch (err) {
      console.error('Error updating point title:', err);
    }
  };

  const handleDeletePoint = async (pointId) => {
    const confirmDelete = await confirm({
      title: t('eventReportUi.deletePointTitle'),
      message: t('eventReportUi.deletePointMessage'),
      confirmText: t('eventReportUi.deletePointConfirm'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!confirmDelete) return;

    const { updatedPoints: updated, version } = mutateLocalPoints((prev) => prev.filter((p) => p.id !== pointId));
    try {
      await patchReportEvent({ pointsOrdreDuJour: updated, compteRenduUpdatedAt: new Date().toISOString() });
      markSavedIfCurrent(version);
    } catch (err) {
      console.error('Error deleting point:', err);
    }
  };

  const handleMovePoint = async (index, direction) => {
    if ((direction === 'up' && index === 0) || (direction === 'down' && index === localPoints.length - 1)) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const { updatedPoints: updated, version } = mutateLocalPoints((prev) => {
      const copy = [...prev];
      [copy[index], copy[targetIndex]] = [copy[targetIndex], copy[index]];
      return copy;
    });
    try {
      await patchReportEvent({ pointsOrdreDuJour: updated, compteRenduUpdatedAt: new Date().toISOString() });
      markSavedIfCurrent(version);
    } catch (err) {
      console.error('Error reordering points:', err);
    }
  };

  // Bascule de la dictée vocale Web Speech sur un point précis
  const handleToggleSpeech = (pointId) => {
    if (activeMicPointId === pointId) {
      recognitionRef.current?.stop();
      setActiveMicPointId(null);
      return;
    }
    recognitionRef.current?.stop();

    const { supported, recognition } = startSpeechRecognitionSession({
      lang: locale?.startsWith('pt') ? 'pt-BR' : 'fr-FR',
      onStart: () => setActiveMicPointId(pointId),
      onError: (e) => {
        console.error('Speech recognition error:', e);
        showNotice(t('eventReportUi.micError'), 'error');
        setActiveMicPointId(null);
      },
      onEnd: () => setActiveMicPointId(null),
      onFinalTranscript: (finalTranscript) => {
        const result = appendSpeechToPoint(pointId, finalTranscript);
        if (!result) return;
        patchReportEvent({ pointsOrdreDuJour: result.updatedPoints, compteRenduUpdatedAt: new Date().toISOString() })
          .then(() => markSavedIfCurrent(result.version))
          .catch((err) => console.error('Speech autosave error:', err));
      }
    });
    if (!supported) {
      showNotice(t('eventReportUi.speechUnsupported'), 'error');
      return;
    }
    recognitionRef.current = recognition;
  };

  const handleSaveDraft = async () => {
    recognitionRef.current?.stop();
    setIsSaving(true);
    const saveVersion = getCurrentEditVersion();
    const pointsToSave = latestPointsRef.current;
    try {
      await patchReportEvent({ pointsOrdreDuJour: pointsToSave, compteRenduStatus: 'brouillon', compteRenduUpdatedAt: new Date().toISOString() });
      markSavedIfCurrent(saveVersion);
      setReportStatus('brouillon');
      showNotice(t('agenda.reportSaved'), 'success');
    } catch (err) {
      console.error('Error saving draft:', err);
      showNotice(t('eventReportUi.saveDraftError'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitForReview = async () => {
    if (resolvedValidators.length === 0) {
      showNotice(t('eventReportUi.selectValidatorWarning'), 'error');
      return;
    }
    const confirmSubmit = await confirm({
      title: t('eventReportUi.submitReviewTitle'),
      message: t('eventReportUi.submitReviewMessage', { count: resolvedValidators.length }),
      confirmText: t('eventReportUi.submitReviewConfirm'),
      cancelText: t('common.cancel'),
      variant: 'warning'
    });
    if (!confirmSubmit) return;

    setIsSaving(true);
    const saveVersion = getCurrentEditVersion();
    try {
      await submitReportForReviewDoc({
        event,
        points: latestPointsRef.current,
        autoValidateAfter7Days,
        validationMode,
        selectedValidationTags,
        resolvedValidators,
        groupId: targetGroupId
      });
      markSavedIfCurrent(saveVersion);
      setApprovals({});
      setReportStatus('attente_relecture');
      showNotice(t('eventReportUi.submitReviewSuccess'), 'success');
    } catch (err) {
      console.error('Error submitting for review:', err);
      showNotice(t('eventReportUi.submitReviewError'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRevertToDraft = async () => {
    const confirmRevert = await confirm({
      title: t('eventReportUi.revertDraftTitle'),
      message: t('eventReportUi.revertDraftMessage'),
      confirmText: t('eventReportUi.revertDraftConfirm'),
      cancelText: t('common.cancel'),
      variant: 'warning'
    });
    if (!confirmRevert) return;
    try {
      await revertReportToDraftDoc(event.id);
      setApprovals({});
      setReportStatus('brouillon');
      showNotice(t('eventReportUi.revertDraftSuccess'), 'success');
    } catch (err) {
      console.error('Erreur lors de la remise en brouillon :', err);
      showNotice(t('eventReportUi.revertDraftError'), 'error');
    }
  };

  const handleDownloadPDF = () => {
    try {
      downloadOfficialReportPdf({ event, localPoints, localAudience, presents, associationSettings });
    } catch (err) {
      console.error('Erreur génération PDF :', err);
      showNotice(t('eventReportUi.downloadPdfError'), 'error');
    }
  };

  const handleVote = async (approved, commentText = '') => {
    const prevApprovals = approvals || {};
    const updatedApprovals = {
      ...prevApprovals,
      [user.uid]: {
        approved,
        date: new Date().toISOString(),
        commentaire: commentText,
        userName: `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || user?.displayName || t('eventDetailsUi.memberFallback')
      }
    };
    setApprovals(updatedApprovals);

    try {
      await updateDoc(doc(db, 'events', event.id), { compteRenduApprovals: updatedApprovals });
      setComment('');
      showNotice(
        approved ? t('eventReportUi.voteApprovedSuccess') : t('eventReportUi.voteChangesSent'),
        'success'
      );
      if (totalValidators > 0 && effectiveValidators.every((val) => updatedApprovals[val.uid]?.approved === true)) {
        await handlePublishDefinitive(localPoints, updatedApprovals);
      }
    } catch (err) {
      setApprovals(prevApprovals);
      console.error('Error submitting vote:', err);
      showNotice(t('eventReportUi.voteError'), 'error');
    }
  };

  const handleResetMyVote = async () => {
    const prevApprovals = approvals || {};
    const updated = { ...prevApprovals };
    delete updated[user.uid];
    setApprovals(updated);
    try {
      await updateDoc(doc(db, 'events', event.id), { compteRenduApprovals: updated });
    } catch (err) {
      setApprovals(prevApprovals);
      console.error('Erreur lors de la modification du vote :', err);
      showNotice(t('eventReportUi.resetVoteError'), 'error');
    }
  };

  const handleAddProposition = async (pointId) => {
    const text = newPropositionText[pointId];
    if (!text || !text.trim()) return;
    try {
      const newProposition = {
        id: Date.now().toString(),
        pointId,
        userId: user.uid,
        userName: `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || t('eventDetailsUi.memberFallback'),
        texte: text.trim(),
        date: new Date().toISOString(),
        traitee: false
      };
      await updateDoc(doc(db, 'events', event.id), { propositionsCR: [...(event.propositionsCR || []), newProposition] });
      setNewPropositionText((prev) => ({ ...prev, [pointId]: '' }));
    } catch (err) {
      console.error('Error adding proposition:', err);
      showNotice(t('eventReportUi.addPropositionError'), 'error');
    }
  };

  const handleTogglePropositionStatus = async (propositionId, currentStatus) => {
    try {
      const updatedPropositions = (event.propositionsCR || []).map((prop) =>
        (prop.id === propositionId ? { ...prop, traitee: !currentStatus } : prop)
      );
      await patchReportEvent({ propositionsCR: updatedPropositions });
    } catch (err) {
      console.error('Error toggling proposition status:', err);
    }
  };

  const handleAddSuggestion = async (e) => {
    e.preventDefault();
    if (!newSuggestionTitle.trim()) return;
    setIsSubmittingSuggestion(true);
    try {
      const authorName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || user?.displayName || t('eventReportUi.aMemberFallback');
      const newSuggestion = {
        id: Date.now().toString(),
        userId: user.uid,
        userName: authorName,
        titre: newSuggestionTitle.trim(),
        status: 'en_attente',
        reponseSecretaire: ''
      };
      await updateDoc(doc(db, 'events', event.id), {
        suggestionsOrdreDuJour: [...(event.suggestionsOrdreDuJour || []), newSuggestion]
      });
      setNewSuggestionTitle('');
      showNotice(t('eventReportUi.suggestionSubmittedSuccess'), 'success');

      try {
        const eventDateStr = event.date || event.dateDebut || t('eventReportUi.upcomingFallback');
        notifyMembersByTag({
          groupId: event.groupId || profileData?.groupId,
          tags: ['Secrétaire', 'secretaire', 'Bureau', 'bureau'],
          title: t('eventReportUi.notifNewAgendaProposalTitle'),
          message: t('eventReportUi.notifNewAgendaProposalMsg', { author: authorName, date: eventDateStr }),
          targetUrl: `/app/events/${event.id}`,
          icon: '💡'
        }).catch((err) => console.warn('EventReportSection - Notification ODJ ignorée :', err));
      } catch (notifErr) {
        console.warn('EventReportSection - Erreur notification ODJ :', notifErr);
      }
    } catch (err) {
      console.error('Error adding suggestion:', err);
      showNotice(t('eventReportUi.suggestionSubmitError'), 'error');
    } finally {
      setIsSubmittingSuggestion(false);
    }
  };

  const handleModerateSuggestion = async (suggestionId, action, reponseText) => {
    const suggestions = event.suggestionsOrdreDuJour || [];
    let points = latestPointsRef.current;
    let saveVersion = getCurrentEditVersion();

    const updatedSuggestions = suggestions.map((s) => (
      s.id === suggestionId
        ? { ...s, status: action === 'valide' ? 'valide' : 'invalide', reponseSecretaire: reponseText.trim() }
        : s
    ));

    if (action === 'valide') {
      const target = suggestions.find((s) => s.id === suggestionId);
      if (target) {
        const res = mutateLocalPoints((prev) => [...prev, { id: Date.now().toString(), titre: target.titre, notesCR: '' }]);
        points = res.updatedPoints;
        saveVersion = res.version;
      }
    }

    try {
      await patchReportEvent({
        suggestionsOrdreDuJour: updatedSuggestions,
        pointsOrdreDuJour: points,
        compteRenduUpdatedAt: new Date().toISOString(),
        ...(reportStatus === '' && action === 'valide' ? { compteRenduStatus: 'brouillon' } : {})
      });
      markSavedIfCurrent(saveVersion);
      showNotice(action === 'valide' ? t('eventReportUi.suggestionValidatedSuccess') : t('eventReportUi.suggestionRefusedSuccess'), 'success');
    } catch (err) {
      console.error('Error moderating suggestion:', err);
      showNotice(t('eventReportUi.suggestionModerateError'), 'error');
    }
  };

  const totalValidators = effectiveValidators.length;
  const validatorsApproved = effectiveValidators.filter((val) => approvals[val.uid]?.approved === true);
  const validatorsRejected = effectiveValidators.filter((val) => approvals[val.uid]?.approved === false);
  const validatorsPending = effectiveValidators.filter((val) => !approvals[val.uid]);
  const approvedCount = validatorsApproved.length;
  const rejectedCount = validatorsRejected.length;
  const pendingCount = validatorsPending.length;

  const isUserValidator = effectiveValidators.some((val) => val.uid === user?.uid);
  const isUserPresent = presents.some((ins) => ins.userId === user?.uid);
  const userVote = approvals[user?.uid];

  const privacyCfg = resolveReunionPrivacyConfig(event);
  const canSeeReportAndAgenda =
    isRedacteur || canUserSeeReunionReportAndAgenda(event, profileData, effectiveMemberTags);

  if (!canSeeReportAndAgenda) {
    const groupLabel = getTargetGroupDisplayName(privacyCfg.targetGroup, availableTags, true);
    return (
      <CordelCard variant="default" useExtremeBorder={false} className="p-4 bg-amber-50/75 border-dashed text-center">
        <p className="text-xs font-bold text-amber-950">
          🔒 {t('eventReportUi.restrictedReportNotice', { group: groupLabel })}
        </p>
      </CordelCard>
    );
  }

  return (
    <div className="flex flex-col gap-5 text-left">
      {reportNotice?.text && (
        <div
          className={`p-2.5 rounded border text-xs font-bold flex items-center justify-between gap-2 ${
            reportNotice.type === 'error'
              ? 'border-[var(--color-cordel-rouge)] bg-red-50 text-[var(--color-cordel-rouge)]'
              : 'border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)]'
          }`}
        >
          <span>{reportNotice.type === 'error' ? '⚠️' : '✅'} {reportNotice.text}</span>
          <button type="button" onClick={() => setReportNotice(null)} className="text-xs font-black px-1 cursor-pointer">✕</button>
        </div>
      )}

      {/* Header de Section */}
      <div className="flex flex-col gap-3 pb-2 border-b-2 border-dashed border-cordel-master-dark/20">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-extrabold tracking-widest text-cordel-wood uppercase">
            📋 {t('agenda.reportSectionTitle')}
          </h3>
          {reportStatus === 'publie' && (
            <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] tracking-wider">📜 {t('eventReportUi.badgeArchivedVaral')}</span>
          )}
          {reportStatus === 'attente_relecture' && (
            <span className="theme-stamp-badge theme-stamp-badge-dark text-[8px] tracking-wider animate-pulse">
              ⏳ {t('eventReportUi.badgePendingReview', { approved: approvedCount, total: totalValidators })}
            </span>
          )}
          {(reportStatus === '' || reportStatus === 'brouillon') && localPoints.length > 0 && (
            <span className="theme-stamp-badge theme-stamp-badge-dark text-[8px] opacity-75 tracking-wider">✏️ {t('eventReportUi.badgeDraft')}</span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] pt-1">
          {isGlobalAdmin && (reportStatus === '' || reportStatus === 'brouillon') ? (
            <div className="flex items-center gap-2 p-1.5 bg-neutral-100 rounded border border-dashed border-neutral-300">
              <label className="font-bold text-neutral-600 uppercase tracking-wider">{t('eventReportUi.scribeLabel')}</label>
              <select
                value={event.redacteurId || ''}
                onChange={async (e) => {
                  const newRedacteurId = e.target.value;
                  const selectedUser = presents.find((p) => p.userId === newRedacteurId);
                  try {
                    await patchReportEvent({ redacteurId: newRedacteurId, redacteurName: selectedUser ? selectedUser.userName : '' });
                  } catch (err) {
                    console.error('Erreur mise à jour rédacteur:', err);
                  }
                }}
                className="theme-input py-0.5 px-2 text-xs bg-white border-neutral-300"
              >
                <option value="">{t('eventReportUi.scribeSelectPlaceholder')}</option>
                {presents.map((p) => (
                  <option key={p.userId} value={p.userId}>{p.userName}</option>
                ))}
              </select>
            </div>
          ) : event.redacteurName ? (
            <span className="italic text-neutral-600 font-bold bg-neutral-100 px-2 py-1 rounded">
              ✍️ {t('eventReportUi.scribeLabel')} {event.redacteurName}
            </span>
          ) : (
            <span className="italic text-neutral-400">{t('eventReportUi.noScribeAssigned')}</span>
          )}

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-extrabold uppercase text-[9px] text-cordel-master-dark opacity-75">{t('eventReportUi.scopeLabel')}</span>
            {isAdmin && (reportStatus === '' || reportStatus === 'brouillon') ? (
              <div className="flex p-0.5 bg-white rounded border border-cordel-master-dark/20">
                <button
                  type="button"
                  onClick={() => handleUpdateAudience('all')}
                  className={`px-2 py-0.5 text-[9px] font-extrabold uppercase rounded transition-all cursor-pointer ${
                    privacyCfg.targetGroup === 'all' && privacyCfg.reunionPrivacyMode === 'public'
                      ? 'bg-[var(--color-cordel-vert)] text-white shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title={t('eventReportUi.scopePublicTooltip')}
                >
                  👥 {t('eventReportUi.scopePublicBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateAudience('ca')}
                  className={`px-2 py-0.5 text-[9px] font-extrabold uppercase rounded transition-all cursor-pointer ${
                    privacyCfg.targetGroup === 'ca' ? 'bg-[var(--color-cordel-ocre)] text-white shadow-2xs' : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title={t('eventReportUi.scopeCaTooltip')}
                >
                  🏛️ {t('agendaUi.privacyGroupCaShort')}
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateAudience('bureau')}
                  className={`px-2 py-0.5 text-[9px] font-extrabold uppercase rounded transition-all cursor-pointer ${
                    privacyCfg.targetGroup === 'bureau' ? 'bg-cordel-wood text-white shadow-2xs' : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title={t('eventReportUi.scopeBureauTooltip')}
                >
                  🔒 {t('eventReportUi.scopeBureauBtn')}
                </button>
              </div>
            ) : (
              <ReunionPrivacyBadge event={event} tagsDisponibles={availableTags} showPublic={true} />
            )}
          </div>
        </div>
      </div>

      {/* Émargement des présents & participants */}
      <EventEmargementSection
        event={event}
        groupId={event.groupId || profileData?.groupId}
        isAdmin={isAdmin}
      />

      {/* 1. Mettre en place l'ordre du jour (Mode brouillon - ADMIN ONLY) */}
      {(reportStatus === '' || reportStatus === 'brouillon') && isAdmin && (
        <CordelCard variant="default" useExtremeBorder={false} className="p-4 bg-cordel-bg-light/45 border-dashed">
          <div className="flex justify-between items-center mb-2 flex-wrap gap-2">
            <h4 className="font-bold text-xs text-cordel-wood">➕ {t('eventReportUi.addPointTitle')}</h4>
            <CordelButton
              type="button"
              variant="vert"
              useExtremeBorder={true}
              onClick={() => setIsImportModalOpen(true)}
              className="text-[9.5px] font-extrabold uppercase px-2.5 py-1 flex items-center gap-1 shadow-sm"
            >
              📥 {t('eventReportUi.importAgendaBtn')}
            </CordelButton>
          </div>
          <form onSubmit={handleAddPoint} className="flex gap-2">
            <input
              id="new-agenda-point-input"
              type="text"
              value={newPointTitle}
              onChange={(e) => setNewPointTitle(e.target.value)}
              placeholder={t('eventReportUi.addPointPlaceholder')}
              className="theme-input text-xs flex-1 bg-white/70 py-1.5"
            />
            <CordelButton variant="ocre" type="submit" className="text-xs px-3 py-1 font-bold whitespace-nowrap">
              {t('common.add')}
            </CordelButton>
          </form>
        </CordelCard>
      )}

      {/* 2. Affichage des points (DRAFT/EDIT MODE) */}
      {(reportStatus === '' || reportStatus === 'brouillon') ? (
        isAdmin ? (
          <div ref={draftContainerRef} className="flex flex-col gap-4">
            {isDraftRestored && (
              <div className="px-3 py-1.5 rounded bg-amber-50 border border-[var(--color-cordel-ocre)] text-amber-950 text-[11px] font-bold flex items-center justify-between gap-2">
                <span>💾 {t('eventReportUi.localDraftRestored')}</span>
                <button type="button" onClick={discardRestoredDraft} className="underline text-[10px] font-black uppercase cursor-pointer">
                  {t('eventReportUi.ignoreBtn')}
                </button>
              </div>
            )}
            {localPoints.length === 0 ? (
              <div className="p-5 bg-white/75 border-2 border-dashed border-cordel-master-dark/25 rounded-[6px_10px_5px_8px] text-center flex flex-col items-center gap-3">
                <span className="text-3xl select-none">📝</span>
                <div className="max-w-md">
                  <h4 className="font-extrabold text-xs uppercase text-cordel-wood tracking-wide">
                    {t('eventReportUi.noPriorAgendaTitle')}
                  </h4>
                  <p className="text-[11px] text-stone-600 mt-1 leading-relaxed">
                    {t('eventReportUi.noPriorAgendaDesc')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5 justify-center mt-1">
                  <CordelButton
                    type="button"
                    variant="vert"
                    useExtremeBorder={true}
                    onClick={handleInitFreeReport}
                    className="text-xs font-bold py-2 px-4 flex items-center gap-1.5 shadow-sm"
                  >
                    <span>✍️</span>
                    <span>{t('eventReportUi.initFreeReportBtn')}</span>
                  </CordelButton>
                  <CordelButton
                    type="button"
                    variant="ocre"
                    useExtremeBorder={false}
                    onClick={() => {
                      const inputEl = document.getElementById('new-agenda-point-input');
                      if (inputEl) {
                        inputEl.focus();
                        inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                    }}
                    className="text-xs font-bold py-2 px-3.5 flex items-center gap-1.5"
                  >
                    <span>➕</span>
                    <span>{t('eventReportUi.addDiscussedTopicBtn')}</span>
                  </CordelButton>
                </div>
              </div>
            ) : (
              localPoints.map((point, index) => (
                <div key={point.id} className="theme-inner-panel p-4 rounded-[4px_6px_3px_5px] flex flex-col gap-2 relative">
                  <div className="flex justify-between items-center border-b border-dashed border-encre-noire/10 pb-1.5 gap-2 flex-wrap">
                    {editingPointId === point.id ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          value={editingPointTitle}
                          onChange={(e) => setEditingPointTitle(e.target.value)}
                          className="theme-input text-xs font-bold py-0.5 flex-1 bg-white"
                        />
                        <button type="button" onClick={() => handleSavePointTitle(point.id)} className="text-[10px] text-green-700 font-extrabold hover:underline">💾</button>
                        <button type="button" onClick={() => setEditingPointId(null)} className="text-[10px] text-red-700 font-extrabold hover:underline">❌</button>
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-encre-noire flex-1">📌 {point.titre}</span>
                    )}

                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => handleMovePoint(index, 'up')} disabled={index === 0} className="text-[9px] font-bold p-1 bg-neutral-200/60 rounded hover:bg-neutral-300/60 disabled:opacity-30 cursor-pointer" title={t('eventReportUi.moveUpTitle')}>▲</button>
                      <button type="button" onClick={() => handleMovePoint(index, 'down')} disabled={index === localPoints.length - 1} className="text-[9px] font-bold p-1 bg-neutral-200/60 rounded hover:bg-neutral-300/60 disabled:opacity-30 cursor-pointer" title={t('eventReportUi.moveDownTitle')}>▼</button>
                      <button type="button" onClick={() => handleStartEditPoint(point)} className="text-[10px] p-1 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded border border-amber-300" title={t('eventReportUi.editTitleTooltip')}>✏️</button>
                      <button type="button" onClick={() => handleDeletePoint(point.id)} className="text-[10px] p-1 bg-red-100 hover:bg-red-200 text-red-700 rounded border border-red-300" title={t('common.delete')}>🗑️</button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-[8px] uppercase font-extrabold tracking-wider text-cordel-master-dark/65">
                        {t('eventReportUi.notesLabel')}
                      </label>
                      <button
                        type="button"
                        onClick={() => handleToggleSpeech(point.id)}
                        className={`text-[9px] font-bold uppercase tracking-wider px-2 py-1 border rounded transition-all cursor-pointer flex items-center gap-1 ${
                          activeMicPointId === point.id
                            ? 'bg-red-600 text-white border-red-700 animate-pulse font-black'
                            : 'bg-neutral-100 hover:bg-neutral-200 text-encre-noire border-encre-noire/30'
                        }`}
                      >
                        {activeMicPointId === point.id ? <>🔴 {t('eventReportUi.speechActiveBtn')}</> : <>🎤 {t('eventReportUi.speechStartBtn')}</>}
                      </button>
                    </div>

                    <textarea
                      data-report-notes-field="true"
                      value={point.notesCR || ''}
                      onChange={(e) => handleNotesChange(point.id, e.target.value)}
                      placeholder={t('agenda.reportPlaceholder')}
                      className="theme-input text-xs w-full min-h-[70px] font-medium leading-relaxed resize-y bg-white/70 select-text"
                    />

                    {(() => {
                      const pointPropositions = (event.propositionsCR || []).filter((p) => p.pointId === point.id);
                      if (pointPropositions.length === 0) return null;
                      return (
                        <div className="flex flex-col gap-2 mt-2 pt-2 border-t border-dashed border-cordel-master-dark/20">
                          <span className="text-[9px] uppercase font-bold tracking-wider text-cordel-wood">💡 {t('eventReportUi.memberPropositionsTitle')}</span>
                          {pointPropositions.map((prop) => (
                            <div key={prop.id} className={`p-2 rounded border text-xs flex justify-between gap-2 ${prop.traitee ? 'bg-green-50/50 border-green-200' : 'bg-amber-50/50 border-amber-200'}`}>
                              <div className="flex flex-col gap-1 flex-1">
                                <span className="font-bold text-[10px] text-encre-noire opacity-75">👤 {prop.userName}</span>
                                <span className="italic">{prop.texte}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleTogglePropositionStatus(prop.id, prop.traitee)}
                                className={`text-[9px] font-bold px-2 py-1 rounded border h-fit whitespace-nowrap cursor-pointer transition-colors ${prop.traitee ? 'bg-green-100 text-green-800 border-green-300' : 'bg-white hover:bg-neutral-50 text-encre-noire border-neutral-300'}`}
                              >
                                {prop.traitee ? t('eventReportUi.propHandled') : t('eventReportUi.propMarkHandled')}
                              </button>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              ))
            )}

            {localPoints.length > 0 && (
              <div className="flex flex-col gap-3 mt-3">
                <ReportValidatorsSelector
                  validationMode={validationMode}
                  onChangeValidationMode={setValidationMode}
                  selectedTags={selectedValidationTags}
                  onToggleTag={handleToggleValidationTag}
                  availableTags={availableTags}
                  presents={presents}
                  members={members}
                  selectedCustomUserIds={selectedCustomUserIds}
                  onToggleCustomUser={handleToggleCustomUser}
                  onSelectAllCustomUsers={handleSelectAllCustomUsers}
                  onDeselectAllCustomUsers={handleDeselectAllCustomUsers}
                  resolvedValidators={resolvedValidators}
                  audience={localAudience}
                />

                <div className="flex flex-col items-end gap-2.5">
                  <label className="flex items-center gap-2 text-xs font-semibold text-cordel-master-dark cursor-pointer select-none bg-white/40 hover:bg-white/60 py-1.5 px-3 rounded border border-dashed border-cordel-master-dark/25 transition-colors">
                    <input
                      type="checkbox"
                      checked={autoValidateAfter7Days}
                      onChange={(e) => setAutoValidateAfter7Days(e.target.checked)}
                      className="rounded text-amber-600 focus:ring-0 cursor-pointer w-3.5 h-3.5"
                    />
                    <span>⏳ {t('eventReportUi.autoValidate7DaysLabel')}</span>
                  </label>

                  <div className="flex justify-end gap-2.5">
                    <CordelButton variant="default" onClick={handleSaveDraft} disabled={isSaving} className="text-xs py-2 px-4 font-bold">
                      {isSaving ? `⏳ ${t('common.saving')}` : `💾 ${t('agenda.btnSaveReport')}`}{isDirty && !isSaving ? ' •' : ''}
                    </CordelButton>
                    <CordelButton
                      variant="ocre"
                      onClick={handleSubmitForReview}
                      disabled={isSaving || resolvedValidators.length === 0}
                      className="text-xs py-2 px-4 font-extrabold disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSaving ? `⏳ ${t('eventReportUi.submittingBtn')}` : `📤 ${t('eventReportUi.submitValidationBtn')}`}
                    </CordelButton>
                  </div>
                </div>
              </div>
            )}

            {/* Panneau de modération des suggestions d'ordre du jour */}
            <div className="mt-6 border-t-2 border-dashed border-cordel-master-dark/15 pt-4 flex flex-col gap-3">
              <h4 className="font-bold text-xs text-cordel-wood flex items-center gap-1">
                💡 {t('eventReportUi.memberSuggestionsTitle', { count: (event.suggestionsOrdreDuJour || []).length })}
              </h4>

              {(event.suggestionsOrdreDuJour || []).length === 0 ? (
                <p className="text-xs italic opacity-60">{t('eventReportUi.noSuggestionsYet')}</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {(event.suggestionsOrdreDuJour || []).map((s) => (
                    <div key={s.id} className="theme-inner-panel p-3 rounded bg-white/30 flex flex-col gap-2">
                      <div className="flex justify-between items-start gap-2 text-xs">
                        <div>
                          <span className="font-extrabold text-encre-noire block">📝 {s.titre}</span>
                          <span className="text-[9px] opacity-65 font-bold">{t('eventReportUi.proposedBy', { author: s.userName })}</span>
                        </div>
                        <div>
                          {s.status === 'valide' && <span className="theme-stamp-badge theme-stamp-badge-wood text-[7px] tracking-wider text-green-700 border-green-700 bg-green-50">{t('eventReportUi.statusValidated')}</span>}
                          {s.status === 'invalide' && <span className="theme-stamp-badge theme-stamp-badge-dark text-[7px] tracking-wider text-red-700 border-red-700 bg-red-50">{t('eventReportUi.statusRefused')}</span>}
                          {s.status === 'en_attente' && <span className="theme-stamp-badge theme-stamp-badge-dark text-[7px] tracking-wider text-amber-700 border-amber-700 bg-amber-50 animate-pulse">{t('eventReportUi.statusPending')}</span>}
                        </div>
                      </div>
                      {s.reponseSecretaire && (
                        <p className="text-[10px] bg-white/50 p-1.5 rounded italic opacity-75 border-l-2 border-encre-noire/15">
                          <strong>{t('eventReportUi.secretaryReplyLabel')}</strong> &quot;{s.reponseSecretaire}&quot;
                        </p>
                      )}
                      {s.status === 'en_attente' && (
                        <div className="flex flex-col gap-2 mt-1 border-t border-dashed border-encre-noire/10 pt-2">
                          <div className="flex flex-col gap-1">
                            <label className="text-[8px] uppercase font-bold tracking-wider opacity-65">{t('eventReportUi.optionalShortReply')}</label>
                            <input
                              type="text"
                              value={secretaryResponses[s.id] || ''}
                              onChange={(e) => setSecretaryResponses((prev) => ({ ...prev, [s.id]: e.target.value }))}
                              placeholder={t('eventReportUi.justifyDecisionPlaceholder')}
                              className="theme-input text-xs w-full py-1 bg-white"
                            />
                          </div>
                          <div className="flex gap-2 justify-end">
                            <CordelButton variant="vert" onClick={() => handleModerateSuggestion(s.id, 'valide', secretaryResponses[s.id] || '')} className="text-[10px] py-1 px-2.5 font-bold">✅ {t('eventReportUi.validateBtn')}</CordelButton>
                            <CordelButton variant="rouge" onClick={() => handleModerateSuggestion(s.id, 'invalide', secretaryResponses[s.id] || '')} className="text-[10px] py-1 px-2.5 font-bold">❌ {t('eventReportUi.refuseBtn')}</CordelButton>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3">
              <span className="text-[9px] uppercase font-bold tracking-wider text-cordel-wood">📌 {t('eventReportUi.currentAgendaTitle')}</span>
              {localPoints.length === 0 ? (
                <p className="text-xs italic opacity-60">{t('agenda.noReportYet')}</p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {localPoints.map((p, idx) => (
                    <div key={p.id} className="text-xs pl-3 border-l-2 border-cordel-wood font-semibold">
                      {idx + 1}. {p.titre}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <CordelCard variant="default" useExtremeBorder={true} className="p-4 bg-cordel-bg-light/45 border-dashed mt-2">
              <h4 className="font-bold text-xs text-cordel-wood mb-2 flex items-center gap-1.5">💡 {t('eventReportUi.participativeAgendaTitle')}</h4>
              <p className="text-[10px] opacity-75 mb-3 leading-relaxed">
                {t('eventReportUi.participativeAgendaDesc')}
              </p>
              <form onSubmit={handleAddSuggestion} className="flex gap-2">
                <input
                  type="text"
                  value={newSuggestionTitle}
                  onChange={(e) => setNewSuggestionTitle(e.target.value)}
                  placeholder={t('eventReportUi.pointTopicPlaceholder')}
                  required
                  disabled={isSubmittingSuggestion}
                  className="theme-input text-xs flex-1 bg-white/70 py-1.5"
                />
                <CordelButton variant="ocre" type="submit" disabled={isSubmittingSuggestion} className="text-xs px-3 py-1 font-bold whitespace-nowrap">
                  {isSubmittingSuggestion ? t('agendaUi.lateRegSending') : t('eventReportUi.proposeBtn')}
                </CordelButton>
              </form>

              {(() => {
                const mySuggestions = (event.suggestionsOrdreDuJour || []).filter((s) => s.userId === user?.uid);
                if (mySuggestions.length === 0) return null;
                return (
                  <div className="mt-4 border-t border-dashed border-encre-noire/10 pt-3 flex flex-col gap-2">
                    <span className="text-[8px] uppercase font-black tracking-wider text-cordel-master-dark opacity-65">{t('eventReportUi.yourProposalsTitle')}</span>
                    <div className="flex flex-col gap-2">
                      {mySuggestions.map((s) => (
                        <div key={s.id} className="bg-white/40 p-2.5 rounded border border-encre-noire/5 flex flex-col gap-1.5">
                          <div className="flex justify-between items-center gap-2 text-xs">
                            <span className="font-bold text-encre-noire">📝 {s.titre}</span>
                            <div>
                              {s.status === 'valide' && <span className="theme-stamp-badge theme-stamp-badge-wood text-[7px] text-green-700 border-green-700 bg-green-50">{t('eventReportUi.statusAccepted')}</span>}
                              {s.status === 'invalide' && <span className="theme-stamp-badge theme-stamp-badge-dark text-[7px] text-red-700 border-red-700 bg-red-50">{t('eventReportUi.statusRefused')}</span>}
                              {s.status === 'en_attente' && <span className="theme-stamp-badge theme-stamp-badge-dark text-[7px] text-amber-700 border-amber-700 bg-amber-50 animate-pulse">{t('eventReportUi.statusPending')}</span>}
                            </div>
                          </div>
                          {s.reponseSecretaire && (
                            <p className="text-[9px] bg-white/40 p-1.5 rounded italic opacity-75 border-l-2 border-encre-noire/15 mt-0.5">
                              <strong>{t('eventReportUi.secretaryReplyLabel')}</strong> &quot;{s.reponseSecretaire}&quot;
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </CordelCard>
          </div>
        )
      ) : null}

      {/* 3. Mode validation/attente relecture OU publié */}
      {reportStatus !== '' && reportStatus !== 'brouillon' && (
        <div className="flex flex-col gap-4">
          <div className="theme-inner-panel p-5 rounded-[6px_10px_5px_8px] bg-white/50 flex flex-col gap-4 shadow-sm">
            <div className="border-b border-dashed border-encre-noire/15 pb-2">
              <h4 className="text-sm font-black text-encre-noire tracking-wide">
                {t('eventReportUi.meetingReportHeader', { date: formatReportDate(event.date) })}
              </h4>
              <p className="text-[8px] uppercase tracking-wider font-extrabold text-cordel-wood mt-0.5">
                {t('eventReportUi.statusPrefix')} {reportStatus === 'publie' ? t('eventReportUi.statusValidatedPublished') : t('eventReportUi.statusDemocraticReview')}
              </p>

              {reportStatus === 'attente_relecture' && event.autoValidateAfter7Days && event.compteRenduAutoValidateAt && (
                <div className="mt-2 py-1.5 px-2.5 rounded bg-amber-50/90 border border-dashed border-amber-400 flex items-center justify-between flex-wrap gap-2 text-[10px] font-bold text-amber-950">
                  <span className="flex items-center gap-1.5">
                    <span>⏳</span>
                    <span>{t('eventReportUi.autoValidateScheduled', { date: formatReportDate(event.compteRenduAutoValidateAt) })}</span>
                  </span>
                  {Object.values(approvals).some((v) => v?.approved === false) && (
                    <span className="text-[8.5px] font-black uppercase text-red-700 bg-red-100 px-1.5 py-0.5 rounded border border-red-300">
                      ⚠️ {t('eventReportUi.autoValidateSuspended')}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4 text-xs">
              {localPoints.map((point) => (
                <div key={point.id} className="flex flex-col gap-1 pl-3 border-l-2 border-cordel-wood/30">
                  <h5 className="font-bold text-encre-noire">📌 {point.titre}</h5>
                  <p className="opacity-90 leading-relaxed font-medium whitespace-pre-wrap pl-2 italic">
                    {point.notesCR ? point.notesCR.trim() : t('eventReportUi.noNotesFallback')}
                  </p>

                  {reportStatus === 'attente_relecture' && (
                    <div className="mt-2 ml-2 flex flex-col gap-2">
                      {(() => {
                        const pointPropositions = (event.propositionsCR || []).filter((p) => p.pointId === point.id);
                        if (pointPropositions.length === 0) return null;
                        return (
                          <div className="flex flex-col gap-1.5 border-l-2 border-amber-300 pl-2">
                            {pointPropositions.map((prop) => (
                              <div key={prop.id} className="text-[10px] bg-amber-50/50 p-1.5 rounded border border-amber-100 flex flex-col">
                                <span className="font-bold text-encre-noire opacity-75">👤 {prop.userName}</span>
                                <span className="italic">{prop.texte}</span>
                              </div>
                            ))}
                          </div>
                        );
                      })()}

                      {isUserPresent && (
                        <div className="flex gap-2 items-center mt-1">
                          <input
                            type="text"
                            value={newPropositionText[point.id] || ''}
                            onChange={(e) => setNewPropositionText((prev) => ({ ...prev, [point.id]: e.target.value }))}
                            placeholder={t('eventReportUi.proposeChangePlaceholder')}
                            className="theme-input text-[10px] flex-1 py-1 bg-white/70"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddProposition(point.id)}
                            disabled={!newPropositionText[point.id]?.trim()}
                            className="text-[9px] font-bold uppercase tracking-wider bg-cordel-wood text-white px-2 py-1 rounded shadow-sm disabled:opacity-50 cursor-pointer"
                          >
                            💬 {t('eventReportUi.proposeBtn')}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {(presents.length > 0 || (event.invitesOuPublicCount || 0) > 0) && (
              <div className="border-t border-dashed border-encre-noire/10 pt-3 flex flex-wrap gap-1.5 items-center">
                <span className="text-[8px] uppercase font-black tracking-wider text-cordel-master-dark opacity-65">
                  {t('eventReportUi.presentsCountLabel', { count: presents.length + (event.invitesOuPublicCount || 0) })}
                </span>
                {presents.map((ins) => (
                  <span key={ins.userId} className="text-[9px] font-bold px-2 py-0.5 bg-neutral-200/60 rounded text-encre-noire">
                    👤 {ins.userName}
                  </span>
                ))}
                {(event.invitesOuPublicCount || 0) > 0 && (
                  <span className="text-[9px] font-bold px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded">
                    👥 {t('eventReportUi.guestsPublicCount', { count: event.invitesOuPublicCount })}
                  </span>
                )}
              </div>
            )}
          </div>

          {reportStatus === 'attente_relecture' && (
            <EventReportVoteSection
              event={event}
              isUserValidator={isUserValidator}
              isUserPresent={isUserPresent}
              isAdmin={isAdmin}
              isSaving={isSaving}
              userVote={userVote}
              comment={comment}
              setComment={setComment}
              showVoters={showVoters}
              setShowVoters={setShowVoters}
              approvals={approvals}
              totalValidators={totalValidators}
              approvedCount={approvedCount}
              rejectedCount={rejectedCount}
              pendingCount={pendingCount}
              validatorsApproved={validatorsApproved}
              validatorsRejected={validatorsRejected}
              validatorsPending={validatorsPending}
              formatDate={formatReportDate}
              onVote={handleVote}
              onResetMyVote={handleResetMyVote}
              onRevertToDraft={handleRevertToDraft}
              onPublishDefinitive={() => handlePublishDefinitive(localPoints, approvals)}
            />
          )}

          {reportStatus === 'publie' && (
            <div className="p-4 bg-green-50 border border-green-300 rounded text-center text-xs font-bold text-green-900 flex flex-col gap-3 items-center">
              <div>
                🎉 {t('eventReportUi.archivedVaralBanner')}
              </div>
              <CordelButton
                variant="vert"
                useExtremeBorder={true}
                onClick={handleDownloadPDF}
                className="text-xs font-extrabold uppercase px-4 py-2 flex items-center gap-1.5 shadow-sm"
              >
                📄 {t('eventReportUi.downloadOfficialPdfBtn')}
              </CordelButton>
            </div>
          )}
        </div>
      )}

      <ImportAgendaModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        groupId={event.groupId}
        onSelectTemplate={async (template) => {
          try {
            const formattedPoints = (template.points || []).map((p) => (
              typeof p === 'object' && p.titre
                ? p
                : { id: Date.now().toString() + Math.random().toString(36).substring(2, 5), titre: String(p), notesCR: '' }
            ));
            const { version } = mutateLocalPoints(formattedPoints);
            await persistImportedAgendaTemplate({ event, formattedPoints, reportStatus });
            markSavedIfCurrent(version);
            showNotice(t('eventReportUi.agendaImportedSuccess'), 'success');
          } catch (err) {
            console.error("Erreur lors de l'importation de l'ordre du jour :", err);
            showNotice(t('eventReportUi.agendaImportError'), 'error');
          }
        }}
      />
    </div>
  );
}
