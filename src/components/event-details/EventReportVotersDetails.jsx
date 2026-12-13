import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Détail dépliable des validateurs (ayant approuvé, demandé une modification ou en attente)
 * et liste des commentaires de modification demandés sur un compte-rendu.
 */
export default function EventReportVotersDetails({
  showVoters,
  validatorsApproved = [],
  validatorsRejected = [],
  validatorsPending = [],
  approvals = {}
}) {
  const { t } = useTranslation();
  const hasComments = Object.keys(approvals).some((uid) => approvals[uid]?.commentaire);

  return (
    <>
      {showVoters && (
        <div className="mt-1 mb-2 flex flex-col gap-3 p-3 bg-white/40 border border-dashed border-cordel-master-dark/15 rounded text-[10px]">
          {validatorsApproved.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="font-extrabold text-[var(--color-cordel-vert)]">✅ {t('lot2.reportVote.listApproved')}</span>
              <div className="flex flex-wrap gap-1">
                {validatorsApproved.map((val) => (
                  <span key={val.uid} className="px-1.5 py-0.5 bg-[var(--color-cordel-vert)]/10 text-[var(--color-cordel-vert)] rounded font-semibold">
                    {val.displayName}
                  </span>
                ))}
              </div>
            </div>
          )}
          {validatorsRejected.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="font-extrabold text-[var(--color-cordel-rouge)]">❌ {t('lot2.reportVote.listRejected')}</span>
              <div className="flex flex-wrap gap-1">
                {validatorsRejected.map((val) => (
                  <span key={val.uid} className="px-1.5 py-0.5 bg-[var(--theme-primary)]/10 text-[var(--color-cordel-rouge)] rounded font-semibold">
                    {val.displayName}
                  </span>
                ))}
              </div>
            </div>
          )}
          {validatorsPending.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="font-extrabold text-[var(--color-cordel-ocre)]">⏳ {t('lot2.reportVote.listPending')}</span>
              <div className="flex flex-wrap gap-1">
                {validatorsPending.map((val) => (
                  <span key={val.uid} className="px-1.5 py-0.5 bg-[var(--color-cordel-ocre)]/10 text-[var(--color-cordel-ocre)] rounded font-semibold">
                    {val.displayName}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {hasComments && (
        <div className="mt-2 border-t border-dashed border-encre-noire/10 pt-2 flex flex-col gap-1.5">
          <span className="text-[8px] uppercase font-bold tracking-wider text-cordel-wood">
            {t('lot2.reportVote.requestedChanges')}
          </span>
          {Object.keys(approvals).map((uid) => {
            const vote = approvals[uid];
            if (!vote?.commentaire) return null;
            return (
              <div key={uid} className="text-[10px] leading-relaxed bg-red-50 text-red-800 p-2 rounded border border-red-200">
                <span className="font-bold">👤 {vote.userName || t('lot2.reportVote.memberFallback')} :</span> &quot;{vote.commentaire}&quot;
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
