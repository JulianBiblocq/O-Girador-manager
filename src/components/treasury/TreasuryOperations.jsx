import React, { useState, useEffect, useMemo } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import EmptyState from '../EmptyState';
import Tooltip from '../Tooltip';
import useConfirm from '../../hooks/useConfirm';
import { getEffectiveTransactionDate } from '../../hooks/useTreasury';
import { useTranslation } from '../LanguageContext';
import { findDuplicateHelloAssoTransactions } from '../../utils/treasuryDeduplication';
import { purgeAndRebuildHelloAssoTransactions } from '../../services/helloAssoService';
import { formatCurrencyAmount, getCurrencySymbol } from '../../utils/treasuryMathUtils';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import TreasuryFeedbackBanner from './TreasuryFeedbackBanner';
import { db } from '../../firebase';

export default function TreasuryOperations({
  transactions,
  savingTx,
  handleAddTx,
  handleDeleteTx,
  associationSettings,
  handleSaveAssociationSettings
}) {
  const { t, locale } = useTranslation();
  const { confirm } = useConfirm();
  const { feedback, showFeedback, clearFeedback } = useFeedbackBanner(6000);
  const currencySymbol = getCurrencySymbol(associationSettings);
  const fmtMoney = (val) => formatCurrencyAmount(val, { currency: associationSettings, locale });

  const defaultCategories = ['Matériel', 'Intervenant', 'Local', 'Subvention', 'Don', 'Autre'];
  const categories = Array.isArray(associationSettings?.categoriesTransactions)
    ? associationSettings.categoriesTransactions
    : defaultCategories;

  const getCategoryLabel = (cat) => {
    if (!cat) return '';
    const upper = String(cat).toUpperCase();
    if (upper === 'MATÉRIEL' || upper === 'MATERIEL') return t('treasury.catMaterial');
    if (upper === 'COTISATION' || upper === 'COTISATIONS') return t('treasury.tagCotisations');
    return cat;
  };

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [txForm, setTxForm] = useState({
    date: new Date().toISOString().split('T')[0],
    type: 'depense',
    montant: '',
    categorie: categories[0] || 'Matériel',
    libelle: ''
  });

  const [documentFile, setDocumentFile] = useState(null);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isPurgingDuplicates, setIsPurgingDuplicates] = useState(false);

  const duplicatesInfo = useMemo(
    () => findDuplicateHelloAssoTransactions(transactions),
    [transactions]
  );

  useEffect(() => {
    if (categories.length > 0 && !categories.includes(txForm.categorie)) {
      setTxForm((prev) => ({ ...prev, categorie: categories[0] }));
    }
  }, [categories]);

  const handleAddNewCategory = async () => {
    if (!newCategoryName.trim()) return;
    const catName = newCategoryName.trim();
    if (categories.includes(catName)) {
      showFeedback('error', t('treasury.opsCategoryExists'));
      return;
    }
    try {
      await handleSaveAssociationSettings({ categoriesTransactions: [...categories, catName] });
      setTxForm((prev) => ({ ...prev, categorie: catName }));
      setNewCategoryName('');
      setIsAddingCategory(false);
      showFeedback('success', t('treasury.opsCategoryCreated'));
    } catch (err) {
      showFeedback('error', t('treasury.opsCategoryError', { error: err.message || err }));
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!txForm.montant || !txForm.libelle) return;
    try {
      await handleAddTx(txForm, documentFile);
      setTxForm((prev) => ({ ...prev, montant: '', libelle: '' }));
      setDocumentFile(null);
      showFeedback('success', t('treasury.opsSavedSuccess'));
    } catch (err) {
      showFeedback('error', err.message || t('treasury.opsSaveError'));
    }
  };

  const onDelete = async (txId) => {
    const isOk = await confirm({
      title: t('common.deleteConfirmTitle'),
      message: t('common.deleteConfirmMessage'),
      confirmText: t('common.yesDelete'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!isOk) return;
    try {
      await handleDeleteTx(txId);
      showFeedback('success', t('treasury.opsDeletedSuccess'));
    } catch (err) {
      showFeedback('error', err.message || t('treasury.opsDeleteError'));
    }
  };

  const handlePurgeDuplicates = async () => {
    const isOk = await confirm({
      title: t('treasury.opsPurgeConfirmTitle'),
      message: t('treasury.opsPurgeConfirmMsg'),
      confirmText: t('treasury.opsPurgeConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!isOk) return;
    setIsPurgingDuplicates(true);
    try {
      const targetGroupId = associationSettings?.id || associationSettings?.groupId || '';
      if (!targetGroupId) throw new Error(t('treasury.opsMissingGroupId'));
      const res = await purgeAndRebuildHelloAssoTransactions(db, targetGroupId);
      if (res.success) {
        showFeedback('success', t('treasury.opsPurgeSuccess', { deleted: res.deletedCount, rebuilt: res.rebuiltCount }));
      } else {
        showFeedback('error', t('treasury.opsPurgeError', { error: res.error || 'Error' }));
      }
    } catch (err) {
      showFeedback('error', t('treasury.opsPurgeError', { error: err.message || err }));
    } finally {
      setIsPurgingDuplicates(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      <TreasuryFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />

      {/* Zone Supérieure : Encart compact repliable "+ Nouvelle écriture" */}
      <CordelCard variant="default" useExtremeBorder={false} className="p-3 sm:p-4 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h4 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1.5">
              <span>{t('treasury.btnAddOperation')}</span>
              <Tooltip text={t('treasury.opsTooltipAdd')} />
            </h4>
            {isFormOpen && (
              <span className="text-[9px] uppercase font-bold text-cordel-master-dark/60 bg-cordel-bg-light px-2 py-0.5 rounded border border-encre-noire/15">
                {t('treasury.opsActiveInputBadge')}
              </span>
            )}
          </div>
          <CordelButton
            type="button"
            variant={isFormOpen ? 'ocre' : 'default'}
            onClick={() => setIsFormOpen(!isFormOpen)}
            useExtremeBorder={false}
            className="text-[10px] sm:text-xs py-1.5 px-3 font-black uppercase tracking-wider flex items-center gap-1.5 self-start sm:self-auto"
          >
            {isFormOpen ? t('treasury.opsCloseFormBtn') : t('treasury.opsOpenFormBtn')}
          </CordelButton>
        </div>

        {isFormOpen && (
          <form onSubmit={onSubmit} className="mt-4 pt-3 border-t border-dashed border-cordel-master-dark/15 flex flex-col gap-3 text-left">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('treasury.fieldDate')}</label>
                <input
                  type="date"
                  value={txForm.date}
                  onChange={(e) => setTxForm((prev) => ({ ...prev, date: e.target.value }))}
                  required
                  disabled={savingTx}
                  className="theme-input w-full text-xs font-bold"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('common.type') || 'Type'}</label>
                <select
                  value={txForm.type}
                  onChange={(e) => setTxForm((prev) => ({ ...prev, type: e.target.value }))}
                  required
                  disabled={savingTx}
                  className="theme-input w-full text-xs font-bold bg-cordel-bg-light"
                >
                  <option value="depense">{t('treasury.categoryExpense')}</option>
                  <option value="recette">{t('treasury.categoryIncome')}</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex justify-between items-center select-none">
                  <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('treasury.fieldCategory')}</label>
                  <button
                    type="button"
                    onClick={() => setIsAddingCategory(!isAddingCategory)}
                    className="text-[8px] font-black uppercase text-cordel-wood hover:underline cursor-pointer"
                  >
                    {isAddingCategory ? t('common.cancel') : t('treasury.btnNewCategory')}
                  </button>
                </div>

                {isAddingCategory ? (
                  <div className="flex gap-1.5 mt-0.5">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder={t('treasury.opsNewCategoryPlaceholder')}
                      className="theme-input text-xs flex-1 py-1 px-2 font-semibold"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleAddNewCategory}
                      className="text-[9px] font-black bg-cordel-wood text-cordel-bg-light border border-[var(--theme-border)] px-2.5 py-1 rounded shadow-[1px_1px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:bg-opacity-95 cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                ) : (
                  <select
                    value={txForm.categorie}
                    onChange={(e) => setTxForm((prev) => ({ ...prev, categorie: e.target.value }))}
                    required
                    disabled={savingTx}
                    className="theme-input w-full text-xs font-bold bg-cordel-bg-light"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>{getCategoryLabel(cat)}</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('treasury.fieldAmount')}</label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  placeholder={`0.00 ${currencySymbol}`}
                  value={txForm.montant}
                  onChange={(e) => setTxForm((prev) => ({ ...prev, montant: e.target.value }))}
                  required
                  disabled={savingTx}
                  className="theme-input w-full text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-7 flex flex-col gap-1">
                <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">{t('treasury.fieldLabel')}</label>
                <input
                  type="text"
                  placeholder={t('treasury.labelPlaceholder')}
                  value={txForm.libelle}
                  onChange={(e) => setTxForm((prev) => ({ ...prev, libelle: e.target.value }))}
                  required
                  disabled={savingTx}
                  className="theme-input w-full text-xs"
                />
              </div>

              <div className="lg:col-span-5 flex flex-col gap-1">
                <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark flex justify-between items-center">
                  <span>{t('treasury.fieldReceipt')}</span>
                  <span className="text-[8px] font-normal italic opacity-60">{t('treasury.uploadReceiptNotice')}</span>
                </label>
                <div className="flex items-center gap-2 mt-0.5">
                  <label className="text-[9px] font-black uppercase tracking-wider bg-cordel-wood text-cordel-bg-light border border-[var(--theme-border)] px-2.5 py-1.5 rounded shadow-[1px_1px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer shrink-0 select-none">
                    📁 {t('treasury.chooseFileBtn')}
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => setDocumentFile(e.target.files?.[0] || null)}
                      disabled={savingTx}
                      className="hidden"
                    />
                  </label>
                  <span className="text-[10px] text-stone-600 dark:text-stone-300 truncate flex-1 min-w-0">
                    {documentFile ? `📎 ${documentFile.name}` : t('treasury.noFileChosen')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <CordelButton
                type="submit"
                variant="ocre"
                useExtremeBorder={true}
                disabled={savingTx}
                className="text-xs py-2 px-6 font-bold uppercase tracking-wider"
              >
                {savingTx ? t('treasury.btnSavingEllipsis') : t('treasury.btnSaveOperation')}
              </CordelButton>
            </div>
          </form>
        )}
      </CordelCard>

      {duplicatesInfo.duplicateIds.length > 0 && (
        <CordelCard variant="ocre" useExtremeBorder={false} className="p-3 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
          <div className="flex items-center gap-2.5">
            <span className="text-xl shrink-0">🧹</span>
            <div>
              <h5 className="text-xs font-black uppercase tracking-wide text-cordel-wood">
                {t('treasury.opsDuplicatesTitle', { count: duplicatesInfo.duplicateIds.length })}
              </h5>
              <p className="text-[10px] opacity-80 font-semibold leading-relaxed">
                {t('treasury.opsDuplicatesDesc')}
              </p>
            </div>
          </div>
          <CordelButton
            type="button"
            variant="default"
            onClick={handlePurgeDuplicates}
            disabled={isPurgingDuplicates}
            className="py-1.5 px-4 text-xs font-black uppercase tracking-wider shrink-0 !bg-cordel-wood !text-cordel-bg-light"
          >
            {isPurgingDuplicates ? t('treasury.opsPurgingShort') : t('treasury.opsCleanDuplicatesBtn')}
          </CordelButton>
        </CordelCard>
      )}

      {/* Journal des opérations */}
      <div className="w-full">
        <CordelCard variant="default" useExtremeBorder={true} className="p-4 w-full">
          <h4 className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/15 pb-1 mb-3 text-left flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <span>{t('treasury.operationsJournalTitle')}</span>
              <Tooltip text={t('treasury.opsTooltipJournal')} />
            </div>
            <div className="flex items-center gap-2">
              {transactions.length > 0 && (
                <span className="text-[9px] font-black text-cordel-master-dark/60 bg-cordel-bg-light px-2 py-0.5 rounded border border-encre-noire/15">
                  {transactions.length > 1
                    ? t('treasury.entriesCountPlural', { count: transactions.length })
                    : t('treasury.entriesCount', { count: transactions.length })}
                </span>
              )}
              <button
                type="button"
                onClick={handlePurgeDuplicates}
                disabled={isPurgingDuplicates}
                title={t('treasury.opsCleanHelloAssoTitle')}
                className="text-[9px] font-bold text-cordel-wood hover:text-amber-800 bg-cordel-bg-light hover:bg-amber-50 border border-cordel-wood/30 px-2 py-0.5 rounded shadow-[1px_1px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer"
              >
                {isPurgingDuplicates ? '...' : `🧹 ${t('treasury.opsCleanHelloAssoBtn')}`}
              </button>
            </div>
          </h4>

          {transactions.length === 0 ? (
            <EmptyState icon="💰" title={t('treasury.noOperationsFound')} description={t('treasury.opsEmptyDesc')} />
          ) : (
            <div className="flex flex-col gap-2 max-h-[650px] overflow-y-auto pr-1">
              <div className="grid grid-cols-12 gap-2 text-[9px] font-extrabold uppercase tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/15 pb-1 px-1">
                <div className="col-span-2 lg:col-span-1 text-left">{t('treasury.fieldDate')}</div>
                <div className="col-span-3 lg:col-span-2 text-left">{t('treasury.fieldCategory')}</div>
                <div className="col-span-4 lg:col-span-5 text-left">{t('treasury.fieldLabel')}</div>
                <div className="col-span-1 lg:col-span-2 text-center">{t('treasury.fieldReceipt')}</div>
                <div className="col-span-2 lg:col-span-1 text-right">{t('treasury.fieldAmount')}</div>
                <div className="col-span-1 text-center"></div>
              </div>

              {transactions.map((tx) => {
                const effectiveDate = getEffectiveTransactionDate(tx);
                const txDateStr = effectiveDate
                  ? effectiveDate.toISOString().split('T')[0]
                  : (typeof tx.date === 'string' && tx.date && !tx.date.includes('[object') ? tx.date.substring(0, 10) : '—');
                const displayLibelle = typeof tx.libelle === 'string' && tx.libelle.includes('Paiement HelloAsso')
                  ? tx.libelle.replace('Paiement HelloAsso', t('treasury.helloassoPaymentLabel'))
                  : tx.libelle;
                return (
                  <div key={tx.id} className="grid grid-cols-12 gap-2 items-center text-xs border-b border-dashed border-encre-noire/5 py-2.5 px-1 hover:bg-cordel-hover/10 rounded">
                    <div className="col-span-2 lg:col-span-1 font-semibold text-left text-[11px]">{txDateStr}</div>
                    <div className="col-span-3 lg:col-span-2 text-left">
                      <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] px-1.5 py-0.5">
                        {getCategoryLabel(tx.categorie)}
                      </span>
                    </div>
                    <div className="col-span-4 lg:col-span-5 font-bold text-encre-noire dark:text-cordel-bg-light text-left break-words leading-snug" title={displayLibelle}>
                      {displayLibelle}
                    </div>
                    <div className="col-span-1 lg:col-span-2 text-center">
                      {tx.justificatifUrl ? (
                        <a
                          href={tx.justificatifUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[9px] font-black text-amber-900 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/40 border border-amber-600/40 px-2 py-0.5 rounded hover:underline cursor-pointer"
                          title={tx.justificatifNom || t('treasury.viewReceipt')}
                        >
                          📎 <span className="hidden sm:inline">{t('treasury.viewReceipt')}</span>
                        </a>
                      ) : (
                        <span className="text-[9px] text-neutral-400 italic" title={t('treasury.noReceipt')}>{t('treasury.noReceipt')}</span>
                      )}
                    </div>
                    <div className={`col-span-2 lg:col-span-1 text-right font-black ${tx.type === 'recette' ? 'text-[var(--finance-positive-text)]' : 'text-[var(--finance-negative-text)]'}`}>
                      {tx.type === 'recette' ? '+' : '-'}{fmtMoney(tx.montant)}
                    </div>
                    <div className="col-span-1 text-center">
                      <button
                        type="button"
                        onClick={() => onDelete(tx.id)}
                        className="text-[var(--finance-negative-text)] hover:opacity-80 font-bold hover:underline select-none text-[10px] cursor-pointer"
                        title={t('common.delete')}
                      >
                        ❌
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CordelCard>
      </div>
    </div>
  );
}
