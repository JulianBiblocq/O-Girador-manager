import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelCard from '../CordelCard';
import ExpenseRefusalModal from '../expenses/ExpenseRefusalModal';
import TreasuryFeedbackBanner from './TreasuryFeedbackBanner';
import { useExpenseClaims } from '../../hooks/useExpenseClaims';
import { useFeedbackBanner, useAutoClearFlag } from '../../hooks/useFeedbackBanner';
import { getCurrentSeason, getSeasonOptions, isPastSeason, DEFAULT_SEASON_START_MONTH } from '../../utils/seasonUtils';
import { formatCurrencyAmount } from '../../utils/treasuryMathUtils';
import useConfirm from '../../hooks/useConfirm';
import { useTranslation } from '../LanguageContext';

/**
 * Interface du Trésorier : Gestion des Notes de Frais & Achats.
 */
export default function TreasuryExpenseClaims({
  groupId,
  _role,
  _isSystemAdmin,
  _hasAccessTresorerie,
  associationSettings
}) {
  const { t, locale } = useTranslation();
  const confirm = useConfirm();
  const { feedback, showFeedback, clearFeedback } = useFeedbackBanner(6000);
  const [copiedIbanClaimId, triggerCopiedIban] = useAutoClearFlag(2000);

  const currency = associationSettings?.currency || associationSettings?.devise || 'EUR';
  const fmtMoney = (val) => formatCurrencyAmount(val, { currency, locale });

  const {
    claims,
    loading,
    error,
    submitting,
    saisonDebutMois: hookSaisonDebutMois,
    approveExpenseClaim,
    rejectExpenseClaim,
    markAsReimbursed
  } = useExpenseClaims(groupId, null);

  const effectiveStartMonth = associationSettings?.saisonDebutMois !== undefined
    ? Number(associationSettings.saisonDebutMois)
    : (hookSaisonDebutMois || DEFAULT_SEASON_START_MONTH);

  const currentSeason = useMemo(() => getCurrentSeason(effectiveStartMonth), [effectiveStartMonth]);
  const [selectedSeason, setSelectedSeason] = useState(currentSeason);
  const [showAllUnpaid, setShowAllUnpaid] = useState(false);
  const [searchMember, setSearchMember] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [refusalModalClaim, setRefusalModalClaim] = useState(null);
  const [actionInProgressId, setActionInProgressId] = useState(null);

  useEffect(() => {
    if (currentSeason) {
      setSelectedSeason((prev) => prev || currentSeason);
    }
  }, [currentSeason]);

  const [membersMap, setMembersMap] = useState({});
  useEffect(() => {
    if (!groupId) return undefined;
    const usersQuery = query(collection(db, 'users'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(usersQuery, (snap) => {
      const map = {};
      snap.forEach((docSnap) => {
        map[docSnap.id] = docSnap.data();
      });
      setMembersMap(map);
    }, (err) => {
      console.warn('TreasuryExpenseClaims - Erreur récupération users :', err);
    });
    return () => unsubscribe();
  }, [groupId]);

  const seasonOptions = useMemo(() => {
    const seasonsInClaims = claims.map((c) => c.saison).filter(Boolean);
    return getSeasonOptions(currentSeason, seasonsInClaims);
  }, [claims, currentSeason]);

  const filteredClaims = useMemo(() => {
    return claims.filter((claim) => {
      const isUnpaid = claim.status === 'pending' || claim.status === 'approved';
      if (showAllUnpaid) {
        if (!isUnpaid) return false;
      } else if (claim.saison !== selectedSeason) {
        return false;
      }
      if (statusFilter !== 'all' && claim.status !== statusFilter) return false;
      if (searchMember.trim()) {
        const queryClean = searchMember.toLowerCase().trim();
        const nameMatch = (claim.userName || '').toLowerCase().includes(queryClean);
        const emailMatch = (claim.userEmail || '').toLowerCase().includes(queryClean);
        const motifMatch = (claim.motif || '').toLowerCase().includes(queryClean);
        if (!nameMatch && !emailMatch && !motifMatch) return false;
      }
      return true;
    });
  }, [claims, selectedSeason, showAllUnpaid, statusFilter, searchMember]);

  const stats = useMemo(() => {
    let pendingCount = 0;
    let approvedCount = 0;
    let totalUnpaidAmount = 0;
    let totalReimbursedSeason = 0;
    let pastSeasonUnpaidAmount = 0;

    claims.forEach((c) => {
      const montant = parseFloat(c.montant) || 0;
      const isUnpaid = c.status === 'pending' || c.status === 'approved';
      if (c.status === 'pending') {
        pendingCount++;
        totalUnpaidAmount += montant;
      } else if (c.status === 'approved') {
        approvedCount++;
        totalUnpaidAmount += montant;
      }
      if (isUnpaid && isPastSeason(c.saison, currentSeason)) pastSeasonUnpaidAmount += montant;
      if (c.saison === selectedSeason && c.status === 'reimbursed') totalReimbursedSeason += montant;
    });

    return { pendingCount, approvedCount, totalUnpaidAmount, totalReimbursedSeason, pastSeasonUnpaidAmount };
  }, [claims, selectedSeason, currentSeason]);

  const handleCopyIban = async (claimId, ibanValue) => {
    if (!ibanValue) return;
    try {
      await navigator.clipboard.writeText(ibanValue.replace(/\s+/g, ''));
      triggerCopiedIban(claimId);
    } catch (err) {
      console.error('Erreur copie IBAN :', err);
      showFeedback('error', t('treasury.bankBoxIbanCopyFallback', { iban: ibanValue }));
    }
  };

  const handleApprove = async (claim) => {
    const id = claim.claimId || claim.id;
    setActionInProgressId(id);
    try {
      await approveExpenseClaim(id);
    } catch (err) {
      showFeedback('error', t('treasury.expenseApproveError', { error: err.message || err }));
    } finally {
      setActionInProgressId(null);
    }
  };

  const handleReimburse = async (claim) => {
    const id = claim.claimId || claim.id;
    const ok = await confirm({
      title: t('treasury.expenseReimburseConfirmTitle'),
      message: t('treasury.expenseReimburseConfirmMsg', {
        amount: fmtMoney(claim.montant),
        member: claim.userName || t('common.member')
      }),
      confirmLabel: t('treasury.expenseReimburseConfirmBtn'),
      cancelLabel: t('common.cancel'),
      variant: 'success'
    });
    if (!ok) return;

    setActionInProgressId(id);
    try {
      await markAsReimbursed(claim);
      showFeedback('success', t('treasury.expenseReimburseSuccess'));
    } catch (err) {
      showFeedback('error', t('treasury.expenseReimburseError', { error: err.message || err }));
    } finally {
      setActionInProgressId(null);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('T')[0].split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
      return new Date(dateStr).toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'fr-FR');
    } catch {
      return dateStr;
    }
  };

  const renderStatusBadge = (claim) => {
    const badgeConfig = {
      reimbursed: {
        cls: 'bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border-[var(--finance-positive-border)]',
        label: `🟢 ${t('treasury.statusReimbursedBadge')}`
      },
      approved: {
        cls: 'bg-blue-100 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border-blue-600/35',
        label: `🔵 ${t('treasury.statusApprovedToPay')}`
      },
      rejected: {
        cls: 'bg-[var(--finance-negative-badge-bg)] text-[var(--finance-negative-text)] border-[var(--finance-negative-border)]',
        label: `🔴 ${t('treasury.statusRejectedBadge')}`
      },
      pending: {
        cls: 'bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)]/40',
        label: `🟠 ${t('common.pending')}`
      }
    };
    const cfg = badgeConfig[claim.status] || badgeConfig.pending;
    return (
      <span className={`theme-stamp-badge font-black uppercase text-[8.5px] px-2 py-0.5 border rounded whitespace-nowrap ${cfg.cls}`}>
        {cfg.label}
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-5 text-left w-full">
      <TreasuryFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />

      {/* Cartes KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <CordelCard className="p-4 flex flex-col gap-1 items-center bg-white/60 dark:bg-black/20">
          <span className="text-[9px] font-black uppercase tracking-wider text-cordel-master-dark/60">
            {t('treasury.notesToProcess')}
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-black text-cordel-wood">{stats.pendingCount}</span>
            <span className="text-[10px] font-bold text-blue-700">
              {t('treasury.readyToPayCount', { count: stats.approvedCount })}
            </span>
          </div>
        </CordelCard>

        <CordelCard className="p-4 flex flex-col gap-1 items-center bg-white/60 dark:bg-black/20">
          <span className="text-[9px] font-black uppercase tracking-wider text-cordel-master-dark/60">
            {t('treasury.totalDueMembers')}
          </span>
          <span className="text-xl font-black text-[var(--color-cordel-ocre)]">
            {fmtMoney(stats.totalUnpaidAmount)}
          </span>
        </CordelCard>

        <CordelCard className="p-4 flex flex-col gap-1 items-center bg-white/60 dark:bg-black/20">
          <span className="text-[9px] font-black uppercase tracking-wider text-cordel-master-dark/60">
            {t('treasury.refundedOnSeasonYear', { season: selectedSeason })}
          </span>
          <span className="text-xl font-black text-[var(--finance-positive-text)]">
            {fmtMoney(stats.totalReimbursedSeason)}
          </span>
        </CordelCard>
      </div>

      {/* Barre de filtres */}
      <CordelCard variant="default" useExtremeBorder={true} className="p-4 flex flex-col gap-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <label htmlFor="treasurySeasonSelect" className="text-[10px] uppercase font-extrabold text-cordel-master-dark">
                📅 {t('treasury.seasonSelectorLabel')}
              </label>
              <select
                id="treasurySeasonSelect"
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(e.target.value)}
                disabled={showAllUnpaid}
                className={`theme-input text-xs font-black py-1 px-2.5 bg-cordel-bg-light cursor-pointer rounded border border-cordel-master-dark/30 ${showAllUnpaid ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                {seasonOptions.map((s) => (
                  <option key={s} value={s}>
                    {s} {s === currentSeason ? t('treasury.expenseCurrentSeasonTag') : ''}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-encre-noire dark:text-cordel-bg-light cursor-pointer select-none bg-white/50 dark:bg-black/20 px-2.5 py-1 rounded border border-cordel-master-dark/20">
              <input
                type="checkbox"
                checked={showAllUnpaid}
                onChange={(e) => setShowAllUnpaid(e.target.checked)}
                className="w-4 h-4 accent-cordel-wood cursor-pointer"
              />
              <span>🚨 {t('treasury.showAllUnpaid')}</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchMember}
              onChange={(e) => setSearchMember(e.target.value)}
              placeholder={t('treasury.searchMemberReason')}
              className="theme-input text-xs font-semibold py-1 px-2.5 bg-cordel-bg-light rounded border border-cordel-master-dark/30 w-full md:w-56"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="theme-input text-xs font-bold py-1 px-2.5 bg-cordel-bg-light rounded border border-cordel-master-dark/30 cursor-pointer"
            >
              <option value="all">{t('treasury.allStatuses')}</option>
              <option value="pending">🟠 {t('common.pending')}</option>
              <option value="approved">🔵 {t('treasury.statusApprovedToPay')}</option>
              <option value="reimbursed">🟢 {t('treasury.statusReimbursedBadge')}</option>
              <option value="rejected">🔴 {t('treasury.statusRejectedBadge')}</option>
            </select>
          </div>
        </div>
      </CordelCard>

      {/* Tableau des demandes */}
      <CordelCard variant="default" useExtremeBorder={true} className="p-4 flex flex-col gap-3 overflow-hidden">
        <div className="flex justify-between items-center border-b border-dashed border-cordel-master-dark/20 pb-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-cordel-wood">
            {t('treasury.refundRequestsTitle', { count: filteredClaims.length })}
          </h3>
          {showAllUnpaid && (
            <span className="text-[10px] font-black uppercase text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-600/30">
              {t('treasury.expenseModeAllUnpaid')}
            </span>
          )}
        </div>

        {loading ? (
          <div className="text-center py-8 text-xs font-bold text-cordel-master-dark opacity-60 animate-pulse">
            ⏳ {t('treasury.expenseLoading')}
          </div>
        ) : error ? (
          <div className="text-center py-4 text-xs font-bold text-[var(--finance-negative-text)]">⚠️ {error}</div>
        ) : filteredClaims.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-cordel-master-dark/20 rounded bg-white/20 text-xs italic text-cordel-master-dark/70">
            {t('treasury.expenseEmptyFiltered')}
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[700px]">
              <thead>
                <tr className="border-b-2 border-encre-noire/20 text-[9px] uppercase font-black text-cordel-master-dark/70 tracking-wider">
                  <th className="py-2 px-2">{t('treasury.thDate')}</th>
                  <th className="py-2 px-2">{t('treasury.thSeason')}</th>
                  <th className="py-2 px-2">{t('treasury.thMember')}</th>
                  <th className="py-2 px-2">{t('treasury.thReason')}</th>
                  <th className="py-2 px-2 text-right">{t('treasury.thAmount')}</th>
                  <th className="py-2 px-2 text-center">{t('treasury.thReceipt')}</th>
                  <th className="py-2 px-2">{t('treasury.thMemberIban')}</th>
                  <th className="py-2 px-2 text-center">{t('treasury.thStatus')}</th>
                  <th className="py-2 px-2 text-right">{t('treasury.expenseThActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed divide-cordel-master-dark/15 font-semibold">
                {filteredClaims.map((claim) => {
                  const claimId = claim.claimId || claim.id;
                  const isProcessing = actionInProgressId === claimId || submitting;
                  const isPastCarryover = (claim.status === 'pending' || claim.status === 'approved') && isPastSeason(claim.saison, currentSeason);
                  const memberDoc = membersMap[claim.userId];
                  const currentIban = claim.userIban || memberDoc?.iban || memberDoc?.ribIban || '';
                  const isIbanCopied = copiedIbanClaimId === claimId;

                  return (
                    <tr key={claimId} className="hover:bg-white/40 transition-colors">
                      <td className="py-2.5 px-2 font-bold whitespace-nowrap text-[11px]">{formatDate(claim.dateDepense)}</td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span className="text-[10px] font-bold text-cordel-master-dark">{claim.saison}</span>
                        {isPastCarryover && (
                          <div className="text-[7.5px] font-black uppercase tracking-wider text-orange-800 dark:text-orange-300 bg-orange-100 dark:bg-orange-950/40 px-1 py-0.2 rounded border border-orange-500/20 w-max mt-0.5">
                            {t('treasury.expenseCarryoverBadge')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex flex-col">
                          <span className="font-extrabold text-encre-noire dark:text-cordel-bg-light">
                            {claim.userName || t('common.member')}
                          </span>
                          {claim.userEmail && (
                            <span className="text-[9px] text-cordel-master-dark/60 lowercase">{claim.userEmail}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 max-w-[200px]">
                        <p className="line-clamp-2 text-xs leading-tight" title={claim.motif}>{claim.motif}</p>
                        {claim.status === 'rejected' && claim.motifRefus && (
                          <div className="text-[9px] text-[var(--finance-negative-text)] italic mt-0.5">
                            {t('treasury.expenseRefusalPrefix')} {claim.motifRefus}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-black text-cordel-wood whitespace-nowrap">
                        {fmtMoney(claim.montant)}
                      </td>
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">
                        {claim.receiptUrl ? (
                          <a
                            href={claim.receiptUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-cordel-wood hover:underline bg-white/60 dark:bg-black/30 px-2 py-1 rounded border border-cordel-master-dark/20"
                            title={t('treasury.expenseOpenReceiptTitle')}
                          >
                            📎 {t('treasury.btnViewReceipt')} ↗
                          </a>
                        ) : (
                          <span className="text-[10px] text-neutral-400 italic">{t('treasury.expenseNoReceiptShort')}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        {currentIban ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] font-bold text-encre-noire bg-black/5 dark:bg-white/5 px-1.5 py-0.5 rounded border border-black/10">
                              {currentIban.length > 12 ? `${currentIban.slice(0, 4)} ... ${currentIban.slice(-4)}` : currentIban}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyIban(claimId, currentIban)}
                              className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border transition-all cursor-pointer select-none ${
                                isIbanCopied
                                  ? 'bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border-[var(--finance-positive-border)] shadow-sm'
                                  : 'bg-white hover:bg-neutral-100 text-cordel-master-dark border-cordel-master-dark/30'
                              }`}
                              title={t('treasury.expenseCopyIbanTitle')}
                            >
                              {isIbanCopied ? t('treasury.bankBoxCopiedShort') : `📋 ${t('treasury.btnCopyIban')}`}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[9px] italic text-neutral-400">{t('treasury.ibanNotProvided')}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center whitespace-nowrap">{renderStatusBadge(claim)}</td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {claim.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleApprove(claim)}
                              disabled={isProcessing}
                              className="px-2 py-1 text-[9px] font-black uppercase tracking-wider bg-blue-700 hover:bg-blue-800 text-white rounded border border-[var(--theme-border)] shadow-[1px_1px_0px_0px_var(--theme-border)] cursor-pointer select-none"
                              title={t('treasury.expenseBtnApproveTitle')}
                            >
                              ✓ {t('treasury.expenseBtnApprove')}
                            </button>
                          )}
                          {(claim.status === 'pending' || claim.status === 'approved') && (
                            <button
                              type="button"
                              onClick={() => setRefusalModalClaim(claim)}
                              disabled={isProcessing}
                              className="px-2 py-1 text-[9px] font-black uppercase tracking-wider bg-[var(--finance-negative-badge-bg)] hover:brightness-95 text-[var(--finance-negative-text)] rounded border border-[var(--finance-negative-border)] shadow-[1px_1px_0px_0px_var(--theme-border)] cursor-pointer select-none"
                              title={t('treasury.expenseBtnRejectTitle')}
                            >
                              ✕ {t('treasury.btnReject')}
                            </button>
                          )}
                          {(claim.status === 'pending' || claim.status === 'approved') && (
                            <button
                              type="button"
                              onClick={() => handleReimburse(claim)}
                              disabled={isProcessing}
                              className="px-2.5 py-1 text-[9px] font-black uppercase tracking-wider bg-[var(--finance-positive-badge-bg)] hover:brightness-95 text-[var(--finance-positive-text)] rounded border border-[var(--finance-positive-border)] shadow-[1.5px_1.5px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer select-none"
                              title={t('treasury.expenseBtnReimburseTitle')}
                            >
                              💸 {t('treasury.btnReimburseAction')}
                            </button>
                          )}
                          {claim.status === 'reimbursed' && (
                            <span className="text-[9px] text-[var(--finance-positive-text)] font-bold italic">
                              {t('treasury.paidOnDateNotice', { date: formatDate(claim.reimbursedAt) })}
                            </span>
                          )}
                          {claim.status === 'rejected' && (
                            <span className="text-[9px] text-[var(--finance-negative-text)] font-bold italic">
                              {t('treasury.rejectedStatusNotice')}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CordelCard>

      <ExpenseRefusalModal
        isOpen={Boolean(refusalModalClaim)}
        claim={refusalModalClaim}
        onClose={() => setRefusalModalClaim(null)}
        onConfirmRefusal={rejectExpenseClaim}
        submitting={submitting}
        currency={currency}
      />
    </div>
  );
}
