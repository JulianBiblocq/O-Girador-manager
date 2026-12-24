import { useState, useCallback } from 'react';
import { db } from '../firebase';
import { getLinkedEventForGig } from '../services/gigAgendaSyncService';
import { isGigConfirmedStatus } from '../utils/diffusionUtils';
import { getTodayIsoDate, isPastIsoDate } from '../utils/gigPaymentDateUtils';
import { toIsoDateString } from '../utils/treasuryMathUtils';

/**
 * Intercepte la bascule d'un dossier Diffusion vers un statut confirmé (`4_contrat`, `5_facture`, `6_paye`)
 * lorsqu'un événement Agenda futur est lié et n'a pas encore notifié la troupe.
 */
export function useGigConfirmNotifyPrompt({ groupId, locale = 'fr' }) {
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [submittingConfirm, setSubmittingConfirm] = useState(false);

  /**
   * Vérifie s'il faut afficher la modale de confirmation avec case « Prévenir la troupe ».
   * Retourne `true` si la modale a été ouverte (l'action doit attendre la validation).
   */
  const checkAndPromptConfirm = useCallback(async ({ gig, nextStatus, onProceed }) => {
    if (!gig?.id || isGigConfirmedStatus(gig.status) || !isGigConfirmedStatus(nextStatus)) {
      return false;
    }

    const effectiveGroupId = String(gig.groupId || groupId || '').trim();
    const linked = await getLinkedEventForGig(db, { gig, groupId: effectiveGroupId });
    if (!linked?.eventId || linked.eventData?.troupeConfirmNotified === true) {
      return false;
    }

    const dateIso = toIsoDateString(linked.eventData?.date || gig.date);
    if (isPastIsoDate(dateIso, getTodayIsoDate())) {
      return false;
    }

    setPendingConfirm({
      gig,
      nextStatus,
      event: { id: linked.eventId, ...linked.eventData },
      onProceed
    });
    return true;
  }, [groupId]);

  const confirmPending = useCallback(async ({ notifyTroupe }) => {
    if (!pendingConfirm || submittingConfirm) return;
    setSubmittingConfirm(true);
    try {
      await pendingConfirm.onProceed({ notifyTroupe: Boolean(notifyTroupe), locale });
      setPendingConfirm(null);
    } finally {
      setSubmittingConfirm(false);
    }
  }, [pendingConfirm, submittingConfirm, locale]);

  const cancelPending = useCallback(() => {
    if (submittingConfirm) return;
    setPendingConfirm(null);
  }, [submittingConfirm]);

  return {
    pendingConfirm,
    submittingConfirm,
    checkAndPromptConfirm,
    confirmPending,
    cancelPending
  };
}
