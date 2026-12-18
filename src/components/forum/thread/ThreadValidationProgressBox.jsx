import React from 'react';
import { useTranslation } from '../../LanguageContext';

/**
 * Bandeau de progression pair-à-pair pour `ThreadValidationCard.jsx` :
 * jauge nominative des porteurs du badge (`✅ X / Y accords`), compte à rebours
 * d'auto-validation, note de retouche et confirmation d'approbation finale.
 */
export default function ThreadValidationProgressBox({
  validationData,
  allUsers = [],
  bcp47 = 'fr-FR'
}) {
  const { t } = useTranslation();
  if (!validationData) return null;

  const statut = validationData.statut || 'en_attente';
  const approvals = validationData.approvals && typeof validationData.approvals === 'object'
    ? validationData.approvals
    : {};
  const eligibleIds = Array.isArray(validationData.eligibleValidatorIds)
    ? validationData.eligibleValidatorIds
    : [];
  const storedValidators = Array.isArray(validationData.eligibleValidators)
    ? validationData.eligibleValidators
    : [];

  const resolveName = (uid) => {
    if (approvals[uid]?.userName) return approvals[uid].userName;
    const stored = storedValidators.find((v) => v?.uid === uid);
    if (stored?.name) return stored.name;
    const userObj = allUsers.find((u) => (u?.id || u?.uid) === uid);
    if (userObj) {
      const full = `${userObj.prenom || ''} ${userObj.nom || ''}`.trim();
      if (full) return full;
    }
    return t('commsUi.roleMember');
  };

  const approvedIds = eligibleIds.filter((uid) => approvals[uid]?.approved === true);
  const pendingIds = eligibleIds.filter((uid) => approvals[uid]?.approved !== true);
  const totalEligible = eligibleIds.length;

  const autoValidateFormatted = validationData.autoValidateAt
    ? new Date(validationData.autoValidateAt).toLocaleString(bcp47, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '';

  const formattedValidatedDate = validationData.dateValidation
    ? new Date(validationData.dateValidation).toLocaleDateString(bcp47, { day: 'numeric', month: 'short' })
    : '';

  const modeBadge = validationData.approvalMode === 'first_peer'
    ? t('studioSocial.validationModeFirstPeerShort')
    : t('studioSocial.validationModeUnanimityShort');

  return (
    <div className="flex flex-col gap-2">
      {/* Jauge nominative des accords pair-à-pair */}
      {totalEligible > 0 && (
        <div className="p-2.5 rounded border border-cordel-master-dark/25 bg-cordel-bg-light flex flex-col gap-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-encre-noire">
              ✅ {t('commsUi.validationPeersProgress', { done: approvedIds.length, total: totalEligible })}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-cordel-master-dark/80">
              {modeBadge}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {approvedIds.map((uid) => (
              <span
                key={`ok_${uid}`}
                className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-[var(--color-cordel-vert)] border border-emerald-400"
              >
                ✓ {resolveName(uid)}
              </span>
            ))}
            {pendingIds.map((uid) => (
              <span
                key={`wait_${uid}`}
                className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-[var(--color-cordel-ocre)] border border-amber-300"
              >
                ⏳ {resolveName(uid)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Bandeau compte à rebours d'auto-validation */}
      {statut === 'en_attente' && autoValidateFormatted && (
        <div className="p-2 rounded bg-amber-50 border border-amber-300 text-[var(--color-cordel-ocre)] text-[11px] font-bold">
          ⏳ {t('commsUi.validationAutoCountdownBanner', { date: autoValidateFormatted })}
        </div>
      )}

      {/* Dernière note de retouche */}
      {validationData.retoucheMessage && (
        <div className="p-2.5 bg-red-50 border border-red-300 text-red-900 rounded text-xs">
          <strong className="block text-[10px] uppercase tracking-wider text-cordel-wood font-black mb-0.5">
            {t('commsUi.lastRetoucheNote')}
          </strong>
          {validationData.retoucheMessage}
        </div>
      )}

      {/* Confirmation finale (approuvée / forcée / auto-validée) */}
      {statut === 'approuve' && (
        <div className="p-2.5 bg-green-50 border border-green-300 text-green-900 rounded text-xs flex flex-wrap items-center gap-1.5">
          <span>
            {validationData.autoValidated
              ? t('commsUi.validationAutoApprovedLabel')
              : validationData.forcedBy
              ? t('commsUi.validationForcedByLabel', { name: validationData.forcedByName || validationData.validateurNom || '' })
              : `${t('commsUi.validatedByPrefix')} ${validationData.validateurNom || ''}`}
          </span>
          {formattedValidatedDate && (
            <span className="opacity-75 text-[10px]">
              {t('commsUi.validationOnDate', { date: formattedValidatedDate })}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
