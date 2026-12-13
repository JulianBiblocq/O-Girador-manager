import React, { useState, useMemo } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';
import { useTranslation } from '../LanguageContext';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import { translateLutherieUnit } from '../inventory/lutherieDisplayUtils';
import PartChaptersEditor from './PartChaptersEditor';

export default function PartEditor({ part, existingTools = [], existingSupplies = [], onSave, onCancel }) {
  const { t } = useTranslation();
  const { formatAmount } = useAssociationCurrency();
  const [formData, setFormData] = useState({
    id: part?.id || `part_${Date.now()}`,
    nom: part?.nom || '',
    quantiteRequise: part?.quantiteRequise || 1,
    materiels: part?.materiels || [],
    outils: part?.outils || [],
    chapitres: part?.chapitres || []
  });

  const [newMat, setNewMat] = useState('');
  const [newOutil, setNewOutil] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Outils disponibles dans l'inventaire physique non encore ajoutés
  const unselectedStockTools = useMemo(() => {
    return (existingTools || []).filter(t => t.nom && !formData.outils.some(o => o.toLowerCase().trim() === t.nom.toLowerCase().trim()));
  }, [existingTools, formData.outils]);

  // Fournitures disponibles dans l'inventaire physique non encore ajoutées
  const unselectedStockSupplies = useMemo(() => {
    return (existingSupplies || []).filter(s => s.nom && !formData.materiels.some(m => m.toLowerCase().trim() === s.nom.toLowerCase().trim()));
  }, [existingSupplies, formData.materiels]);

  // Gestion des listes simples
  const addMat = () => {
    if (newMat.trim()) {
      setFormData(prev => ({ ...prev, materiels: [...prev.materiels, newMat.trim()] }));
      setNewMat('');
    }
  };
  const addOutil = () => {
    if (newOutil.trim()) {
      setFormData(prev => ({ ...prev, outils: [...prev.outils, newOutil.trim()] }));
      setNewOutil('');
    }
  };
  const removeMat = (index) => {
    setFormData(prev => ({ ...prev, materiels: prev.materiels.filter((_, i) => i !== index) }));
  };
  const removeOutil = (index) => {
    setFormData(prev => ({ ...prev, outils: prev.outils.filter((_, i) => i !== index) }));
  };

  // Gestion des chapitres
  const addChapitre = () => {
    setFormData(prev => ({
      ...prev,
      chapitres: [...prev.chapitres, { id: `chap_${Date.now()}`, titre: '', texte: '', photoUrl: '', materiaux: [], outils: [] }]
    }));
  };
  
  const toggleChapitreMat = (chapIdx, mat) => {
    const newChaps = [...formData.chapitres];
    const chap = newChaps[chapIdx];
    const mats = chap.materiaux || [];
    if (mats.includes(mat)) {
      chap.materiaux = mats.filter(m => m !== mat);
    } else {
      chap.materiaux = [...mats, mat];
    }
    setFormData(prev => ({ ...prev, chapitres: newChaps }));
  };

  const toggleChapitreOutil = (chapIdx, outil) => {
    const newChaps = [...formData.chapitres];
    const chap = newChaps[chapIdx];
    const outs = chap.outils || [];
    if (outs.includes(outil)) {
      chap.outils = outs.filter(o => o !== outil);
    } else {
      chap.outils = [...outs, outil];
    }
    setFormData(prev => ({ ...prev, chapitres: newChaps }));
  };
  const updateChapitre = (index, field, value) => {
    const newChaps = [...formData.chapitres];
    newChaps[index][field] = value;
    setFormData(prev => ({ ...prev, chapitres: newChaps }));
  };
  const removeChapitre = (index) => {
    setFormData(prev => ({ ...prev, chapitres: prev.chapitres.filter((_, i) => i !== index) }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.nom.trim()) return;
    onSave(formData);
  };

  return (
    <CordelCard variant="default" className="p-4 bg-[#fdfaf2] border-cordel-wood shadow-lg relative">
      <button 
        type="button" 
        onClick={onCancel}
        className="absolute top-2 right-2 p-1 text-cordel-wood hover:bg-black/5 rounded"
      >
        <XiloClose size={14} />
      </button>

      <h4 className="text-sm font-bold text-cordel-wood mb-4">
        {part ? t('lutherieUi.editPartTitle', { name: part.nom }) : t('lutherieUi.newPartNomenclatureTitle')}
      </h4>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] uppercase font-bold text-cordel-master-dark">{t('lutherieUi.partNameLabel')}</label>
            <input 
              type="text" 
              name="nom" 
              value={formData.nom} 
              onChange={handleChange} 
              className="theme-input text-xs py-1.5"
              placeholder={t('lutherieUi.partEditorNamePlaceholder')}
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] uppercase font-bold text-cordel-master-dark">{t('lutherieUi.partRequiredQtyLabel')}</label>
            <input 
              type="number"
              name="quantiteRequise"
              min="1"
              value={formData.quantiteRequise}
              onChange={handleChange}
              className="theme-input text-xs py-1.5"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Matériel */}
          <div className="flex flex-col gap-2 p-2.5 border border-dashed border-cordel-master-dark/30 rounded bg-white/40">
            <label className="text-[10px] uppercase font-bold text-cordel-master-dark flex items-center justify-between">
              <span>{t('lutherieUi.requiredMaterialsLabel')}</span>
              <span className="text-[8.5px] font-normal text-stone-500">{t('lutherieUi.connectedToPhysicalStock')}</span>
            </label>
            <div className="flex gap-1">
              <input 
                type="text" 
                value={newMat} 
                onChange={e => setNewMat(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addMat())}
                list="part-editor-supplies-datalist"
                className="theme-input text-xs py-1 flex-1"
                placeholder={t('lutherieUi.materialInputPlaceholder')}
              />
              <button type="button" onClick={addMat} className="bg-cordel-wood text-white px-2.5 rounded font-bold hover:bg-stone-800 transition-colors">+</button>
              
              <datalist id="part-editor-supplies-datalist">
                {(existingSupplies || []).map(s => (
                  <option key={s.id || s.nom} value={s.nom}>
                    {s.stockActuel !== undefined
                      ? `(${t('lutherieUi.stockQtyInline', { qty: s.stockActuel, unit: translateLutherieUnit(s.unite || 'u.', t) })})`
                      : ''}
                  </option>
                ))}
              </datalist>
            </div>

            {/* Suggestions rapides issues du stock */}
            {unselectedStockSupplies.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 mt-0.5">
                <span className="text-[8.5px] font-bold text-stone-500 uppercase">{t('lutherieUi.fromStockPrefix')}</span>
                {unselectedStockSupplies.slice(0, 6).map(s => (
                  <button
                    key={s.id || s.nom}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, materiels: [...prev.materiels, s.nom] }))}
                    className="text-[9px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded px-1.5 py-0.5 transition-colors font-medium flex items-center gap-1"
                    title={t('lutherieUi.stockQtyInline', { qty: s.stockActuel || s.quantiteStock || 0, unit: translateLutherieUnit(s.unite || 'u.', t) })}
                  >
                    <span>+</span> {s.nom}
                  </button>
                ))}
              </div>
            )}

            <ul className="flex flex-wrap gap-1 mt-1">
              {formData.materiels.map((m, i) => {
                const matched = (existingSupplies || []).find(s => s.nom?.toLowerCase().trim() === m.toLowerCase().trim());
                return (
                  <li key={i} className="text-[9px] bg-white border border-cordel-master-dark/20 px-2 py-0.5 rounded flex items-center gap-1.5 shadow-sm">
                    <span className="font-semibold text-stone-800">{m}</span>
                    {matched && (
                      <span className="text-[8px] bg-emerald-100 text-emerald-800 border border-emerald-300 rounded px-1 font-bold">
                        {t('lutherieUi.stockQtyInline', { qty: matched.stockActuel ?? matched.quantiteStock ?? 0, unit: translateLutherieUnit(matched.unite || 'u.', t) })}
                        {Number(matched.prixUnitaire) > 0 ? ` • ${formatAmount(matched.prixUnitaire)}` : ''}
                      </span>
                    )}
                    <button type="button" onClick={() => removeMat(i)} className="text-red-500 hover:text-red-700 font-bold ml-0.5">×</button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Outils */}
          <div className="flex flex-col gap-2 p-2.5 border border-dashed border-cordel-master-dark/30 rounded bg-white/40">
            <label className="text-[10px] uppercase font-bold text-cordel-master-dark flex items-center justify-between">
              <span>{t('lutherieUi.requiredToolsLabel')}</span>
              <span className="text-[8.5px] font-normal text-stone-500">{t('lutherieUi.connectedToInventory')}</span>
            </label>
            <div className="flex gap-1">
              <input 
                type="text" 
                value={newOutil} 
                onChange={e => setNewOutil(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addOutil())}
                list="part-editor-tools-datalist"
                className="theme-input text-xs py-1 flex-1"
                placeholder={t('lutherieUi.toolInputPlaceholder')}
              />
              <button type="button" onClick={addOutil} className="bg-cordel-wood text-white px-2.5 rounded font-bold hover:bg-stone-800 transition-colors">+</button>
              
              <datalist id="part-editor-tools-datalist">
                {(existingTools || []).map(toolItem => (
                  <option key={toolItem.id || toolItem.nom} value={toolItem.nom}>
                    {toolItem.emplacement ? `(${t('lutherieUi.locationInline', { loc: toolItem.emplacement })})` : ''}
                  </option>
                ))}
              </datalist>
            </div>

            {/* Suggestions rapides issues de l'inventaire physique */}
            {unselectedStockTools.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 mt-0.5">
                <span className="text-[8.5px] font-bold text-stone-500 uppercase">{t('lutherieUi.fromInventoryPrefix')}</span>
                {unselectedStockTools.slice(0, 6).map(toolItem => (
                  <button
                    key={toolItem.id || toolItem.nom}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, outils: [...prev.outils, toolItem.nom] }))}
                    className="text-[9px] bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 rounded px-1.5 py-0.5 transition-colors font-medium flex items-center gap-1"
                    title={t('lutherieUi.locationInline', { loc: toolItem.emplacement || t('lutherieUi.locationUndefined') })}
                  >
                    <span>+</span> {toolItem.nom}
                    {toolItem.emplacement && <span className="opacity-60 text-[8px]">({toolItem.emplacement})</span>}
                  </button>
                ))}
              </div>
            )}

            <ul className="flex flex-wrap gap-1 mt-1">
              {formData.outils.map((o, i) => {
                const matched = (existingTools || []).find(toolItem => toolItem.nom?.toLowerCase().trim() === o.toLowerCase().trim());
                return (
                  <li key={i} className="text-[9px] bg-white border border-cordel-master-dark/20 px-2 py-0.5 rounded flex items-center gap-1.5 shadow-sm">
                    <span className="font-semibold text-stone-800">🛠 {o}</span>
                    {matched?.emplacement && (
                      <span className="text-[8px] bg-amber-100 text-amber-900 border border-amber-300 rounded px-1 font-bold">
                        📍 {matched.emplacement}
                      </span>
                    )}
                    <button type="button" onClick={() => removeOutil(i)} className="text-red-500 hover:text-red-700 font-bold ml-0.5">×</button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Chapitres (Tutoriel) */}
        <PartChaptersEditor
          chapitres={formData.chapitres}
          materiels={formData.materiels}
          outils={formData.outils}
          onAddChapitre={addChapitre}
          onUpdateChapitre={updateChapitre}
          onRemoveChapitre={removeChapitre}
          onToggleChapitreMat={toggleChapitreMat}
          onToggleChapitreOutil={toggleChapitreOutil}
        />

        <div className="flex justify-end gap-2 mt-2">
          <CordelButton type="button" variant="default" onClick={onCancel}>{t('common.cancel')}</CordelButton>
          <CordelButton type="submit" variant="vert" useExtremeBorder={true}>💾 {t('lutherieUi.btnValidatePart')}</CordelButton>
        </div>
      </form>
    </CordelCard>
  );
}
