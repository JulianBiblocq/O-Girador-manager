import React, { useState, useMemo } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';
import PartEditor from './PartEditor';
import useConfirm from '../../hooks/useConfirm';
import { useTranslation } from '../LanguageContext';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import ModelNomenclatureSection from './ModelNomenclatureSection';
import {
  resolveModelInstrumentTypes,
  getDefaultModelInstrumentType
} from '../inventory/lutherieDisplayUtils';

export default function InstrumentModelEditor({
  model,
  existingModels,
  varalCategories,
  associationData = {},
  universeId,
  tools = [],
  supplies = [],
  onSave,
  onCancel
}) {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const { symbol: currencySymbol } = useAssociationCurrency();
  const allTypes = useMemo(
    () => resolveModelInstrumentTypes({ association: associationData, universeId, existingModels, currentType: model?.type }),
    [associationData, universeId, existingModels, model?.type]
  );

  const fallbackType = getDefaultModelInstrumentType({ association: associationData, universeId, availableTypes: allTypes });
  const defaultType = model?.type || fallbackType;
  const initialIsCustom = Boolean(model?.type) && !allTypes.includes(model.type);

  const [formData, setFormData] = useState({
    nom: model?.nom || '',
    type: defaultType,
    categoryId: model?.categoryId || 'TutosFabrication',
    description: model?.description || '',
    budgetEstime: model?.budgetEstime ?? '',
    parts: model?.parts || []
  });

  const [isCustomType, setIsCustomType] = useState(initialIsCustom);

  const [editingPart, setEditingPart] = useState(null);

  // Compute aggregated materials and tools
  const aggregatedData = useMemo(() => {
    const allMats = new Set();
    const allOutils = new Set();
    formData.parts.forEach(p => {
      (p.materiels || []).forEach(m => allMats.add(m));
      (p.outils || []).forEach(o => allOutils.add(o));
    });
    return {
      materiels: Array.from(allMats),
      outils: Array.from(allOutils)
    };
  }, [formData.parts]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleTypeSelectChange = (e) => {
    const value = e.target.value;
    if (value === '---custom---') {
      setIsCustomType(true);
      setFormData(prev => ({ ...prev, type: '' }));
    } else {
      setIsCustomType(false);
      setFormData(prev => ({ ...prev, type: value }));
    }
  };

  const handleSavePart = (partData) => {
    setFormData(prev => {
      const parts = [...prev.parts];
      const index = parts.findIndex(p => p.id === partData.id);
      if (index >= 0) {
        parts[index] = partData;
      } else {
        parts.push(partData);
      }
      return { ...prev, parts };
    });
    setEditingPart(null);
  };

  const handleDeletePart = async (partId) => {
    const ok = await confirm({
      title: t('lutherieUi.deleteModelPartTitle'),
      message: t('lutherieUi.deleteModelPartMsg'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      variant: 'danger'
    });
    if (ok) {
      setFormData(prev => ({ ...prev, parts: prev.parts.filter(p => p.id !== partId) }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.nom.trim()) return;
    onSave(formData);
  };

  if (editingPart) {
    return (
      <PartEditor 
        part={editingPart.id === 'new' ? null : editingPart} 
        existingTools={tools}
        existingSupplies={supplies}
        onSave={handleSavePart} 
        onCancel={() => setEditingPart(null)} 
      />
    );
  }

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="p-5 bg-[#faf8f5] relative">
      <button 
        type="button" 
        onClick={onCancel}
        className="absolute top-3 right-3 p-1.5 border border-encre-noire bg-cordel-bg hover:bg-neutral-200 text-encre-noire rounded-md shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer flex items-center justify-center"
      >
        <XiloClose size={10} />
      </button>

      <h3 className="text-sm font-bold text-cordel-wood mb-4">
        {model ? t('lutherie.editModelTitle', { name: model.nom }) : t('lutherie.modalNewModelTitle')}
      </h3>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] uppercase font-bold text-cordel-master-dark">{t('lutherie.modelNameLabel')}</label>
            <input 
              type="text" 
              name="nom" 
              value={formData.nom} 
              onChange={handleChange} 
              className="theme-input text-xs font-bold py-2"
              placeholder={t('lutherieUi.modelNamePlaceholderGeneric')}
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10px] uppercase font-bold text-cordel-master-dark">{t('lutherie.familyCategoryLabel')}</label>
            {!isCustomType ? (
              <select
                name="type"
                value={formData.type}
                onChange={handleTypeSelectChange}
                className="theme-input text-xs font-bold py-2 bg-white cursor-pointer"
              >
                {allTypes.map(typeItem => <option key={typeItem} value={typeItem}>{typeItem === 'Autre' ? t('inventory.other') : typeItem}</option>)}
                <option value="---custom---">{t('lutherie.btnNewCategory')}</option>
              </select>
            ) : (
              <div className="flex items-center gap-2">
                <input 
                  type="text" 
                  name="type" 
                  value={formData.type} 
                  onChange={handleChange} 
                  className="theme-input text-xs font-bold py-2 flex-1"
                  placeholder={t('lutherie.newCategoryPlaceholder')}
                  autoFocus
                />
                <button 
                  type="button" 
                  onClick={() => {
                    setIsCustomType(false);
                    setFormData(prev => ({ ...prev, type: fallbackType }));
                  }}
                  className="text-[10px] text-cordel-master-dark underline cursor-pointer hover:text-black"
                >
                  {t('common.cancel')}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] uppercase font-bold text-cordel-master-dark">{t('lutherie.varalLineLabel')}</label>
            <select
              name="categoryId"
              value={formData.categoryId}
              onChange={handleChange}
              className="theme-input text-xs font-bold py-2 bg-white cursor-pointer"
            >
              {(varalCategories || []).map(cat => (
                <option key={cat.id} value={cat.id}>{cat.nom}</option>
              ))}
            </select>
            <span className="text-[9px] text-cordel-master-dark opacity-75">
              {t('lutherie.varalLineHelp')}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] uppercase font-bold text-cordel-master-dark">
              {t('lutherieUi.modelBudgetLabel', { symbol: currencySymbol })}
            </label>
            <input
              type="number"
              name="budgetEstime"
              min="0"
              step="0.01"
              value={formData.budgetEstime}
              onChange={handleChange}
              className="theme-input text-xs font-bold py-2"
              placeholder="0.00"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] uppercase font-bold text-cordel-master-dark">{t('lutherie.modelDescriptionLabel')}</label>
            <textarea 
              name="description" 
              value={formData.description} 
              onChange={handleChange} 
              className="theme-input text-xs py-2 h-16 resize-none"
              placeholder={t('lutherie.modelDescriptionPlaceholder')}
            />
          </div>
        </div>

        <ModelNomenclatureSection
          aggregatedData={aggregatedData}
          parts={formData.parts}
          onAddPart={() => setEditingPart({ id: 'new' })}
          onEditPart={(part) => setEditingPart(part)}
          onDeletePart={handleDeletePart}
        />

        <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-dashed border-cordel-master-dark/20">
          <CordelButton type="button" variant="default" onClick={onCancel}>{t('common.cancel')}</CordelButton>
          <CordelButton type="submit" variant="vert" useExtremeBorder={true}>💾 {t('lutherie.btnSaveModel')}</CordelButton>
        </div>
      </form>
    </CordelCard>
  );
}
