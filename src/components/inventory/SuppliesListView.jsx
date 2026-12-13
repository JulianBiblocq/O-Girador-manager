import React, { useState, useMemo } from 'react';
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';
import useConfirm from '../../hooks/useConfirm';
import { useTranslation } from '../LanguageContext';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import SupplyFormCard from './SupplyFormCard';
import {
  translateLutherieUnit,
  translateLutherieDomain
} from './lutherieDisplayUtils';

const buildEmptySupplyForm = (domaine) => ({
  nom: '',
  domaine: domaine || 'lutherie',
  categorie: '',
  quantiteStock: 0,
  unite: 'unités',
  seuilCritique: 0,
  prixUnitaire: '',
  conditionnementAchat: '',
  fournisseur: '',
  referenceFournisseur: '',
  urlFournisseur: '',
  notes: ''
});

/**
 * Gestionnaire des stocks de matières premières et fournitures d'atelier.
 * Partagé entre les pôles Lutherie (`domaine="lutherie"`) et Costumerie (`domaine="costumerie"`).
 */
export default function SuppliesListView({
  supplies,
  loading,
  addSupply,
  updateSupply,
  deleteSupply,
  adjustSupplyStock,
  domaine,
  models = []
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const { symbol: currencySymbol, formatAmount } = useAssociationCurrency();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [craftFilter, setCraftFilter] = useState('all');
  const [formData, setFormData] = useState(() => buildEmptySupplyForm(domaine));
  const [submitting, setSubmitting] = useState(false);

  const tutorialSupplies = useMemo(() => {
    const set = new Set();
    (models || []).forEach((m) => {
      (m.parts || []).forEach((p) => {
        (p.materiels || []).forEach((mat) => mat?.trim() && set.add(mat.trim()));
        (p.chapitres || []).forEach((c) => {
          (c.materiaux || []).forEach((mat) => mat?.trim() && set.add(mat.trim()));
        });
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [models]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleEdit = (supply) => {
    setFormData({
      nom: supply.nom || '',
      domaine: supply.domaine || (supply.categorie?.toLowerCase().includes('artisanat') || supply.categorie?.toLowerCase().includes('reliure') ? 'artisanat' : (domaine || 'lutherie')),
      categorie: supply.categorie || '',
      quantiteStock: supply.quantiteStock || 0,
      unite: supply.unite || 'unités',
      seuilCritique: supply.seuilCritique || 0,
      prixUnitaire: supply.prixUnitaire ?? '',
      conditionnementAchat: supply.conditionnementAchat || '',
      fournisseur: supply.fournisseur || '',
      referenceFournisseur: supply.referenceFournisseur || '',
      urlFournisseur: supply.urlFournisseur || '',
      notes: supply.notes || ''
    });
    setEditingId(supply.id);
    setIsAdding(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nom) return;
    setSubmitting(true);
    const targetDomaine = formData.domaine || domaine || 'lutherie';
    const payload = {
      ...formData,
      domaine: targetDomaine,
      prixUnitaire: formData.prixUnitaire === '' ? null : Number(formData.prixUnitaire)
    };
    const ok = editingId
      ? await updateSupply(editingId, payload)
      : await addSupply(payload);
    setSubmitting(false);
    if (!ok) {
      showToast(t('lutherie.alertSaveSupplyError'), 'error');
      return;
    }
    setIsAdding(false);
    setEditingId(null);
    setFormData(buildEmptySupplyForm(domaine));
  };

  const handleDelete = async (id, nom) => {
    if (await confirm(t('lutherieUi.confirmDeleteItem', { name: nom }))) {
      await deleteSupply(id);
    }
  };

  const handleOrderSupply = async (supply) => {
    const rawUrl = (supply.urlFournisseur || '').trim();
    if (rawUrl) {
      const finalUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      window.open(finalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    const wantEdit = await confirm(t('lutherieUi.confirmAddSupplierLink', { name: supply.nom }));
    if (wantEdit) handleEdit(supply);
  };

  const displayedSupplies = useMemo(() => {
    return supplies.filter((s) => {
      if (craftFilter === 'all') return true;
      const sDomaine = s.domaine || (s.categorie?.toLowerCase().includes('artisanat') || s.categorie?.toLowerCase().includes('reliure') ? 'artisanat' : (domaine || 'lutherie'));
      return sDomaine === craftFilter;
    });
  }, [supplies, craftFilter, domaine]);

  const handleToggleAdd = () => {
    if (isAdding) {
      setIsAdding(false);
      setEditingId(null);
      setFormData(buildEmptySupplyForm(domaine));
    } else {
      setIsAdding(true);
    }
  };

  if (loading) {
    return <div className="p-4 text-center text-cordel-master-dark">{t('lutherie.loadingSupplies')}</div>;
  }

  const isCostumerie = domaine === 'costumerie';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-cordel-bg border-2 border-encre-noire p-3 shadow-[3px_3px_0px_0px_#181716] rounded gap-2">
        <h3 className="text-sm font-extrabold tracking-wider text-cordel-wood uppercase">
          {t('lutherie.materialsAndAccessoriesStockTitle', { count: displayedSupplies.length })}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={craftFilter}
            onChange={(e) => setCraftFilter(e.target.value)}
            className="theme-input text-xs bg-white py-1.5 px-2 font-bold cursor-pointer"
          >
            <option value="all">{t('lutherie.craftDomainAll')}</option>
            {isCostumerie ? (
              <option value="costumerie">{t('lutherie.craftDomainCostumerie')}</option>
            ) : (
              <option value="lutherie">{t('lutherie.filterCategoryLutherie')}</option>
            )}
            <option value="artisanat">{t('lutherie.filterCategoryArtisanat')}</option>
          </select>
          <CordelButton variant="default" onClick={handleToggleAdd} className="text-xs font-bold px-3 py-1.5">
            {isAdding
              ? t('common.cancel')
              : editingId
                ? t('lutherieUi.editingModeLabel')
                : (isCostumerie ? t('costumerie.btnAddSupply') : t('lutherie.btnAddSupply'))}
          </CordelButton>
        </div>
      </div>

      {isAdding && (
        <SupplyFormCard
          editingId={editingId}
          domaine={domaine}
          formData={formData}
          supplies={supplies}
          tutorialSupplies={tutorialSupplies}
          submitting={submitting}
          currencySymbol={currencySymbol}
          onChange={handleChange}
          onSelectTutorialSupply={(s) => setFormData((prev) => ({ ...prev, nom: s }))}
          onSubmit={handleSubmit}
        />
      )}

      {displayedSupplies.length > 0 ? (
        <div className="w-full overflow-x-auto border-2 border-encre-noire bg-cordel-bg-light rounded shadow-[3px_3px_0px_0px_#181716]">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="bg-cordel-bg border-b-2 border-encre-noire text-[10px] font-extrabold uppercase text-cordel-master-dark">
                <th className="p-3 border-r border-encre-noire/20">{t('lutherie.thArticle')}</th>
                <th className="p-3 border-r border-encre-noire/20 text-center">{t('lutherie.thCategory')}</th>
                <th className="p-3 border-r border-encre-noire/20 text-center">{t('lutherie.thStock')}</th>
                <th className="p-3 border-r border-encre-noire/20 text-center">{t('lutherie.thSupplier')}</th>
                <th className="p-3 text-center">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {displayedSupplies.map((supply) => {
                const isCritical = supply.quantiteStock <= supply.seuilCritique;
                const isFromTutorial = tutorialSupplies.some((s) => s.toLowerCase().trim() === supply.nom.toLowerCase().trim());
                const unitPrice = Number(supply.prixUnitaire);
                const hasPrice = Number.isFinite(unitPrice) && unitPrice > 0;
                const translatedUnit = translateLutherieUnit(supply.unite, t);
                return (
                  <tr key={supply.id} className="border-b border-dashed border-encre-noire/20 hover:bg-white/50 transition-colors">
                    <td className="p-3 border-r border-encre-noire/10">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-encre-noire text-sm">{supply.nom}</span>
                        {isFromTutorial && (
                          <span className="text-[8.5px] font-black uppercase tracking-wider text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                            {t('lutherie.tutoVaralBadge')}
                          </span>
                        )}
                      </div>
                      {supply.notes && <div className="text-[10px] text-cordel-master-dark italic mt-0.5">{supply.notes}</div>}
                    </td>
                    <td className="p-3 border-r border-encre-noire/10 text-center">
                      <span className="inline-block px-2 py-0.5 bg-cordel-wood/10 text-cordel-wood rounded text-[10px] font-bold">
                        {supply.categorie || '-'}
                      </span>
                    </td>
                    <td className="p-3 border-r border-encre-noire/10">
                      <div className="flex flex-col items-center gap-2">
                        <div className={`flex items-center gap-2 px-3 py-1 rounded border-2 font-black text-sm ${
                          isCritical
                            ? 'bg-cordel-rouge/10 border-cordel-rouge text-cordel-rouge'
                            : 'bg-cordel-vert/10 border-cordel-vert text-cordel-vert'
                        }`}>
                          <button type="button" onClick={() => adjustSupplyStock(supply.id, -1)} className="hover:opacity-70 active:scale-95 px-1">-</button>
                          <span>{supply.quantiteStock} {translatedUnit}</span>
                          <button type="button" onClick={() => adjustSupplyStock(supply.id, 1)} className="hover:opacity-70 active:scale-95 px-1">+</button>
                        </div>
                        {hasPrice && (
                          <span className="text-[9.5px] font-bold text-stone-600">
                            {formatAmount(unitPrice)} / {translatedUnit}
                          </span>
                        )}
                        {isCritical && (
                          <span className="text-[9px] uppercase font-bold text-cordel-rouge">{t('lutherie.criticalStockBadge')}</span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 border-r border-encre-noire/10 text-center">
                      <div className="text-xs font-bold text-encre-noire">{supply.fournisseur || '-'}</div>
                      {supply.conditionnementAchat && <div className="text-[10px] text-cordel-master-dark">{supply.conditionnementAchat}</div>}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex flex-col items-center gap-2">
                        {isCritical && (
                          <button
                            type="button"
                            className={`w-full px-2 py-1 text-white rounded text-[10px] font-bold uppercase tracking-wider shadow-[1px_1px_0px_0px_#181716] hover:brightness-110 active:translate-y-[1px] active:shadow-none flex items-center justify-center gap-1 transition-all ${
                              supply.urlFournisseur?.trim() ? 'bg-cordel-vert' : 'bg-cordel-ocre'
                            }`}
                            onClick={() => handleOrderSupply(supply)}
                            title={
                              supply.urlFournisseur?.trim()
                                ? t('lutherieUi.orderAtSupplierTitle', { supplier: supply.fournisseur || t('lutherieUi.defaultSupplierLabel') })
                                : t('lutherieUi.noSupplierUrlTitle')
                            }
                          >
                            <span>{t('lutherie.btnOrder')}</span>
                            {supply.urlFournisseur?.trim() && <span className="text-[9px]">↗</span>}
                          </button>
                        )}
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            type="button"
                            onClick={() => handleEdit(supply)}
                            className="text-[10px] p-1.5 bg-cordel-wood/10 text-cordel-wood rounded hover:bg-cordel-wood/20 transition-colors font-bold uppercase"
                            title={t('lutherie.titleEditSupply')}
                          >
                            {t('lutherie.titleEditSupply')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(supply.id, supply.nom)}
                            className="p-1.5 bg-cordel-rouge/10 text-cordel-rouge rounded hover:bg-cordel-rouge/20 transition-colors"
                            title={t('lutherie.titleDeleteSupply')}
                          >
                            <XiloClose size={14} />
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center p-6 text-sm text-cordel-master-dark border-2 border-dashed border-cordel-master-dark/30 rounded bg-cordel-bg-light">
          {t('lutherie.noSupplyRegisteredForDomain', { domaine: translateLutherieDomain(domaine || 'lutherie', t) })}
        </div>
      )}

      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
