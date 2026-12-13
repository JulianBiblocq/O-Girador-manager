import { useCallback, useState } from 'react';
import { doc, runTransaction } from 'firebase/firestore';
import { db } from '../firebase';
import { isBlockedByOnboardingSas } from '../utils/lot6PoleAccessUtils';
import { useTranslation } from '../components/LanguageContext';
import { useAgendaToast } from './useAgendaToast';
import {
  buildPollVotePatch,
  buildPollEditPatch,
  buildNewPollReplyEntry
} from '../utils/forumPollTransactionHelper';

/**
 * Hook personnalisé usePoll : création, vote et édition atomiques via `runTransaction` Firestore.
 * Bloque proprement toute écriture/vote pour un profil encore dans le sas d'onboarding (`isNew`),
 * et remonte les erreurs/retours via toast Cordel non bloquant (`onNotify` ou état `toast` interne).
 */
export default function usePoll(threadId, userId, profileData = null, options = {}) {
  const { onNotify = null } = options || {};
  const { t } = useTranslation();
  const { toast, showToast, clearToast } = useAgendaToast();
  const [votingPollId, setVotingPollId] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [creatingPoll, setCreatingPoll] = useState(false);
  const isSasBlocked = Boolean(profileData) && isBlockedByOnboardingSas(profileData);

  const notify = useCallback((message, tone = 'error') => {
    if (!message) return;
    if (typeof onNotify === 'function') onNotify(message, tone);
    else showToast(message, tone);
  }, [onNotify, showToast]);

  const resolveErrorMessage = useCallback((err, fallbackKey) => {
    if (err?.code === 'POLL_CLOSED') return t('commsUi.pollClosedErr');
    if (err?.code === 'THREAD_NOT_FOUND') return t('commsUi.errThreadNotFound');
    return err?.message || t(fallbackKey);
  }, [t]);

  const handleVote = useCallback(async ({ pollId, optionId, allowMultipleChoices }) => {
    if (isSasBlocked || !threadId || !userId || !pollId || !optionId) return false;
    setVotingPollId(pollId);

    try {
      const threadRef = doc(db, 'forum', threadId);
      await runTransaction(db, async (transaction) => {
        const threadSnap = await transaction.get(threadRef);
        if (!threadSnap.exists()) {
          const err = new Error(t('commsUi.errThreadNotFound'));
          err.code = 'THREAD_NOT_FOUND';
          throw err;
        }
        const patch = buildPollVotePatch(threadSnap.data(), {
          pollId,
          optionId,
          userId,
          allowMultipleChoices
        });
        if (patch) transaction.update(threadRef, patch);
      });
      return true;
    } catch (err) {
      console.error("usePoll - Erreur lors de l'enregistrement du vote :", err);
      notify(resolveErrorMessage(err, 'commsUi.pollVoteErr'), 'error');
      return false;
    } finally {
      setVotingPollId(null);
    }
  }, [isSasBlocked, notify, resolveErrorMessage, t, threadId, userId]);

  /** Édition d'un sondage existant avec préservation des votes via transaction */
  const handleEditPoll = useCallback(async ({ pollId, question, options: pollOpts, isClosed, allowMultipleChoices }) => {
    if (isSasBlocked || !threadId || !pollId) return false;
    setSavingEdit(true);

    try {
      const threadRef = doc(db, 'forum', threadId);
      await runTransaction(db, async (transaction) => {
        const threadSnap = await transaction.get(threadRef);
        if (!threadSnap.exists()) {
          const err = new Error(t('commsUi.errThreadNotFound'));
          err.code = 'THREAD_NOT_FOUND';
          throw err;
        }
        const patch = buildPollEditPatch(threadSnap.data(), {
          pollId,
          question,
          options: pollOpts,
          isClosed,
          allowMultipleChoices
        });
        if (patch) transaction.update(threadRef, patch);
      });
      return true;
    } catch (err) {
      console.error("usePoll - Erreur lors de l'édition du sondage :", err);
      notify(resolveErrorMessage(err, 'commsUi.pollEditErr'), 'error');
      return false;
    } finally {
      setSavingEdit(false);
    }
  }, [isSasBlocked, notify, resolveErrorMessage, t, threadId]);

  /** Création d'un nouveau sondage dans le fil des messages de la discussion */
  const handleCreatePoll = useCallback(async ({ question, options: pollOpts, allowMultipleChoices, user, profileData: callerProfile }) => {
    const effectiveProfile = callerProfile || profileData;
    if (isSasBlocked || (effectiveProfile && isBlockedByOnboardingSas(effectiveProfile))) return false;
    if (!threadId || !question?.trim()) return false;
    const validOpts = (pollOpts || []).filter((o) => typeof o === 'string' && o.trim() !== '');
    if (validOpts.length < 2) {
      notify(t('commsUi.pollMinOptionsErr'), 'warning');
      return false;
    }

    setCreatingPoll(true);
    try {
      const threadRef = doc(db, 'forum', threadId);
      const pollMessage = buildNewPollReplyEntry({
        question,
        validOptions: validOpts,
        allowMultipleChoices,
        user,
        userId,
        effectiveProfile,
        memberFallback: t('commsUi.roleMember')
      });

      await runTransaction(db, async (transaction) => {
        const threadSnap = await transaction.get(threadRef);
        if (!threadSnap.exists()) {
          const err = new Error(t('commsUi.errThreadNotFound'));
          err.code = 'THREAD_NOT_FOUND';
          throw err;
        }
        const data = threadSnap.data();
        const reponses = Array.isArray(data.reponses) ? [...data.reponses, pollMessage] : [pollMessage];
        transaction.update(threadRef, {
          reponses,
          nbReponses: reponses.length,
          derniereReponse: new Date().toISOString()
        });
      });

      notify(t('commsUi.pollCreatedSuccess'), 'success');
      return true;
    } catch (err) {
      console.error('usePoll - Erreur création nouveau sondage :', err);
      notify(resolveErrorMessage(err, 'commsUi.pollCreateErr'), 'error');
      return false;
    } finally {
      setCreatingPoll(false);
    }
  }, [isSasBlocked, notify, profileData, resolveErrorMessage, t, threadId, userId]);

  return {
    handleVote,
    handleEditPoll,
    handleCreatePoll,
    votingPollId,
    savingEdit,
    creatingPoll,
    toast,
    clearToast
  };
}
