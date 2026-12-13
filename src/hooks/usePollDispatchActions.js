import { useTranslation } from '../components/LanguageContext';
import {
  confirmSinglePupitrePollSlot,
  executeBatchPupitreDispatch,
  executeSingleWinningPollOption
} from '../utils/pollFunnelValidationUtils';
import {
  notifyInterestedMembersOnPupitreSlotValidated,
  notifyInterestedMembersOnBatchDispatch,
  notifyInterestedMembersOnSingleWinner
} from '../utils/pollNotificationUtils';
import { normalizeWorkshopPolicy } from '../utils/workshopSanctuaryUtils';
import { notifyWorkshopReconfirmMembersGrouped } from '../utils/workshopSanctuaryNotifications';

/**
 * Hook personnalisé gérant les actions de validation de sondage via `manageEventPoll` (RBAC Piste A),
 * les notifications automatiques In-App + Push FCM et les retours non bloquants (`onToast`).
 */
export default function usePollDispatchActions({
  event,
  pollEvents = [],
  openPollEvents = [],
  allUsersMap = {},
  pupitresList = [],
  linkedInstruments = [],
  defaultWorkshopPolicy = 'reconfirm',
  canManagePoll,
  isSuperAdminOrMestre = false,
  isProcessing = false,
  setIsProcessing,
  confirm,
  formatDate,
  onToast
}) {
  const { t } = useTranslation();
  const canManage = canManagePoll !== undefined ? Boolean(canManagePoll) : Boolean(isSuperAdminOrMestre);
  const groupId = event?.groupId || pollEvents[0]?.groupId;
  const emitToast = (msg) => {
    if (typeof onToast === 'function' && msg) onToast(msg);
  };

  // Validation définitive du créneau gagnant unique (mode single_winner)
  const handleConfirmWinningOption = async (winningOptionEvent = event) => {
    if (!canManage || isProcessing) return;
    const dateFormatted = formatDate(winningOptionEvent.date);
    const isOk = await confirm({
      title: t('pollActions.confirmSingleTitle'),
      message: t('pollActions.confirmSingleMessage', { date: dateFormatted }),
      confirmText: t('pollActions.confirmSingleBtn'),
      cancelText: t('common.cancel'),
      variant: 'vert'
    });
    if (!isOk) return;

    setIsProcessing(true);
    try {
      await executeSingleWinningPollOption({ winningOptionEvent, allUsersMap, groupId });
      await notifyInterestedMembersOnSingleWinner({ groupId, winningOptionEvent, formattedDate: dateFormatted });
      emitToast(t('pollActions.singleWinnerSuccess', { date: dateFormatted }));
    } catch (err) {
      console.error('usePollDispatchActions - Erreur confirmation option :', err);
      emitToast(t('pollActions.singleWinnerError'));
    } finally {
      setIsProcessing(false);
    }
  };

  // Validation unitaire d'un seul créneau pour un pupitre ("En entonnoir")
  const handleConfirmSinglePupitreSlot = async (pupitre, targetEventId, allowLatecomers, matrix, rawPolicy) => {
    if (!canManage || isProcessing) return;
    const targetEv = openPollEvents.find((ev) => ev.id === targetEventId);
    if (!targetEv) return;

    const cleanPolicy = normalizeWorkshopPolicy(rawPolicy || defaultWorkshopPolicy);
    const dateLabel = formatDate(targetEv.date);
    const cell = matrix?.[targetEventId]?.[pupitre] || {};
    const policyHint = cleanPolicy === 'strict'
      ? t('pollActions.singlePupitrePolicyStrict', { pupitre })
      : t('pollActions.singlePupitrePolicyReconfirm');
    const latecomersHint = allowLatecomers ? t('pollActions.singlePupitreLatecomersHint') : '';

    const isOk = await confirm({
      title: t('pollActions.confirmSinglePupitreTitle', { pupitre }),
      message: `${t('pollActions.confirmSinglePupitreMessage', { pupitre, date: dateLabel, count: cell.count || 0 })}${policyHint}${latecomersHint}`,
      confirmText: t('pollActions.confirmSinglePupitreBtn', { pupitre }),
      cancelText: t('common.cancel'),
      variant: 'vert'
    });
    if (!isOk) return;

    setIsProcessing(true);
    try {
      const { finalTitre, reconfirmRecipients = [], mergedAssigned = [pupitre] } = await confirmSinglePupitrePollSlot({
        pupitre,
        targetEventId,
        allowLatecomers,
        otherPupitresPolicy: cleanPolicy,
        matrix,
        pollOptions: pollEvents,
        event,
        allUsersMap,
        pupitresList,
        linkedInstruments
      });
      await notifyInterestedMembersOnPupitreSlotValidated({
        groupId,
        targetEventId,
        validatedEventTitle: finalTitre || `${event?.titre || t('pollMatrix.defaultWorkshopTitle')} — ${pupitre}`,
        formattedDate: dateLabel,
        pupitreLabel: pupitre,
        availableMembers: cell.availableMembers || [],
        unansweredMembers: cell.unansweredMembers || [],
        allowLatecomers
      });
      if (cleanPolicy === 'reconfirm' && reconfirmRecipients.length > 0) {
        await notifyWorkshopReconfirmMembersGrouped({
          groupId,
          slots: [
            {
              eventId: targetEventId,
              formattedDate: dateLabel,
              pupitreLabel: mergedAssigned.join(' & '),
              recipientIds: reconfirmRecipients.map((r) => r.uid)
            }
          ]
        });
      }
      emitToast(t('pollActions.singlePupitreSuccess', { pupitre, date: dateLabel }));
    } catch (err) {
      console.error('usePollDispatchActions - Erreur validation unitaire pupitre :', err);
      emitToast(t('pollActions.singlePupitreError'));
    } finally {
      setIsProcessing(false);
    }
  };

  // Validation groupée par pupitre (mode pupitre_dispatch) via `manageEventPoll` + Push anti-spam
  const handleConfirmPupitreDispatch = async (allocation, matrix, targetPupitres, allowLatecomers = true, rawPolicy) => {
    if (!canManage || isProcessing) return;
    const cleanPolicy = normalizeWorkshopPolicy(rawPolicy || defaultWorkshopPolicy);
    const baseTitre = String(event?.titre || t('pollMatrix.defaultWorkshopTitle')).split(' — ')[0].trim();
    const summaryLines = [];
    openPollEvents.forEach((ev) => {
      const assigned = (targetPupitres || []).filter((p) => allocation[p] === ev.id);
      if (assigned.length > 0) {
        const count = assigned.reduce((s, p) => s + (matrix?.[ev.id]?.[p]?.count || 0), 0);
        summaryLines.push(
          t('pollActions.batchSummaryLine', {
            date: formatDate(ev.date),
            pupitres: assigned.join(' & '),
            count
          })
        );
      }
    });

    const policyLine = cleanPolicy === 'strict'
      ? t('pollActions.batchPolicyStrict')
      : t('pollActions.batchPolicyReconfirm');
    const isOk = await confirm({
      title: t('pollActions.confirmBatchTitle'),
      message: t('pollActions.confirmBatchMessage', {
        summary: summaryLines.join('\n'),
        policyLine
      }),
      confirmText: t('pollActions.confirmBatchBtn'),
      cancelText: t('common.cancel'),
      variant: 'vert'
    });
    if (!isOk) return;

    setIsProcessing(true);
    try {
      const { reconfirmSlots = [] } = await executeBatchPupitreDispatch({
        pollEvents: openPollEvents,
        allocation,
        matrix,
        targetPupitres,
        allowLatecomers,
        otherPupitresPolicy: cleanPolicy,
        baseTitre,
        allUsersMap,
        pupitresList,
        linkedInstruments
      });
      await notifyInterestedMembersOnBatchDispatch({
        groupId,
        pollEvents: openPollEvents,
        allocation,
        matrix,
        targetPupitres,
        allowLatecomers,
        baseTitre,
        formatDate
      });
      if (cleanPolicy === 'reconfirm' && reconfirmSlots.length > 0) {
        await notifyWorkshopReconfirmMembersGrouped({
          groupId,
          slots: reconfirmSlots.map((s) => ({
            ...s,
            formattedDate: formatDate ? formatDate(s.rawDate) : s.rawDate
          }))
        });
      }
      emitToast(t('pollActions.batchDispatchSuccess'));
    } catch (err) {
      console.error('usePollDispatchActions - Erreur validation répartition pupitres :', err);
      emitToast(t('pollActions.batchDispatchError'));
    } finally {
      setIsProcessing(false);
    }
  };

  return { handleConfirmWinningOption, handleConfirmSinglePupitreSlot, handleConfirmPupitreDispatch };
}
