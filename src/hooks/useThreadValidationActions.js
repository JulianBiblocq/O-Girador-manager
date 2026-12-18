/**
 * Hook métier encapsulant les actions de revue, d'auto-validation opportuniste,
 * de copie, téléchargement multi-photos et réouverture dans le Studio Social
 * pour `ThreadValidationCard.jsx`.
 */

import { useState, useEffect, useRef } from 'react';
import { downloadStudioVisual } from '../utils/studioSocialExportUtils';
import {
  reviewStudioValidation,
  autoValidateStudioPublication
} from '../services/commsStudioVitrineService';

/** Gère les effets et gestionnaires d'actions de la carte de validation Porte-Voix. */
export function useThreadValidationActions({
  thread,
  validationData,
  effectiveGroupId,
  mediaUrls,
  publicationTexte,
  confirm,
  notify,
  onNavigateToView,
  onClose,
  t
}) {
  const [submittingAction, setSubmittingAction] = useState(false);
  const [isRetoucheModalOpen, setIsRetoucheModalOpen] = useState(false);
  const [retoucheNote, setRetoucheNote] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);
  const autoTriggerGuardRef = useRef('');

  const statut = validationData?.statut || 'en_attente';
  const eventId = validationData?.eventId || null;

  // Auto-validation opportuniste à l'affichage si l'échéance est dépassée
  useEffect(() => {
    if (!thread?.id || !effectiveGroupId || statut !== 'en_attente' || !validationData?.autoValidateAt) return;
    const deadlineMs = Date.parse(validationData.autoValidateAt);
    if (!Number.isFinite(deadlineMs) || Date.now() < deadlineMs) return;
    const guardKey = `${thread.id}:${validationData.autoValidateAt}`;
    if (autoTriggerGuardRef.current === guardKey) return;
    autoTriggerGuardRef.current = guardKey;
    autoValidateStudioPublication({ groupId: effectiveGroupId, threadId: thread.id })
      .catch((err) => console.warn('ThreadValidationCard - Auto-validation opportuniste :', err));
  }, [thread?.id, effectiveGroupId, statut, validationData?.autoValidateAt]);

  const handleCopyText = async () => {
    if (!publicationTexte) return;
    try {
      await navigator.clipboard.writeText(publicationTexte);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2500);
    } catch (err) {
      console.error('ThreadValidationCard - Erreur copie texte :', err);
    }
  };

  const handleDownloadPhotos = () => {
    if (mediaUrls.length === 0) return;
    downloadStudioVisual({
      activeTab: 'instagram',
      mediaList: mediaUrls.map((url) => ({ url })),
      title: validationData?.eventTitre || thread?.titre || 'publication',
      onSuccess: (count) => notify(t('studioSocial.downloadPhotosSuccess', { count }), 'success'),
      onError: () => notify(t('studio.communication.erreurDeTelechargementVousPouvez'), 'error')
    });
  };

  const handleOpenInStudio = () => {
    if (typeof onNavigateToView === 'function') {
      onNavigateToView('studio-social', { eventId: eventId || undefined, threadId: thread?.id });
    }
    if (typeof onClose === 'function') onClose();
  };

  const runDecision = async (decision, note = '') => {
    if (submittingAction || !thread?.id) return;
    setSubmittingAction(true);
    try {
      const res = await reviewStudioValidation({ groupId: effectiveGroupId, threadId: thread.id, decision, note });
      if (decision === 'request_retouche') {
        setIsRetoucheModalOpen(false);
        setRetoucheNote('');
        notify(t('commsUi.validationRetoucheToast'), 'success');
      } else if (res?.approved || res?.statut === 'approuve') {
        notify(t('commsUi.validationApprovedToast'), 'success');
      } else {
        notify(t('commsUi.validationPeerRecordedToast'), 'success');
      }
    } catch (err) {
      console.error('ThreadValidationCard - Erreur revue :', err);
      notify(t('commsUi.validationErrApprove', { error: err?.message || err }), 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleForceApprove = async () => {
    const ok = await confirm({
      title: t('commsUi.validationForceTitle'),
      message: t('commsUi.validationForceConfirm'),
      confirmText: t('commsUi.validationForceBtn'),
      cancelText: t('common.cancel'),
      variant: 'warning'
    });
    if (ok) await runDecision('force_approve');
  };

  const handleConfirmRetouche = async (e) => {
    e.preventDefault();
    if (retoucheNote.trim()) await runDecision('request_retouche', retoucheNote.trim());
  };

  return {
    submittingAction,
    isRetoucheModalOpen,
    setIsRetoucheModalOpen,
    retoucheNote,
    setRetoucheNote,
    copySuccess,
    handleCopyText,
    handleDownloadPhotos,
    handleOpenInStudio,
    runDecision,
    handleForceApprove,
    handleConfirmRetouche
  };
}
