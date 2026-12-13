import React, { useState } from 'react';
import { getArbitrageStatusLabel } from './commissionUtils';
import { useConfirm } from '../../../context/ConfirmContext';
import { useTranslation } from '../../LanguageContext';
import { useAssociationCurrency } from '../../../hooks/useAssociationCurrency';

/**
 * Sous-composant du tiroir « Budget & Dépenses ».
 * Gestion prévisionnelle, devis et soumission d'arbitrage avec devise dynamique de l'association.
 */
export default function CommissionBudgetSection({
  budget = {},
  onChangeBudget,
  canArbitrate = false,
  groupId = null
}) {
  const { t } = useTranslation();
  const { symbol, formatAmount } = useAssociationCurrency(groupId);
  const { prompt } = useConfirm();
  const [newDevisIntitule, setNewDevisIntitule] = useState('');
  const [newDevisMontant, setNewDevisMontant] = useState('');
  const [newDevisPrestataire, setNewDevisPrestataire] = useState('');

  const { demande = 0, alloue = 0, statusArbitrage = 'en_etude', motifRefus = '', devis = [] } = budget;
  const totalDevis = devis.reduce((sum, d) => sum + (Number(d.montant) || 0), 0);
  const suggestedValidatedAmount = alloue > 0 ? alloue : (demande > 0 ? demande : totalDevis);

  const handleDemanderArbitrage = () => {
    onChangeBudget({ ...budget, demande: demande > 0 ? demande : totalDevis, statusArbitrage: 'en_attente' });
  };

  const handleAddDevis = (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    if (!newDevisIntitule.trim() || !newDevisMontant) return;
    const newDevisItem = {
      id: `devis_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      intitule: newDevisIntitule.trim(),
      montant: Number(newDevisMontant) || 0,
      prestataire: newDevisPrestataire.trim() || '',
      status: 'recu'
    };
    const nextDevis = [...devis, newDevisItem];
    onChangeBudget({
      ...budget,
      devis: nextDevis,
      demande: demande === 0 ? nextDevis.reduce((sum, d) => sum + d.montant, 0) : demande
    });
    setNewDevisIntitule('');
    setNewDevisMontant('');
    setNewDevisPrestataire('');
  };

  return (
    <div className="flex flex-col gap-3 p-3 bg-cordel-bg/50 rounded-lg border border-encre-noire/20 text-xs">
      <div className="flex items-center justify-between">
        <h4 className="font-black uppercase text-encre-noire flex items-center gap-1.5">
          <span>💰</span> {t('eventCommissionsUi.budgetSectionTitle')}
        </h4>
        <span className={`px-2 py-0.5 rounded font-black text-[10px] border ${
          statusArbitrage === 'valide' ? 'bg-emerald-100 text-emerald-900 border-[var(--color-cordel-vert)]' :
          statusArbitrage === 'rejete' ? 'bg-rose-100 text-rose-900 border-[var(--color-cordel-rouge)]' :
          statusArbitrage === 'en_attente' ? 'bg-amber-100 text-amber-900 border-[var(--color-cordel-ocre)]' :
          'bg-stone-100 text-stone-700 border-stone-300'
        }`}>
          {getArbitrageStatusLabel(statusArbitrage, t)}
        </span>
      </div>

      {/* Synthèse des montants */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="p-2 bg-white rounded border border-encre-noire/20">
          <label className="text-[10px] font-bold text-stone-600 block">
            {t('eventCommissionsUi.budgetTotalQuotes')}
          </label>
          <span className="text-sm font-black text-encre-noire">{formatAmount(totalDevis)}</span>
        </div>
        <div className="p-2 bg-white rounded border border-encre-noire/20">
          <label className="text-[10px] font-bold text-stone-600 block">
            {t('eventCommissionsUi.budgetRequestedEnvelope')}
          </label>
          <div className="flex items-center gap-1 mt-0.5">
            <input
              type="number"
              min="0"
              step="10"
              value={demande}
              onChange={(e) => onChangeBudget({ ...budget, demande: Number(e.target.value) || 0 })}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); } }}
              className="w-full font-black text-xs px-1.5 py-0.5 rounded border border-encre-noire/20"
            />
            <span className="text-[11px] font-bold">{symbol}</span>
          </div>
        </div>
        <div className="p-2 bg-white rounded border border-encre-noire/20">
          <label className="text-[10px] font-bold text-stone-600 block">
            {t('eventCommissionsUi.budgetAllocatedEnvelope')}
          </label>
          <span className={`text-sm font-black ${alloue > 0 ? 'text-[var(--color-cordel-vert)]' : 'text-stone-500'}`}>
            {alloue > 0 ? formatAmount(alloue) : t('eventCommissionsUi.budgetNotSet')}
          </span>
        </div>
      </div>

      {statusArbitrage === 'rejete' && motifRefus && (
        <div className="p-2 rounded bg-rose-50 border border-[var(--color-cordel-rouge)] text-rose-800 text-[11px]">
          <strong>{t('eventCommissionsUi.budgetRefusalReasonLabel')}</strong> {motifRefus}
        </div>
      )}

      {/* Actions d'arbitrage (Trésorier vs Référent) */}
      {canArbitrate ? (
        <div className="p-2.5 rounded bg-white border border-encre-noire/20 flex flex-col gap-2">
          <label className="text-[10px] font-bold text-stone-600 uppercase">
            {t('eventCommissionsUi.budgetTreasuryArbitrationLabel')}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeBudget({ ...budget, alloue: suggestedValidatedAmount, statusArbitrage: 'valide', motifRefus: '' })}
              className="px-3 py-1 font-black rounded border border-encre-noire bg-[var(--color-cordel-vert)] text-white hover:opacity-90 shadow-xs"
            >
              ✅ {t('eventCommissionsUi.budgetValidateBtn', { amount: formatAmount(suggestedValidatedAmount) })}
            </button>
            <button
              type="button"
              onClick={async () => {
                const motif = await prompt({
                  title: t('eventCommissionsUi.budgetArbitratePromptTitle'),
                  message: t('eventCommissionsUi.budgetArbitratePromptMsg'),
                  defaultValue: motifRefus || '',
                  placeholder: t('eventCommissionsUi.budgetArbitratePromptPlaceholder'),
                  multiline: true,
                  confirmLabel: t('eventCommissionsUi.budgetArbitrateConfirmBtn'),
                  variant: 'danger',
                  badge: t('eventCommissionsUi.budgetArbitrateBadge')
                });
                if (motif !== null) onChangeBudget({ ...budget, statusArbitrage: 'rejete', motifRefus: motif.trim() });
              }}
              className="px-2.5 py-1 font-bold rounded border border-encre-noire bg-rose-100 text-rose-900 hover:bg-rose-200 cursor-pointer"
            >
              ⚠️ {t('eventCommissionsUi.budgetRejectRevisionBtn')}
            </button>
          </div>
        </div>
      ) : statusArbitrage !== 'valide' && (
        <button
          type="button"
          onClick={handleDemanderArbitrage}
          className="self-start px-3 py-1.5 font-black rounded border border-encre-noire bg-[var(--color-cordel-ocre)] text-white hover:opacity-90 transition-opacity flex items-center gap-1.5"
        >
          <span>📩</span> {t('eventCommissionsUi.budgetRequestArbitrationBtn')}
        </button>
      )}

      {/* Devis */}
      <div className="pt-2 border-t border-encre-noire/10 flex flex-col gap-2">
        <label className="font-bold text-[10px] uppercase text-stone-600">
          {t('eventCommissionsUi.budgetQuotesHeading')}
        </label>
        {devis.map((d) => (
          <div key={d.id} className="flex items-center justify-between p-1.5 bg-white rounded border border-stone-200">
            <div>
              <span className="font-bold">{d.intitule}</span>
              {d.prestataire && <span className="text-stone-500 text-[10px] ml-1.5">({d.prestataire})</span>}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-black">{formatAmount(Number(d.montant) || 0)}</span>
              <button
                type="button"
                onClick={() => onChangeBudget({ ...budget, devis: devis.filter((x) => x.id !== d.id) })}
                className="text-stone-400 hover:text-[var(--color-cordel-rouge)] text-[10px]"
              >
                ✕
              </button>
            </div>
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <input
            type="text"
            placeholder={t('eventCommissionsUi.budgetQuoteTitlePlaceholder')}
            value={newDevisIntitule}
            onChange={(e) => setNewDevisIntitule(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); handleAddDevis(); } }}
            className="flex-1 min-w-[120px] px-2 py-1 rounded border border-encre-noire/20 text-xs bg-white"
          />
          <input
            type="text"
            placeholder={t('eventCommissionsUi.budgetQuoteVendorPlaceholder')}
            value={newDevisPrestataire}
            onChange={(e) => setNewDevisPrestataire(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); handleAddDevis(); } }}
            className="w-28 px-2 py-1 rounded border border-encre-noire/20 text-xs bg-white"
          />
          <input
            type="number"
            placeholder={t('eventCommissionsUi.budgetQuoteAmountPlaceholder', { symbol })}
            value={newDevisMontant}
            onChange={(e) => setNewDevisMontant(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); handleAddDevis(); } }}
            className="w-20 px-2 py-1 rounded border border-encre-noire/20 text-xs bg-white"
          />
          <button
            type="button"
            onClick={handleAddDevis}
            disabled={!newDevisIntitule.trim() || !newDevisMontant}
            className="px-2.5 py-1 font-bold rounded border border-encre-noire bg-stone-100 hover:bg-stone-200 disabled:opacity-40 cursor-pointer"
          >
            {t('eventCommissionsUi.budgetAddQuoteBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
