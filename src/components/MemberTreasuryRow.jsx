import React, { useState, useRef, useEffect } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import XiloAvatar from './XiloAvatar';
import { useTranslation } from './LanguageContext';
import { useTerminologie } from '../hooks/useTerminologie';
import { notifyMembersByTag } from '../utils/inAppNotificationService';
import { useFeedbackBanner } from '../hooks/useFeedbackBanner';
import TreasuryFeedbackBanner from './treasury/TreasuryFeedbackBanner';
import { formatCurrencyAmount } from '../utils/treasuryMathUtils';
import {
  resolveBaseAdhesionAmount,
  resolveMemberCotisationStatus,
  resolveMemberOption,
  deduplicateMemberOptions,
  computeMemberDueEuros,
  buildMemberStatusUpdatePayload
} from '../utils/memberTreasuryHelper';

const OPTION_BADGE_VARIANTS = [
  'bg-[var(--color-cordel-ocre)] text-white border-[var(--theme-border)]/30',
  'bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border-[var(--finance-positive-border)]',
  'bg-cordel-wood text-cordel-bg-light border-[var(--theme-border)]/20'
];

function MemberTreasuryRow({
  member,
  optionsCotisation,
  baseAdhesionAmount,
  cautionData,
  onUpdateCaution,
  associationSettings = null
}) {
  const { t, locale } = useTranslation();
  const { tRole } = useTerminologie();
  const [showOptionsDropdown, setShowOptionsDropdown] = useState(false);
  const [showCautionPopover, setShowCautionPopover] = useState(false);
  const [referenceInputs, setReferenceInputs] = useState({});
  const { feedback, showFeedback, clearFeedback } = useFeedbackBanner(5000);
  const dropdownRef = useRef(null);
  const cautionPopoverRef = useRef(null);

  const fmtMoney = (val, decimals = 2) =>
    formatCurrencyAmount(val, { currency: associationSettings, locale, decimals });

  // Fermeture des popups en cas de clic à l'extérieur
  useEffect(() => {
    function handleClickOutside(event) {
      if (!event?.target?.isConnected) return;
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowOptionsDropdown(false);
      }
      if (cautionPopoverRef.current && !cautionPopoverRef.current.contains(event.target)) {
        setShowCautionPopover(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fullName = `${member.prenom || ''} ${member.nom || ''}`.trim();
  const currentStatus = resolveMemberCotisationStatus(member);
  const hasBaseAdhesion = member.adhesionBase !== false;
  const numericBaseAdhesion = resolveBaseAdhesionAmount(baseAdhesionAmount);
  const selectedOptionIds = Array.isArray(member.selectedOptions) ? member.selectedOptions : [];

  const isEchelonne = Boolean(
    member.echelonne === true ||
    member.cotisation?.echelonne === true ||
    member.helloAssoLastPayment?.isInstallment === true
  );

  const isHelloAssoPaid = Boolean(
    member.modePaiement === 'helloasso' ||
    member.modeReglement === 'helloasso' ||
    member.cotisation?.modeReglement === 'helloasso' ||
    member.helloAssoLastPayment
  );

  const rawCotisationOptions = Array.isArray(member.cotisation?.options)
    ? member.cotisation.options
    : (typeof member.cotisation?.options === 'string' ? member.cotisation.options.split(',').map((s) => s.trim()) : []);

  const effectiveOptionKeys = selectedOptionIds.length > 0 ? selectedOptionIds : rawCotisationOptions;
  const activeOptions = deduplicateMemberOptions(effectiveOptionKeys, optionsCotisation);
  const totalDue = computeMemberDueEuros({
    hasBaseAdhesion,
    baseAdhesionAmount: numericBaseAdhesion,
    activeOptions,
    isExempted: currentStatus === 'exempted'
  });

  const handleToggleBaseAdhesion = async () => {
    try {
      await updateDoc(doc(db, 'users', member.id), { adhesionBase: !hasBaseAdhesion });
    } catch (err) {
      console.error('MemberTreasuryRow - Erreur modification adhésion de base :', err);
      showFeedback('error', `${t('widgetTreasury.errorBaseUpdate')} ${err.message || err}`);
    }
  };

  const handleToggleOption = async (optionId, isChecked) => {
    try {
      const targetOpt = optionsCotisation.find((o) => o.id === optionId);
      const targetNom = targetOpt?.nom ? String(targetOpt.nom).trim().toLowerCase() : null;

      const filtered = selectedOptionIds.filter((id) => {
        if (id === optionId) return false;
        if (targetNom && String(id).trim().toLowerCase() === targetNom) return false;
        const resolved = resolveMemberOption(id, optionsCotisation);
        return resolved?.id !== optionId;
      });
      const updatedOptions = isChecked ? Array.from(new Set([...filtered, optionId])) : filtered;
      await updateDoc(doc(db, 'users', member.id), { selectedOptions: updatedOptions });
    } catch (err) {
      console.error('MemberTreasuryRow - Erreur modification options :', err);
      showFeedback('error', `${t('widgetTreasury.errorOptionsUpdate')} ${err.message || err}`);
    }
  };

  const handleUpdateStatus = async (newStatus) => {
    try {
      const payload = buildMemberStatusUpdatePayload(member, newStatus);
      await updateDoc(doc(db, 'users', member.id), payload);

      if (newStatus === 'paid' && currentStatus !== 'paid') {
        const userName = fullName || t('treasury.cotGenericMember');
        notifyMembersByTag({
          groupId: member.groupId,
          tags: ['Trésorier', 'tresorier'],
          title: `💳 ${t('treasury.cotNotifPaidTitle')}`,
          message: t('treasury.cotNotifPaidMsg', { name: userName }),
          targetUrl: '/app/treasury?tab=cotisations',
          icon: '💳'
        }).catch((notifErr) => console.warn('MemberTreasuryRow - Notification trésorier ignorée :', notifErr));
      }
    } catch (err) {
      console.error('MemberTreasuryRow - Erreur modification statut paiement :', err);
      showFeedback('error', `${t('widgetTreasury.errorStatusUpdate')} ${err.message || err}`);
    }
  };

  const handleToggleInstrumentCaution = async (inst, newStatut) => {
    if (!onUpdateCaution) return;
    try {
      const refValue = referenceInputs[inst.id] !== undefined
        ? referenceInputs[inst.id]
        : (inst.referencePiece || inst.reference || '');
      const typeGarantie = inst.type || inst.typeGarantie || 'cheque';

      await onUpdateCaution(inst.id, {
        montant: inst.montant,
        statut: newStatut,
        type: typeGarantie,
        typeGarantie,
        referencePiece: refValue.trim(),
        reference: refValue.trim(),
        dateReception: newStatut === 'recue' ? new Date().toISOString() : null,
        dateRestitution: newStatut === 'restituee' ? new Date().toISOString() : null,
        encaisse: false
      });
    } catch (err) {
      showFeedback('error', t('treasury.cotCautionUpdateError', { error: err.message || err }));
    }
  };

  const caution = cautionData || { statutGlobal: 'na', totalCaution: 0, countInstruments: 0, instruments: [] };
  const paidAmount = Number(member.derniereCotisationMontant || member.helloAssoLastPayment?.amount);
  const displayPaidAmount = !isNaN(paidAmount) && paidAmount > 0 ? fmtMoney(paidAmount) : fmtMoney(totalDue);
  const haRef = member.helloAssoLastPayment?.orderId ? `(${member.helloAssoLastPayment.orderId}) ` : '';
  const haFormula = member.helloAssoLastPayment?.formule ? `[${member.helloAssoLastPayment.formule}] ` : '';
  const haDate = member.helloAssoLastPayment?.date
    ? t('treasury.cotRecordedOnPrefix', {
        date: new Date(member.helloAssoLastPayment.date).toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'fr-FR')
      })
    : '';

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-3 bg-[var(--cordel-bg)] border border-encre-noire/15 p-3 rounded-[4px_6px_3px_5px] shadow-[1px_1px_0px_0px_rgba(0,0,0,0.1)] hover:shadow-[2px_2px_0px_0px_var(--theme-border)] transition-all">
      {/* 1. Informations Membre */}
      <div className="md:col-span-3 flex items-center gap-2.5">
        <XiloAvatar src={member.photoURL} name={fullName} size={36} />
        <div className="flex flex-col text-left min-w-0">
          <span className="font-extrabold text-xs text-encre-noire truncate">{fullName}</span>
          <span className="text-[8px] font-semibold text-cordel-master-dark/65 truncate select-all">{member.email}</span>
          <span className="theme-stamp-badge theme-stamp-badge-wood text-[7px] border-dashed mt-0.5 self-start select-none">
            {tRole(member.role || 'membre', member.genre)}
          </span>
        </div>
      </div>

      {/* 2. Adhésion de Base */}
      <div className="md:col-span-1 flex items-center md:justify-center gap-1.5 border-t md:border-t-0 border-dashed border-cordel-master-dark/10 pt-2 md:pt-0">
        <span className="md:hidden text-[9px] font-extrabold uppercase tracking-wide text-cordel-master-dark">{t('treasury.membershipFormula')} :</span>
        <label className="flex items-center gap-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={hasBaseAdhesion}
            onChange={handleToggleBaseAdhesion}
            className="theme-checkbox h-3.5 w-3.5 text-cordel-wood focus:ring-cordel-wood border-encre-noire rounded cursor-pointer"
          />
          <span className={`text-[9px] font-bold ${hasBaseAdhesion ? 'text-[var(--finance-positive-text)] font-extrabold' : 'text-neutral-400'}`}>
            {hasBaseAdhesion ? fmtMoney(numericBaseAdhesion, 0) : t('widgetTreasury.disabledStatus')}
          </span>
        </label>
      </div>

      {/* 3. Formules / Options choisies */}
      <div className="md:col-span-2 flex flex-col items-start gap-1 border-t md:border-t-0 border-dashed border-cordel-master-dark/10 pt-2 md:pt-0 relative" ref={dropdownRef}>
        <div className="flex items-center justify-between w-full md:w-auto gap-2">
          <span className="md:hidden text-[9px] font-extrabold uppercase tracking-wide text-cordel-master-dark">{t('treasury.membershipFormula')} :</span>
          <button
            type="button"
            onClick={() => setShowOptionsDropdown(!showOptionsDropdown)}
            className="text-[8px] font-black uppercase tracking-wider bg-cordel-bg-light border border-[var(--theme-border)] px-2 py-0.5 rounded-[4px_6px_3px_5px] shadow-[1px_1px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:opacity-90 cursor-pointer flex items-center gap-1"
          >
            ⚙️ {t('widgetTreasury.options')} {activeOptions.length > 0 ? `(${activeOptions.length})` : ''} ▾
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1 mt-0.5">
          {activeOptions.length === 0 ? (
            <span className="text-[7.5px] italic text-neutral-400">{t('widgetTreasury.noOption')}</span>
          ) : (
            activeOptions.map((opt, idx) => (
              <span
                key={opt.id}
                className={`inline-block text-[7px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-[3px] border shadow-[0.5px_0.5px_0px_0px_rgba(0,0,0,0.1)] truncate max-w-[95px] ${OPTION_BADGE_VARIANTS[idx % OPTION_BADGE_VARIANTS.length]}`}
                title={`${opt.nom} (${fmtMoney(opt.montant ?? opt.amount ?? 0)})`}
              >
                {opt.nom}
              </span>
            ))
          )}

          {isEchelonne && (
            <span
              className="inline-block text-[7px] font-black uppercase tracking-wider bg-[var(--finance-negative-badge-bg)] text-[var(--finance-negative-text)] px-1.5 py-0.5 rounded-[3px] border border-[var(--finance-negative-border)] shadow-[0.5px_0.5px_0px_0px_rgba(0,0,0,0.1)]"
              title={t('treasury.cotInstallment3xTitle')}
            >
              3x
            </span>
          )}
        </div>

        {showOptionsDropdown && (
          <div className="absolute top-7 left-0 z-20 w-52 bg-cordel-bg-light border-2 border-[var(--theme-border)] p-2.5 rounded-[6px_4px_8px_5px] shadow-[3px_3px_0px_0px_var(--theme-border)] flex flex-col gap-1.5 text-left max-h-48 overflow-y-auto">
            <span className="text-[8px] font-black uppercase tracking-wider text-cordel-wood border-b border-dashed border-encre-noire/10 pb-1 mb-1">
              {t('widgetTreasury.selectOptions')}
            </span>
            {optionsCotisation.length === 0 ? (
              <span className="text-[9px] italic text-neutral-400 p-1">{t('widgetTreasury.noOptionAvailable')}</span>
            ) : (
              optionsCotisation.map((opt, optIdx) => {
                const optId = opt.id || opt.label || opt.nom || `opt_${optIdx}`;
                const optNom = opt.nom || opt.label || optId;
                const optMontant = opt.montant !== undefined ? opt.montant : (opt.amount ?? 0);
                const isSelected = selectedOptionIds.includes(optId) ||
                  selectedOptionIds.some((id) => resolveMemberOption(id, optionsCotisation)?.id === optId) ||
                  activeOptions.some((ao) => ao.id === optId || ao.nom === optNom);
                return (
                  <label
                    key={optId}
                    className="flex items-center gap-2 cursor-pointer hover:bg-neutral-200/50 dark:hover:bg-neutral-800/50 p-1 rounded select-none text-[9px] font-bold text-encre-noire"
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => handleToggleOption(optId, e.target.checked)}
                      className="rounded border-encre-noire text-cordel-wood focus:ring-cordel-wood w-3 h-3 cursor-pointer"
                    />
                    <span className="truncate">{optNom} ({fmtMoney(optMontant)})</span>
                  </label>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* 4. Total Dû */}
      <div className="md:col-span-2 flex items-center md:justify-center gap-2 border-t md:border-t-0 border-dashed border-cordel-master-dark/10 pt-2 md:pt-0">
        <span className="md:hidden text-[9px] font-extrabold uppercase tracking-wide text-cordel-master-dark">{t('treasury.amountDue')} :</span>
        <span className="text-xs font-black text-cordel-wood bg-[var(--cordel-card-bg)] px-2 py-0.5 border border-dashed border-cordel-wood/30 rounded">
          {fmtMoney(totalDue)}
        </span>
      </div>

      {/* 5. Caution Matériel */}
      <div className="md:col-span-2 flex flex-col items-center justify-center gap-1 border-t md:border-t-0 border-dashed border-cordel-master-dark/10 pt-2 md:pt-0 relative" ref={cautionPopoverRef}>
        <div className="flex items-center justify-between w-full md:w-auto gap-2">
          <span className="md:hidden text-[9px] font-extrabold uppercase tracking-wide text-cordel-master-dark">
            {t('treasury.cautionInstrumentLabel')} :
          </span>
          {caution.statutGlobal === 'na' ? (
            <span className="text-[8px] font-bold text-neutral-400 dark:text-neutral-500 italic px-1.5 py-0.5">N/A</span>
          ) : caution.statutGlobal === 'recue' ? (
            <button
              type="button"
              onClick={() => setShowCautionPopover(!showCautionPopover)}
              className="text-[8px] font-black uppercase tracking-wider bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border border-[var(--finance-positive-border)] hover:brightness-95 px-2 py-0.5 rounded-[4px_5px_3px_4px] cursor-pointer transition-all flex items-center gap-1 select-none"
              title={t('treasury.cotCautionViewEditTitle')}
            >
              ✓ {t('treasury.cotCautionReceivedBtn', { amount: fmtMoney(caution.totalCaution) })}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowCautionPopover(!showCautionPopover)}
              className="text-[8px] font-black uppercase tracking-wider bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]/40 hover:bg-[var(--color-cordel-ocre)]/25 px-2 py-0.5 rounded-[4px_5px_3px_4px] cursor-pointer transition-all flex items-center gap-1 select-none"
              title={t('treasury.cotCautionValidateTitle')}
            >
              ⏳ {t('treasury.cotCautionPendingBtn', { amount: fmtMoney(caution.totalCaution) })}
            </button>
          )}
        </div>

        {showCautionPopover && caution.instruments.length > 0 && (
          <div className="absolute top-7 left-1/2 -translate-x-1/2 z-30 w-64 bg-cordel-bg-light border-2 border-[var(--theme-border)] p-3 rounded-[6px_4px_8px_5px] shadow-[3px_3px_0px_0px_var(--theme-border)] flex flex-col gap-2.5 text-left">
            <div className="flex justify-between items-center border-b border-dashed border-encre-noire/15 pb-1.5">
              <span className="text-[9px] font-black uppercase tracking-wider text-cordel-wood">
                🛡️ {t('treasury.cotCautionPopoverTitle', { count: caution.instruments.length })}
              </span>
              <button
                type="button"
                onClick={() => setShowCautionPopover(false)}
                className="text-xs font-black text-encre-noire hover:text-cordel-wood"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-2 max-h-56 overflow-y-auto">
              {caution.instruments.map((inst) => {
                const isRecue = inst.statut === 'recue';
                return (
                  <div key={inst.id} className="p-2 bg-white/50 dark:bg-black/20 rounded border border-dashed border-encre-noire/15 flex flex-col gap-1.5">
                    <div className="flex justify-between items-start">
                      <span className="font-extrabold text-[9px] text-encre-noire truncate max-w-[140px]">{inst.nom}</span>
                      <span className="text-[9px] font-black text-cordel-wood">{fmtMoney(inst.montant)}</span>
                    </div>

                    <div className="flex items-center justify-between text-[8px] text-cordel-master-dark/70">
                      <span>{t('treasury.cotCautionTypeLabel')} <strong>{inst.typeGarantie || t('treasury.cotCautionDefaultType')}</strong></span>
                      <span className={`font-black ${isRecue ? 'text-[var(--finance-positive-text)]' : 'text-[var(--color-cordel-ocre)]'}`}>
                        {isRecue ? `✓ ${t('treasury.cotCsvCautionReceived')}` : `⏳ ${t('treasury.cotCsvCautionPending')}`}
                      </span>
                    </div>

                    <input
                      type="text"
                      placeholder={t('treasury.cotCautionRefPlaceholder')}
                      value={referenceInputs[inst.id] !== undefined ? referenceInputs[inst.id] : (inst.referencePiece || inst.reference || '')}
                      onChange={(e) => setReferenceInputs({ ...referenceInputs, [inst.id]: e.target.value })}
                      className="theme-input text-[8px] py-0.5 px-1.5 bg-[var(--cordel-bg)]"
                    />

                    <div className="flex justify-end gap-1 mt-1">
                      {isRecue ? (
                        <button
                          type="button"
                          onClick={() => handleToggleInstrumentCaution(inst, 'en_attente')}
                          className="text-[7.5px] font-black uppercase px-2 py-0.5 rounded bg-[var(--finance-negative-bg)] text-[var(--finance-negative-text)] hover:bg-[var(--finance-negative-badge-bg)] border border-[var(--finance-negative-border)]"
                        >
                          {t('treasury.cotCautionCancelReceipt')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleInstrumentCaution(inst, 'recue')}
                          className="text-[7.5px] font-black uppercase px-2 py-0.5 rounded bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border border-[var(--finance-positive-border)] hover:brightness-95 shadow-[1px_1px_0px_0px_var(--theme-border)]"
                        >
                          ✓ {t('treasury.btnMarkAsPaid')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 6. Statut de Paiement de la Cotisation */}
      <div className="md:col-span-2 flex flex-col items-end justify-center gap-1 border-t md:border-t-0 border-dashed border-cordel-master-dark/10 pt-2 md:pt-0 w-full md:w-auto">
        <div className="flex items-center justify-between md:justify-end gap-2 w-full">
          <span className="md:hidden text-[9px] font-extrabold uppercase tracking-wide text-cordel-master-dark">{t('treasury.paymentStatus')} :</span>
          <select
            value={currentStatus}
            onChange={(e) => handleUpdateStatus(e.target.value)}
            className={`theme-input text-[8.5px] font-black py-1 px-2 cursor-pointer rounded-[4px_6px_3px_5px] border-2 ${
              currentStatus === 'paid'
                ? 'border-[var(--finance-positive-border)] bg-[var(--finance-positive-bg)] text-[var(--finance-positive-text)]'
                : (currentStatus === 'partial' || currentStatus === 'en_cours')
                  ? 'border-[var(--color-cordel-ocre)]/60 bg-cordel-bg-light text-[var(--color-cordel-ocre)]'
                  : currentStatus === 'exempted'
                    ? 'border-blue-600/40 bg-cordel-bg-light text-blue-700 dark:text-blue-400'
                    : 'border-[var(--finance-negative-border)] bg-[var(--finance-negative-bg)] text-[var(--finance-negative-text)]'
            }`}
          >
            <option value="unpaid">{t('treasury.statusPending')}</option>
            <option value="partial">{t('treasury.remainderToPay')}</option>
            <option value="en_cours">⏳ {t('treasury.statusPending')} (3x)</option>
            <option value="paid">
              {isHelloAssoPaid ? `✓ ${t('treasury.statusPaidOnline')}` : t('treasury.statusPaidCashCheck')}
            </option>
            <option value="exempted">{t('treasury.statusExempted')}</option>
          </select>
        </div>

        {(isHelloAssoPaid || member.helloAssoLastPayment) && (
          <div
            className="flex items-center gap-1 text-[7.5px] font-bold text-[var(--finance-positive-text)] bg-[var(--finance-positive-bg)] px-1.5 py-0.5 rounded border border-[var(--finance-positive-border)] select-none"
            title={t('treasury.cotHelloAssoRefTooltip', { ref: haRef, formula: haFormula, date: haDate }).trim()}
          >
            <span>💳</span>
            <span>
              {displayPaidAmount} ({t('treasury.statusPaidOnline')}{isEchelonne ? ' - 3x' : ''})
            </span>
          </div>
        )}
      </div>

      {feedback && (
        <div className="col-span-full">
          <TreasuryFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />
        </div>
      )}
    </div>
  );
}

export default React.memo(MemberTreasuryRow);
