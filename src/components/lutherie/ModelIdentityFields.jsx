import React from 'react';
import { getPhysicalFamilyMeta } from '../../constants/physicalInstrumentFamilies.js';
import { getInstrumentTypeLabel } from '../inventory/inventoryConstants';

/**
 * Champs d'identité physique d'un modèle de lutherie :
 * nom, famille physique (avec option personnalisée) et diamètre standard en pouces.
 */
export default function ModelIdentityFields({
  formData = {},
  setFormData,
  allTypes = [],
  fallbackType = '',
  isCustomType = false,
  setIsCustomType,
  onInputChange,
  onTypeSelectChange,
  t
}) {
  const familyMeta = getPhysicalFamilyMeta(formData.type);
  const currentDiam = formData.diameterInches ?? '';
  const showDiameter = familyMeta.requiresDiameterInches || (currentDiam !== '' && currentDiam !== null);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] uppercase font-bold text-cordel-master-dark">
            {t('lutherie.modelNameLabel')}
          </label>
          <input
            type="text"
            name="nom"
            value={formData.nom}
            onChange={onInputChange}
            className="theme-input text-xs font-bold py-2"
            placeholder={t('lutherieUi.modelNamePlaceholderGeneric')}
            required
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] uppercase font-bold text-cordel-master-dark">
            {t('lutherie.familyCategoryLabel')}
          </label>
          {!isCustomType ? (
            <select
              name="type"
              value={formData.type}
              onChange={onTypeSelectChange}
              className="theme-input text-xs font-bold py-2 bg-white cursor-pointer"
            >
              {allTypes.map((typeItem) => (
                <option key={typeItem} value={typeItem}>{getInstrumentTypeLabel(typeItem, t)}</option>
              ))}
              <option value="---custom---">{t('lutherie.btnNewCategory')}</option>
            </select>
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="text"
                name="type"
                value={formData.type}
                onChange={onInputChange}
                className="theme-input text-xs font-bold py-2 flex-1"
                placeholder={t('lutherie.newCategoryPlaceholder')}
                autoFocus
              />
              <button
                type="button"
                onClick={() => {
                  setIsCustomType(false);
                  setFormData((prev) => ({ ...prev, type: fallbackType }));
                }}
                className="text-[10px] text-cordel-master-dark underline cursor-pointer hover:text-black"
              >
                {t('common.cancel')}
              </button>
            </div>
          )}
        </div>
      </div>

      {showDiameter && (
        <div className="flex flex-col gap-1">
          <label className="text-[10px] uppercase font-bold text-cordel-master-dark">
            {t('inventory.lutherieDiameterQuickHint')}
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="number"
              name="diameterInches"
              min={4}
              max={36}
              step="0.5"
              value={currentDiam}
              onChange={onInputChange}
              className="theme-input text-xs font-bold py-1.5 w-20"
            />
            {familyMeta.defaultDiameters.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, diameterInches: d }))}
                className={`text-[10px] font-bold px-2.5 py-1 rounded border cursor-pointer transition-colors ${
                  Number(currentDiam) === d
                    ? 'bg-cordel-wood text-cordel-bg-light border-encre-noire shadow-xs'
                    : 'bg-white border-encre-noire/20 text-encre-noire hover:bg-cordel-bg-light'
                }`}
              >
                {d}&quot;
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
