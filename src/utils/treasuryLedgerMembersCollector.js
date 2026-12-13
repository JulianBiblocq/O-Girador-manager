/**
 * Collecteur des cotisations manuelles issues de `/users` sans double comptage
 * avec `/transactions`, excluant strictement les membres archivés et exonérés.
 */

import { isMemberArchived } from './memberUtils.js';
import { resolveBaseAdhesionAmount, deduplicateMemberOptions } from './memberTreasuryHelper.js';
import { toCents, normalizeTextKey, toIsoDateString, isMemberExempted } from './treasuryMathUtils.js';

/**
 * Collecte les cotisations des membres actifs payants qui ne disposent pas déjà d'une écriture
 * correspondante dans `/transactions`. Utilise exclusivement `paymentDate` / `paidAt` (jamais
 * `dateSignatureDroitImage`).
 *
 * @param {Object} params Membres, réglages association, index transactions, bornes et pushEntry
 */
export function collectMemberCotisationEntries({
  members = [],
  associationSettings = null,
  txIndex,
  normStart = '',
  todayIso = '',
  inRange,
  pushEntry,
  t = null
}) {
  if (txIndex.hasBulkCotisationCover) return;

  const baseAdhesionEur = resolveBaseAdhesionAmount(
    associationSettings?.montantAdhesion !== undefined ? associationSettings.montantAdhesion : associationSettings?.montantCotisation
  );
  const baseAdhesionCents = toCents(baseAdhesionEur);
  const optionsCotisation = Array.isArray(associationSettings?.optionsCotisation) ? associationSettings.optionsCotisation : [];

  (members || []).forEach((member) => {
    if (isMemberArchived(member) || isMemberExempted(member)) return;
    const status = String(member.paymentStatus || 'unpaid').toLowerCase();
    if (status === 'unpaid' || status === 'non_paye') return;

    const memberEmail = String(member.email || '').trim().toLowerCase();
    const fullName = `${member.prenom || ''} ${member.nom || ''}`.trim();
    const normFullName = normalizeTextKey(fullName);
    const memberOrderId = member.helloAssoLastPayment?.orderId ? String(member.helloAssoLastPayment.orderId) : '';

    const alreadyInTransactions =
      txIndex.coveredMemberIds.has(member.id) ||
      (memberEmail && txIndex.coveredEmails.has(memberEmail)) ||
      (memberOrderId && txIndex.coveredOrderIds.has(memberOrderId)) ||
      (normFullName.length >= 4 && Array.from(txIndex.coveredNames).some((lbl) => lbl.includes(normFullName)));
    if (alreadyInTransactions) return;

    const explicitDate =
      toIsoDateString(member.paymentDate) ||
      toIsoDateString(member.paidAt) ||
      toIsoDateString(member.cotisation?.datePaiement) ||
      toIsoDateString(member.helloAssoLastPayment?.date);
    const effectiveDate = explicitDate || normStart || todayIso;
    if (!inRange(effectiveDate)) return;

    if (member.adhesionBase !== false && baseAdhesionCents > 0) {
      pushEntry({
        id: `cot_base_${member.id}`,
        date: effectiveDate,
        category: t ? t('treasury.catCotisationAdhesion') : 'Cotisation (Adhésion)',
        dashboardCategory: 'Cotisations',
        label: `Adhésion - ${fullName}${status === 'partial' ? ' (Partielle)' : ''}`,
        amountCents: baseAdhesionCents,
        type: 'recette',
        source: 'member_cotisation',
        settled: true
      });
    }

    const rawOptKeys = Array.isArray(member.selectedOptions) && member.selectedOptions.length > 0
      ? member.selectedOptions
      : (Array.isArray(member.cotisation?.options) ? member.cotisation.options : []);
    deduplicateMemberOptions(rawOptKeys, optionsCotisation).forEach((opt) => {
      const optCents = toCents(opt.montant);
      if (optCents > 0) {
        pushEntry({
          id: `cot_opt_${member.id}_${opt.id}`,
          date: effectiveDate,
          category: t ? t('treasury.catCotisationOption') : 'Cotisation (Option)',
          dashboardCategory: 'Cotisations',
          label: `Option ${opt.nom} - ${fullName}`,
          amountCents: optCents,
          type: 'recette',
          source: 'member_cotisation',
          settled: true
        });
      }
    });
  });
}
