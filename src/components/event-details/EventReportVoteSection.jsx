import React, { useState } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import EventReportVotersDetails from './EventReportVotersDetails';

/**
 * Sous-composant EventReportVoteSection
 * Gère l'encart de vote d'approbation par le collège des validateurs désignés,
 * l'état des votes et les actions d'administration lors de la phase 'attente_relecture'.
 */
export default function EventReportVoteSection({
  event,
  isUserValidator,
  isUserPresent,
  isAdmin,
  isSaving,
  userVote,
  comment,
  setComment,
  showVoters,
  setShowVoters,
  approvals,
  totalValidators,
  approvedCount,
  rejectedCount,
  pendingCount,
  validatorsApproved,
  validatorsRejected,
  validatorsPending,
  formatDate,
  onVote,
  onResetMyVote,
  onRevertToDraft,
  onPublishDefinitive
}) {
  const { t } = useTranslation();
  const [commentError, setCommentError] = useState('');

  const handleRequestChange = () => {
    if (!comment.trim()) return setCommentError(t('lot2.reportVote.commentRequiredError'));
    setCommentError('');
    onVote(false, comment);
  };

  return (
    <div className="flex flex-col gap-3">
      {isUserValidator ? (
        <CordelCard variant="default" useExtremeBorder={true} className="p-5 border-2 border-cordel-wood bg-cordel-bg-light shadow-md">
          <h4 className="text-xs font-extrabold uppercase text-cordel-wood tracking-wider mb-2.5 flex items-center gap-1.5">
            🗳️ {t('lot2.reportVote.cardTitle')}
          </h4>

          {event.autoValidateAfter7Days && event.compteRenduAutoValidateAt && (
            <div className="mb-2.5 p-1.5 rounded bg-amber-50 text-[10px] text-amber-900 border border-amber-300 font-semibold flex items-center gap-1.5">
              <span>⏳</span>
              <span>{t('lot2.reportVote.autoValidateNotice', { date: formatDate(event.compteRenduAutoValidateAt) })}</span>
            </div>
          )}

          {userVote ? (
            <div className="flex flex-col gap-2.5">
              <p className="text-xs font-semibold leading-relaxed text-encre-noire">
                {t('lot2.reportVote.youVoted')}{' '}
                {userVote.approved ? (
                  <span className="text-green-700 font-extrabold">✅ {t('lot2.reportVote.approvedBadge')}</span>
                ) : (
                  <span className="text-red-700 font-extrabold">❌ {t('lot2.reportVote.rejectedBadge')}</span>
                )}
                {userVote.commentaire && (
                  <span className="block mt-1 pl-3 border-l-2 border-dashed border-red-500 italic text-[11px] opacity-75">
                    &quot;{userVote.commentaire}&quot;
                  </span>
                )}
              </p>
              <div className="flex">
                <button type="button" onClick={onResetMyVote} className="text-[9px] font-black uppercase tracking-wider text-blue-700 hover:underline bg-transparent border-0 cursor-pointer">
                  ✏️ {t('lot2.reportVote.editMyVote')}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-[11px] leading-relaxed opacity-85">{t('lot2.reportVote.validatorPrompt')}</p>
              <div className="flex flex-col gap-1">
                <label className="text-[8px] uppercase font-bold tracking-wider opacity-65">{t('lot2.reportVote.commentLabel')}</label>
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    if (commentError) setCommentError('');
                  }}
                  placeholder={t('lot2.reportVote.commentPlaceholder')}
                  className="theme-input text-xs w-full py-1.5 bg-white"
                />
                {commentError && (
                  <span className="text-[10px] font-bold text-[var(--color-cordel-rouge)]">⚠️ {commentError}</span>
                )}
              </div>
              <div className="flex gap-2">
                <CordelButton variant="vert" onClick={() => onVote(true)} className="text-xs py-2 px-3 flex-1 font-bold">
                  ✅ {t('lot2.reportVote.btnApprove')}
                </CordelButton>
                <CordelButton variant="rouge" onClick={handleRequestChange} className="text-xs py-2 px-3 flex-1 font-bold">
                  ❌ {t('lot2.reportVote.btnRequestChange')}
                </CordelButton>
              </div>
            </div>
          )}
        </CordelCard>
      ) : isUserPresent ? (
        <div className="p-4 bg-amber-50/80 border border-dashed border-amber-400 rounded text-amber-900 text-xs font-medium flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">⏳</span>
            <div>
              <p className="font-bold text-amber-950">
                {t('lot2.reportVote.presentPendingTitle', { approved: approvedCount, total: totalValidators })}
              </p>
              <p className="text-[10.5px] opacity-80 mt-0.5">{t('lot2.reportVote.presentPendingDesc')}</p>
            </div>
          </div>
          <span className="theme-stamp-badge text-[8px] font-black uppercase tracking-wider bg-white/70 text-amber-800 border-amber-300">
            👀 {t('lot2.reportVote.restrictedBadge')}
          </span>
        </div>
      ) : (
        <div className="p-3 bg-neutral-100 text-neutral-600 rounded text-center text-[10px] italic">
          🔒 {t('lot2.reportVote.notValidatorNotice')}
        </div>
      )}

      <div className="theme-inner-panel p-3.5 rounded-[4px_6px_3px_5px] flex flex-col gap-2">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <span className="text-[8px] uppercase font-black tracking-wider text-cordel-master-dark opacity-65">
            {t('lot2.reportVote.votesStatusTitle', { voted: approvedCount + rejectedCount, total: totalValidators })}
          </span>
          {event.compteRenduValidationMode && (
            <span className="text-[8px] uppercase font-extrabold px-1.5 py-0.5 rounded bg-stone-100 text-stone-700 border border-stone-300">
              {t('lot2.reportVote.collegeLabel')}{' '}
              {event.compteRenduValidationMode === 'present_by_tags' ? `🏷️ ${t('lot2.reportVote.collegeByTags')}` : event.compteRenduValidationMode === 'custom_users' ? `👤 ${t('lot2.reportVote.collegeCustom')}` : `👥 ${t('lot2.reportVote.collegeAllPresents')}`}
            </span>
          )}
        </div>

        <div className="flex gap-4 text-xs font-semibold flex-wrap">
          <div className="text-green-700">✅ {t('lot2.reportVote.countApproved', { count: approvedCount })}</div>
          <div className="text-red-700">❌ {t('lot2.reportVote.countRejected', { count: rejectedCount })}</div>
          <div className="text-neutral-500">⏳ {t('lot2.reportVote.countPending', { count: pendingCount })}</div>
        </div>

        <div className="mt-1">
          <button type="button" onClick={() => setShowVoters(!showVoters)} className="text-[10px] text-[var(--color-cordel-ocre)] font-extrabold hover:underline uppercase tracking-wider bg-transparent border-0 cursor-pointer">
            👥 {showVoters ? t('lot2.reportVote.hideVoters') : t('lot2.reportVote.showVoters')}
          </button>
        </div>

        <EventReportVotersDetails
          showVoters={showVoters}
          validatorsApproved={validatorsApproved}
          validatorsRejected={validatorsRejected}
          validatorsPending={validatorsPending}
          approvals={approvals}
        />

        {isAdmin && (
          <div className="flex justify-between items-center border-t border-dashed border-encre-noire/10 pt-3 mt-1 flex-wrap gap-2">
            <CordelButton variant="rouge" onClick={onRevertToDraft} disabled={isSaving} className="text-xs py-1.5 px-3 font-bold">
              ✏️ {t('lot2.reportVote.btnRevertDraft')}
            </CordelButton>
            <CordelButton variant="vert" useExtremeBorder={true} onClick={onPublishDefinitive} disabled={isSaving} className="text-xs py-1.5 px-4 font-extrabold uppercase tracking-wider">
              {isSaving ? `⏳ ${t('lot2.reportVote.validating')}` : `⚡ ${t('lot2.reportVote.btnForcePublish')}`}
            </CordelButton>
          </div>
        )}
      </div>
    </div>
  );
}
