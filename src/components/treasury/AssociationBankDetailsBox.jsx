import React, { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelCard from '../CordelCard';
import TreasuryFeedbackBanner from './TreasuryFeedbackBanner';
import { useTranslation } from '../LanguageContext';
import { useAutoClearFlag, useFeedbackBanner } from '../../hooks/useFeedbackBanner';

/**
 * Encart rétractable affichant les coordonnées bancaires (IBAN, BIC, Titulaire) de l'association.
 */
export default function AssociationBankDetailsBox({
  groupId,
  associationData = null,
  defaultOpen = false,
  customVirementLabel = ''
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [assocData, setAssocData] = useState(associationData);
  const [copiedIban, triggerCopiedIban] = useAutoClearFlag(2000);
  const [copiedLabel, triggerCopiedLabel] = useAutoClearFlag(2000);
  const { feedback, showFeedback, clearFeedback } = useFeedbackBanner(5000);

  // Synchronisation en temps réel si les données ne sont pas passées en props
  useEffect(() => {
    if (associationData) {
      setAssocData(associationData);
      return;
    }
    if (!groupId) return;

    const assocRef = doc(db, 'associations', groupId);
    const unsubscribe = onSnapshot(assocRef, (docSnap) => {
      if (docSnap.exists()) setAssocData(docSnap.data());
    }, (err) => {
      console.warn("AssociationBankDetailsBox - Erreur onSnapshot association :", err);
    });

    return () => unsubscribe();
  }, [groupId, associationData]);

  const iban = assocData?.ribIban || assocData?.iban || assocData?.bankDetails?.iban || '';
  const bic = assocData?.bic || assocData?.bankBic || assocData?.bankDetails?.bic || '';
  const titulaire = assocData?.titulaireCompte || assocData?.nomOfficiel || assocData?.nom || '';

  const handleCopyIban = async () => {
    if (!iban) return;
    try {
      await navigator.clipboard.writeText(iban.replace(/\s+/g, ''));
      triggerCopiedIban(true);
    } catch (err) {
      console.error("Erreur copie IBAN :", err);
      showFeedback(t('treasury.bankBoxIbanCopyFallback', { iban }), 'info', 6000);
    }
  };

  const handleCopyLabel = async () => {
    if (!customVirementLabel) return;
    try {
      await navigator.clipboard.writeText(customVirementLabel);
      triggerCopiedLabel(true);
    } catch (err) {
      console.error("Erreur copie libellé :", err);
    }
  };

  return (
    <CordelCard variant="default" useExtremeBorder={false} className="p-3 bg-[var(--cordel-card-bg)] text-left transition-all">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between gap-2 text-xs font-black uppercase tracking-wider text-cordel-wood cursor-pointer select-none text-left"
      >
        <span className="flex items-center gap-1.5">🏦 {t('treasury.bankBoxTitle')}</span>
        <span className="text-sm font-bold transition-transform duration-200" style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}>
          ▾
        </span>
      </button>

      {isOpen && (
        <div className="mt-2.5 pt-2.5 border-t border-dashed border-cordel-master-dark/15 flex flex-col gap-2.5 text-xs animate-fadeIn">
          <TreasuryFeedbackBanner feedback={feedback} onClose={clearFeedback} />
          {!iban ? (
            <div className="text-[10px] text-[var(--color-cordel-ocre)] bg-[var(--color-cordel-ocre)]/10 p-2.5 rounded border border-dashed border-[var(--color-cordel-ocre)]/30 italic font-semibold">
              ℹ️ {t('treasury.bankBoxMissingNotice')}
            </div>
          ) : (
            <>
              {titulaire && (
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-0.5">
                  <span className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark/70">{t('treasury.bankBoxHolderLabel')}</span>
                  <span className="font-black text-[var(--theme-text)]">{titulaire}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 bg-[var(--theme-input-bg)] p-2 rounded border border-cordel-master-dark/15">
                <div className="flex flex-col">
                  <span className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark/70">{t('treasury.bankBoxIbanLabel')}</span>
                  <span className="font-mono text-xs font-bold text-[var(--theme-text)] tracking-wider select-all">{iban}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyIban}
                  className={`px-2.5 py-1 text-[9px] font-black uppercase tracking-wider rounded border transition-all cursor-pointer shrink-0 select-none ${
                    copiedIban
                      ? 'bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border-[var(--finance-positive-border)] shadow-sm'
                      : 'bg-[var(--theme-primary)] text-white border-[var(--theme-border)] hover:brightness-110 shadow-[1px_1px_0px_0px_var(--theme-border)]'
                  }`}
                >
                  {copiedIban ? t('treasury.bankBoxIbanCopied') : `📋 ${t('treasury.bankBoxCopyIban')}`}
                </button>
              </div>

              {bic && (
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-0.5">
                  <span className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark/70">{t('treasury.bankBoxBicLabel')}</span>
                  <span className="font-mono text-[11px] font-bold text-[var(--theme-text)]">{bic}</span>
                </div>
              )}

              {customVirementLabel && (
                <div className="bg-[var(--color-cordel-ocre)]/10 border border-dashed border-[var(--color-cordel-ocre)]/30 p-2 rounded flex flex-col gap-1 mt-1">
                  <span className="text-[9px] uppercase font-black text-[var(--color-cordel-ocre)]">⚠️ {t('treasury.bankBoxRequiredLabel')}</span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-black text-cordel-wood bg-[var(--theme-input-bg)] px-1.5 py-0.5 rounded border border-[var(--color-cordel-ocre)]/20 select-all">
                      {customVirementLabel}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyLabel}
                      className="text-[8.5px] font-bold uppercase tracking-wider text-cordel-master-dark hover:underline cursor-pointer shrink-0"
                    >
                      {copiedLabel ? t('treasury.bankBoxCopiedShort') : t('treasury.bankBoxCopyLabel')}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </CordelCard>
  );
}
