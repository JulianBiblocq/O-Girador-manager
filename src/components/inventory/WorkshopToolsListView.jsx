import React, { useState, useMemo } from 'react';
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';
import useConfirm from '../../hooks/useConfirm';
import { useTranslation } from '../LanguageContext';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import WorkshopToolFormCard from './WorkshopToolFormCard';

const buildEmptyToolForm = (domaine) => ({
  nom: '',
  domaine: domaine || 'lutherie',
  isResident: true,
  emplacement: '',
  etat: 'bon',
  prixAchat: ''
});

/**
 * Inventaire et gestion de l'outillage d'atelier (résident au local ou mobile).
 * Partagé entre les pôles Lutherie (`domaine="lutherie"`) et Costumerie (`domaine="costumerie"`).
 */
export default function WorkshopToolsListView({
  tools,
  loading,
  addTool,
  updateTool,
  deleteTool,
  domaine,
  models = [],
  membersList = []
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const { symbol: currencySymbol, formatAmount } = useAssociationCurrency();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterResident, setFilterResident] = useState('all');
  const [craftFilter, setCraftFilter] = useState('all');
  const [formData, setFormData] = useState(() => buildEmptyToolForm(domaine));
  const [submitting, setSubmitting] = useState(false);

  const tutorialTools = useMemo(() => {
    const set = new Set();
    (models || []).forEach((m) => {
      (m.parts || []).forEach((p) => {
        (p.outils || []).forEach((o) => o?.trim() && set.add(o.trim()));
        (p.chapitres || []).forEach((c) => {
          (c.outils || []).forEach((o) => o?.trim() && set.add(o.trim()));
        });
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [models]);

  const suggestedLocations = useMemo(() => {
    const locs = [
      t('lutherieUi.suggestedLocAssoc'),
      t('lutherieUi.suggestedLocCabinet'),
      t('lutherieUi.suggestedLocWorkbench')
    ];
    (membersList || []).forEach((mem) => {
      const name = mem.prenom || mem.nom_complet || mem.nom;
      if (name) locs.push(t('lutherieUi.suggestedLocMemberWorkshop', { name }));
    });
    return locs;
  }, [membersList, t]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleEdit = (tool) => {
    setFormData({
      nom: tool.nom || '',
      domaine: tool.domaine || (tool.categorie?.toLowerCase().includes('artisanat') || tool.categorie?.toLowerCase().includes('reliure') ? 'artisanat' : (domaine || 'lutherie')),
      isResident: typeof tool.isResident !== 'undefined' ? tool.isResident : true,
      emplacement: tool.emplacement || '',
      etat: tool.etat || 'bon',
      prixAchat: tool.prixAchat ?? ''
    });
    setEditingId(tool.id);
    setIsAdding(true);
  };

  const handleToggleAdd = () => {
    if (isAdding) {
      setIsAdding(false);
      setEditingId(null);
      setFormData(buildEmptyToolForm(domaine));
    } else {
      setIsAdding(true);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nom) return;
    setSubmitting(true);
    const targetDomaine = formData.domaine || domaine || 'lutherie';
    const payload = {
      ...formData,
      domaine: targetDomaine,
      prixAchat: formData.prixAchat === '' ? null : Number(formData.prixAchat)
    };
    const ok = editingId
      ? await updateTool(editingId, payload)
      : await addTool(payload);
    setSubmitting(false);
    if (!ok) {
      showToast(t('lutherie.alertSaveToolError'), 'error');
      return;
    }
    setIsAdding(false);
    setEditingId(null);
    setFormData(buildEmptyToolForm(domaine));
  };

  const handleDelete = async (id, nom) => {
    if (await confirm(t('lutherieUi.confirmDeleteItem', { name: nom }))) {
      await deleteTool(id);
    }
  };

  const toggleResident = async (tool) => {
    await updateTool(tool.id, { isResident: !tool.isResident });
  };

  const changeState = async (id, newState) => {
    await updateTool(id, { etat: newState });
  };

  const displayedTools = tools.filter((tool) => {
    const matchSearch = tool.nom.toLowerCase().includes(searchTerm.toLowerCase());
    const matchResident = filterResident === 'all'
      ? true
      : (filterResident === 'resident' ? tool.isResident : !tool.isResident);
    const tDomaine = tool.domaine || (tool.categorie?.toLowerCase().includes('artisanat') || tool.categorie?.toLowerCase().includes('reliure') ? 'artisanat' : (domaine || 'lutherie'));
    const matchCraft = craftFilter === 'all' ? true : tDomaine === craftFilter;
    return matchSearch && matchResident && matchCraft;
  });

  if (loading) {
    return <div className="p-4 text-center text-cordel-master-dark">{t('lutherie.loadingTools')}</div>;
  }

  const isCostumerie = domaine === 'costumerie';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center bg-cordel-bg border-2 border-encre-noire p-3 shadow-[3px_3px_0px_0px_#181716] rounded gap-3">
        <h3 className="text-sm font-extrabold tracking-wider text-cordel-wood uppercase">
          {t('lutherie.equipmentAndToolsTitle', { count: displayedTools.length })}
        </h3>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder={t('lutherie.searchToolPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="theme-input text-xs w-36"
          />
          <select
            value={craftFilter}
            onChange={(e) => setCraftFilter(e.target.value)}
            className="theme-input text-xs bg-white font-bold cursor-pointer"
          >
            <option value="all">{t('lutherie.craftDomainAll')}</option>
            {isCostumerie ? (
              <option value="costumerie">{t('lutherie.craftDomainCostumerie')}</option>
            ) : (
              <option value="lutherie">{t('lutherie.filterCategoryLutherie')}</option>
            )}
            <option value="artisanat">{t('lutherie.filterCategoryArtisanat')}</option>
          </select>
          <select
            value={filterResident}
            onChange={(e) => setFilterResident(e.target.value)}
            className="theme-input text-xs bg-white"
          >
            <option value="all">{t('lutherie.optAllTools')}</option>
            <option value="resident">{t('lutherie.optResidentLocal')}</option>
            <option value="mobile">{t('lutherie.optMobileTools')}</option>
          </select>
          <CordelButton variant="default" onClick={handleToggleAdd} className="text-xs font-bold px-3 py-1.5">
            {isAdding
              ? t('common.cancel')
              : editingId
                ? t('lutherieUi.editingModeLabel')
                : (isCostumerie ? t('costumerie.btnAddTool') : t('lutherie.btnAddTool'))}
          </CordelButton>
        </div>
      </div>

      {isAdding && (
        <WorkshopToolFormCard
          editingId={editingId}
          domaine={domaine}
          formData={formData}
          tools={tools}
          tutorialTools={tutorialTools}
          suggestedLocations={suggestedLocations}
          submitting={submitting}
          currencySymbol={currencySymbol}
          onChange={handleChange}
          onSelectTutorialTool={(tTool) => setFormData((prev) => ({ ...prev, nom: tTool }))}
          onSubmit={handleSubmit}
        />
      )}

      {displayedTools.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {displayedTools.map((tool) => {
            const isFromTutorial = tutorialTools.some((tTool) => tTool.toLowerCase().trim() === tool.nom.toLowerCase().trim());
            const purchasePrice = Number(tool.prixAchat);
            const hasPrice = Number.isFinite(purchasePrice) && purchasePrice > 0;
            return (
              <div key={tool.id} className="flex flex-col gap-2 p-3 bg-white border-2 border-encre-noire rounded shadow-[2px_2px_0px_0px_#181716] relative text-left">
                <div className="flex justify-between items-start pr-12 gap-1">
                  <div className="flex flex-col">
                    <h4 className="font-bold text-sm text-encre-noire">{tool.nom}</h4>
                    {isFromTutorial && (
                      <span className="text-[8.5px] font-black uppercase tracking-wider text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded w-fit mt-0.5">
                        {t('lutherie.requiredInTutorialBadge')}
                      </span>
                    )}
                    {hasPrice && (
                      <span className="text-[9.5px] font-bold text-stone-500 mt-0.5">
                        {formatAmount(purchasePrice)}
                      </span>
                    )}
                  </div>
                  <div className="absolute top-2 right-2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleEdit(tool)}
                      className="p-1 text-cordel-wood/50 hover:text-cordel-wood transition-colors cursor-pointer text-[10px] font-bold uppercase"
                      title={t('lutherie.titleEditTool')}
                    >
                      {t('lutherie.titleEditTool')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(tool.id, tool.nom)}
                      className="p-1 text-cordel-rouge/50 hover:text-cordel-rouge transition-colors cursor-pointer"
                      title={t('lutherie.titleDeleteTool')}
                    >
                      <XiloClose size={14} />
                    </button>
                  </div>
                </div>

                <div className="text-[10.5px] font-bold text-stone-800 bg-stone-50 px-2 py-1 rounded border border-stone-200 mt-1 flex items-center justify-between">
                  <span>📍 {tool.emplacement || t('lutherieUi.locationUndefined')}</span>
                  {!tool.isResident && tool.emplacement && (
                    <span className="text-[8px] uppercase tracking-wider bg-amber-100 text-amber-900 px-1 rounded font-black">
                      {t('lutherie.toTakeBadge')}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between mt-auto pt-2 border-t border-dashed border-encre-noire/20">
                  <button
                    type="button"
                    onClick={() => toggleResident(tool)}
                    className={`px-2 py-1 rounded text-[9px] font-bold uppercase transition-colors ${
                      tool.isResident
                        ? 'bg-cordel-vert/20 text-cordel-vert border border-cordel-vert/30'
                        : 'bg-cordel-ocre/20 text-cordel-ocre border border-cordel-ocre/30'
                    }`}
                  >
                    {tool.isResident ? `🏠 ${t('lutherieUi.toolResidentLabel')}` : `🚗 ${t('lutherieUi.toolMobileBadge')}`}
                  </button>

                  <select
                    value={tool.etat || 'bon'}
                    onChange={(e) => changeState(tool.id, e.target.value)}
                    className={`text-[9px] font-bold uppercase py-1 px-1.5 rounded border cursor-pointer ${
                      tool.etat === 'a_reparer'
                        ? 'bg-cordel-rouge/10 text-cordel-rouge border-cordel-rouge/30'
                        : tool.etat === 'neuf'
                          ? 'bg-cordel-vert/10 text-cordel-vert border-cordel-vert/30'
                          : 'bg-cordel-bg text-cordel-wood border-encre-noire/20'
                    }`}
                  >
                    <option value="neuf">{t('lutherie.stateNew')}</option>
                    <option value="bon">{t('lutherie.optConditionGood')}</option>
                    <option value="a_reparer">{t('lutherie.optConditionToRepair')}</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center p-6 text-sm text-cordel-master-dark border-2 border-dashed border-cordel-master-dark/30 rounded bg-cordel-bg-light">
          {t('lutherie.noToolMatchingSearch')}
        </div>
      )}

      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
