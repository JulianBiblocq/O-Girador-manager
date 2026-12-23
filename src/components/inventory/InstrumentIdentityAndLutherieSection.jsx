import React from 'react';
import {
  ETAT_OPTIONS,
  getDefaultInstrumentType,
  getInstrumentTypeLabel,
  getEtatLabel
} from './inventoryConstants';
import { getPhysicalFamilyMeta } from '../../constants/physicalInstrumentFamilies.js';
import DiameterInchesPicker from './DiameterInchesPicker';
import InstrumentSpecsClipboardBar from './InstrumentSpecsClipboardBar';

/**
 * Bloc d'identité physique de la modale d'inventaire :
 * copier/coller léger des specs lutherie, nom, famille physique, modèle, état
 * et diamètre en pouces affiché directement au premier plan lorsque pertinent.
 */
export default function InstrumentIdentityAndLutherieSection({
  groupId,
  formData = {},
  setFormData,
  onInputChange,
  availableTypes = [],
  instrumentModels = [],
  saving = false,
  t
}) {
  const familyMeta = getPhysicalFamilyMeta(formData.type);
  const currentDiameter = formData.lutherieSpec?.diameterInches ?? '';

  const setDiameter = (value) => {
    setFormData((prev) => ({
      ...prev,
      lutherieSpec: { ...(prev.lutherieSpec || {}), diameterInches: value }
    }));
  };

  const handleModelChange = (e) => {
    const nextModelId = e.target.value;
    const selectedModel = instrumentModels.find((m) => m.id === nextModelId);
    const modelDiam = selectedModel?.diameterInches ?? selectedModel?.lutherieSpec?.diameterInches;
    setFormData((prev) => {
      const prevDiam = prev.lutherieSpec?.diameterInches;
      const shouldPrefill = (prevDiam === '' || prevDiam === null || prevDiam === undefined) &&
        Number.isFinite(Number(modelDiam)) && Number(modelDiam) >= 4 && Number(modelDiam) <= 36;
      return {
        ...prev,
        modelId: nextModelId,
        ...(shouldPrefill ? { lutherieSpec: { ...(prev.lutherieSpec || {}), diameterInches: Number(modelDiam) } } : {})
      };
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <InstrumentSpecsClipboardBar
        groupId={groupId}
        formData={formData}
        setFormData={setFormData}
        saving={saving}
        t={t}
      />

      {/* Nom / Numéro d'inventaire */}
      <div className="flex flex-col gap-1">
        <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
          {t('inventory.instNameLabel')}
        </label>
        <input
          type="text"
          name="nom"
          value={formData.nom || ''}
          onChange={onInputChange}
          required
          placeholder={t('logisticsUi.instNamePlaceholder', {
            example: getDefaultInstrumentType(availableTypes) || t('logisticsUi.instrumentAlt')
          })}
          disabled={saving}
          className="theme-input text-xs font-bold py-1.5"
        />
      </div>

      {/* Famille physique, Modèle de lutherie et État */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {t('inventory.instTypeLabel')}
            </label>
            <select
              name="type"
              value={formData.type || getDefaultInstrumentType(availableTypes) || ''}
              onChange={onInputChange}
              disabled={saving}
              className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
            >
              {availableTypes.map((tOpt) => (
                <option key={tOpt} value={tOpt}>{getInstrumentTypeLabel(tOpt, t)}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {t('logistics.instrumentModelFabrication')}
            </label>
            <select
              name="modelId"
              value={formData.modelId || ''}
              onChange={handleModelChange}
              disabled={saving}
              className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
            >
              <option value="">{t('logistics.noSpecificModel')}</option>
              {instrumentModels.map((m) => (
                <option key={m.id} value={m.id}>{m.nom}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {t('logistics.physicalState')}
            </label>
            <select
              name="etat"
              value={formData.etat || 'Bon'}
              onChange={onInputChange}
              disabled={saving}
              className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
            >
              {ETAT_OPTIONS.map((e) => (
                <option key={e} value={e}>{getEtatLabel(e, t)}</option>
              ))}
            </select>
          </div>

          {familyMeta.requiresDiameterInches && (
            <DiameterInchesPicker
              label={t('inventory.lutherieDiameterLabel')}
              value={currentDiameter}
              presets={familyMeta.defaultDiameters}
              onChange={(e) => setDiameter(e.target.value)}
              onSelectPreset={setDiameter}
              disabled={saving}
            />
          )}
        </div>
      </div>
    </div>
  );
}
