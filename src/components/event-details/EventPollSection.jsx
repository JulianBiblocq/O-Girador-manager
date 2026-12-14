import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import useConfirm from '../../hooks/useConfirm';
import { useTranslation } from '../LanguageContext';
import PollPupitreDispatchPanel from './PollPupitreDispatchPanel';
import EventPollOptionCard from './EventPollOptionCard';
import { evaluatePollVoteEligibility, submitPollVote } from '../../utils/pollVoteUtils';
import useEventPollData from '../../hooks/useEventPollData';
import usePollDispatchActions from '../../hooks/usePollDispatchActions';
import { checkAndNotifyFullPupitreParticipation } from '../../utils/pollPupitreAlertUtils';
import ReunionPrivacyBadge from '../agenda/ReunionPrivacyBadge';

/** Section de sondage multi-dates et répartition par pupitre (RBAC Piste A, toasts non bloquants, FR | PT-BR). */
export default function EventPollSection({
  event,
  user,
  profileData,
  onNavigateToEventId,
  onDeletePoll,
  allUsers: propAllUsers,
  pupitresList = [],
  linkedInstruments = [],
  workshopPollOtherPupitresPolicy = 'reconfirm',
  effectiveUserTags = [],
  tagsDisponibles = [],
  canManagePoll = false,
  onToast = null,
  universeId = 'maracatu'
}) {
  const { t, lang } = useTranslation();
  const { confirm } = useConfirm();
  const [isProcessing, setIsProcessing] = useState(false);
  const [localToast, setLocalToast] = useState('');
  const localToastTimerRef = useRef(null);

  useEffect(() => () => {
    if (localToastTimerRef.current) clearTimeout(localToastTimerRef.current);
  }, []);

  const emitToast = useCallback((message) => {
    if (!message) return;
    if (typeof onToast === 'function') {
      onToast(message);
      return;
    }
    if (localToastTimerRef.current) clearTimeout(localToastTimerRef.current);
    setLocalToast(message);
    localToastTimerRef.current = setTimeout(() => setLocalToast(''), 4000);
  }, [onToast]);

  const {
    pollEvents,
    loading,
    effectiveUsers,
    allUsersMap,
    isPupitreDispatch,
    openPollEvents,
    validatedHistory,
    effectiveTargetPupitres
  } = useEventPollData({
    event,
    propAllUsers,
    pupitresList,
    defaultMemberLabel: t('pollSection.defaultMember')
  });

  const { eligible, message: restrictionMessage } = useMemo(
    () =>
      evaluatePollVoteEligibility({
        event,
        profileData,
        effectiveUserTags,
        tagsDisponibles,
        effectiveTargetPupitres,
        isPupitreDispatch,
        linkedInstruments,
        t
      }),
    [event, profileData, effectiveUserTags, tagsDisponibles, effectiveTargetPupitres, isPupitreDispatch, linkedInstruments, t]
  );

  const formatDate = useCallback((dateStr) => {
    if (!dateStr) return t('pollSection.unspecifiedDate');
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const localeCode = lang === 'pt' ? 'pt-BR' : 'fr-FR';
    const formatted = d.toLocaleDateString(localeCode, { weekday: 'short', day: '2-digit', month: 'short' });
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return t('pollSection.dateAtTime', { date: formatted, hours, minutes });
  }, [lang, t]);

  const handleVote = async (optionEvent, choice) => {
    if (!user?.uid || !eligible || isProcessing || !optionEvent?.id) return;
    try {
      const result = await submitPollVote({ optionEvent, user, profileData, choice });
      if (result?.nextVote === 'dispo' || result?.nextVote === 'indispo') {
        await checkAndNotifyFullPupitreParticipation({
          pollOptions: openPollEvents,
          event,
          voterUid: user.uid,
          updatedOptionId: optionEvent.id,
          updatedVotesForOption: result.updatedVotes,
          effectiveAllUsers: effectiveUsers,
          pupitresList: effectiveTargetPupitres,
          linkedInstruments,
          formatDate
        });
      }
    } catch (err) {
      console.error('EventPollSection - Erreur update votes :', err);
      emitToast(t('pollSection.voteError', { detail: err?.code || err?.message || t('pollSection.unknownError') }));
    }
  };

  const { handleConfirmWinningOption, handleConfirmSinglePupitreSlot, handleConfirmPupitreDispatch } = usePollDispatchActions({
    event,
    pollEvents,
    openPollEvents,
    allUsersMap,
    pupitresList,
    linkedInstruments,
    defaultWorkshopPolicy: workshopPollOtherPupitresPolicy,
    canManagePoll,
    isProcessing,
    setIsProcessing,
    confirm,
    formatDate,
    onToast: emitToast
  });

  if (!event?.isPoll && event?.status !== 'sondage') return null;

  return (
    <CordelCard
      variant="ocre"
      useExtremeBorder={true}
      className="p-4 mb-4 bg-amber-50/80 dark:bg-amber-950/30 border-dashed border-amber-600/40 select-none flex flex-col gap-3"
    >
      <div className="flex justify-between items-center flex-wrap gap-2 pb-2 border-b border-dashed border-amber-600/30">
        <div className="flex items-center gap-2">
          <span className="text-xl animate-pulse">{isPupitreDispatch ? '🥁' : '📊'}</span>
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-encre-noire bg-cordel-bg-light border border-encre-noire/35 px-2.5 py-0.5 rounded-[4px_6px_3px_5px] inline-block shadow-2xs">
              {isPupitreDispatch ? t('pollSection.titlePupitreDispatch') : t('pollSection.titleSingleWinner')}
            </h3>
            <p className="text-[10px] font-bold text-encre-noire mt-1">
              {t('pollSection.currentSlotPrefix')}{' '}
              <strong className="text-encre-noire font-black underline decoration-encre-noire/40">
                {t('pollSection.optionOfTotal', { index: event.optionIndex || 1, total: event.totalOptions || pollEvents.length || 1 })}
              </strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {event?.type === 'reunion' && <ReunionPrivacyBadge event={event} tagsDisponibles={tagsDisponibles} />}
          {event.pollRestrictionType && event.pollRestrictionType !== 'aucun' && event?.type !== 'reunion' && (
            <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] px-2 py-0.5">
              {event.pollRestrictionType === 'tag'
                ? t('pollSection.badgeTag', { target: event.pollTarget })
                : t('pollSection.badgePupitre', { target: event.pollTarget })}
            </span>
          )}
          {onDeletePoll && (
            <button
              type="button"
              onClick={onDeletePoll}
              disabled={isProcessing}
              title={t('pollSection.deletePollTitle')}
              className="text-[9.5px] font-black uppercase px-2.5 py-1 rounded bg-cordel-wood text-white border border-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716] hover:brightness-110 cursor-pointer flex items-center gap-1"
            >
              {t('pollSection.deletePollBtn')}
            </button>
          )}
        </div>
      </div>

      {localToast && (
        <div className="p-2 rounded border border-encre-noire/30 bg-cordel-bg text-center text-xs font-bold text-encre-noire">
          {localToast}
        </div>
      )}

      {restrictionMessage && (
        <div className="p-2.5 bg-amber-200/50 dark:bg-amber-900/40 border border-amber-500/30 rounded text-center text-xs font-bold text-amber-900 dark:text-amber-200">
          {restrictionMessage}
        </div>
      )}

      {canManagePoll && !isPupitreDispatch && (
        <div className="p-3.5 bg-emerald-100/90 dark:bg-emerald-950/50 border-2 border-emerald-700/60 rounded-lg flex flex-col sm:flex-row items-center justify-between gap-3 shadow-[2px_2px_0px_0px_#181716] my-1 select-none">
          <div className="flex flex-col text-left">
            <span className="text-xs font-black uppercase text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <span>🌟</span> {t('pollSection.officialCloseTitle')}
            </span>
            <span className="text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-300/80">
              {t('pollSection.officialCloseDesc', { date: formatDate(event.date) })}
            </span>
          </div>
          <CordelButton
            variant="vert"
            useExtremeBorder={true}
            onClick={() => handleConfirmWinningOption(event)}
            disabled={isProcessing}
            className="text-xs font-black uppercase py-2.5 px-4 whitespace-nowrap w-full sm:w-auto shadow-md"
            title={t('pollSection.validateDateTooltip')}
          >
            {isProcessing ? t('pollSection.validatingBtn') : t('pollSection.validateDateBtn')}
          </CordelButton>
        </div>
      )}

      {validatedHistory.length > 0 && (
        <div className="p-2.5 bg-emerald-100/90 dark:bg-emerald-950/40 border border-emerald-600/50 rounded flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-black uppercase text-[var(--color-cordel-vert)]">
            {t('pollSection.alreadyFixedLabel')}
          </span>
          {validatedHistory.map((item) => (
            <button
              key={item.pupitre}
              type="button"
              onClick={() => item.eventId && onNavigateToEventId && onNavigateToEventId(item.eventId)}
              className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-white border border-emerald-600/40 text-encre-noire hover:bg-emerald-50 cursor-pointer"
            >
              {item.pupitre} ➔ {formatDate(item.date)}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2.5 mt-1">
        {loading ? (
          <p className="text-[10px] italic text-center opacity-60">{t('pollSection.loadingSlots')}</p>
        ) : (
          openPollEvents.map((optionEv) => (
            <EventPollOptionCard
              key={optionEv.id}
              optionEv={optionEv}
              currentEventId={event.id}
              userUid={user?.uid}
              allUsersMap={allUsersMap}
              eligible={eligible}
              canManagePoll={canManagePoll}
              isPupitreDispatch={isPupitreDispatch}
              isProcessing={isProcessing}
              formatDate={formatDate}
              onNavigateToEventId={onNavigateToEventId}
              onVote={handleVote}
              onConfirmWinningOption={handleConfirmWinningOption}
            />
          ))
        )}
      </div>

      {!loading && isPupitreDispatch && (
        <PollPupitreDispatchPanel
          pollEvents={openPollEvents}
          allUsers={effectiveUsers}
          targetPupitres={effectiveTargetPupitres}
          pupitresList={pupitresList}
          linkedInstruments={linkedInstruments}
          universeId={universeId}
          workshopPollOtherPupitresPolicy={workshopPollOtherPupitresPolicy}
          canManagePoll={canManagePoll}
          isProcessing={isProcessing}
          formatDate={formatDate}
          onConfirmSinglePupitre={handleConfirmSinglePupitreSlot}
          onConfirmDispatch={handleConfirmPupitreDispatch}
        />
      )}
    </CordelCard>
  );
}
