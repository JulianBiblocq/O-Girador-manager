import React, { useState } from 'react';
import { useTranslation } from '../../LanguageContext';
import CordelCard from '../../CordelCard';
import {
  getUniverseNomenclaturePresets,
  getUniverseRolesList,
  getDefaultUniverseNomenclature,
  getUniverseNomenclatureSubTitle
} from '../../../constants/universeNomenclaturePresets';
import { normalizeUniverseId } from '../../../constants/universeDefaults';

/**
 * Accordéon compact de renommage des instruments / sections de la troupe (multi-univers).
 * Conserve intact les champs Firestore (`nomenclature`, `nomenclaturePreset`) et propose
 * un lien croisé clair vers le catalogue complet des pupitres dans `config-profile`.
 */
export default function TamboursNamingAccordion({
  formData = {},
  handleChange,
  saving,
  onNavigateToView = null
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const currentUniverse = normalizeUniverseId(formData?.universeId || formData?.universe);
  const presetsList = getUniverseNomenclaturePresets(currentUniverse);
  const defaultPresetId = presetsList[0]?.id || 'traditional_baque_virado';
  const currentPresetId = formData.nomenclaturePreset || defaultPresetId;
  const rolesList = getUniverseRolesList(currentUniverse, currentPresetId);
  const currentPreset = presetsList.find((p) => p.id === currentPresetId) || {
    label: t('settings.modules.tamboursNamingAccordion.personnalise') || 'Personnalisé'
  };

  const activeNomenclature =
    formData.nomenclature?.[currentUniverse] ||
    (currentUniverse === 'maracatu' ? (formData.nomenclature?.maracatu || formData.nomenclature) : null) ||
    getDefaultUniverseNomenclature(currentUniverse);

  const handleSelectPreset = (presetId) => {
    const preset = presetsList.find((p) => p.id === presetId);
    if (!preset) return;
    const defaultNom = getDefaultUniverseNomenclature(currentUniverse);
    handleChange('nomenclaturePreset', presetId);
    handleChange(`nomenclature.${currentUniverse}`, { ...defaultNom, ...preset.mapping });
  };

  const handleRoleChange = (roleKey, value) => {
    handleChange(`nomenclature.${currentUniverse}.${roleKey}`, value);
  };

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="p-0 overflow-hidden mb-4">
      <div
        onClick={() => setIsOpen((prev) => !prev)}
        className="py-3 px-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 w-full cursor-pointer bg-cordel-bg-light/60 hover:bg-cordel-bg-light transition-colors select-none"
      >
        <div className="flex items-center gap-2 text-left flex-1 min-w-0 break-words">
          <span className="text-sm">🥁</span>
          <span className="text-xs font-black uppercase tracking-wider text-cordel-wood break-words">
            {t('settings.modules.tamboursNamingAccordion.multiUniverseTitle')} ({currentPreset.label || currentPreset.name}) {isOpen ? '▲' : '▾'}
          </span>
          <span className="text-[9px] text-cordel-master-dark/60 font-semibold hidden sm:inline">
            {getUniverseNomenclatureSubTitle(currentUniverse)}
          </span>
        </div>

        <button
          type="button"
          className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded border border-encre-noire/30 bg-white hover:bg-stone-50 text-encre-noire transition-all cursor-pointer shadow-2xs shrink-0"
        >
          {isOpen ? (t('settings.modules.tamboursNamingAccordion.fermer') || 'Fermer') : (t('settings.modules.tamboursNamingAccordion.ajuster') || 'Ajuster')}
        </button>
      </div>

      {isOpen && (
        <div className="p-4 border-t border-dashed border-cordel-master-dark/20 flex flex-col gap-3 text-left animate-fade-in bg-white/40">
          {onNavigateToView && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded bg-cordel-bg-light/80 border border-dashed border-cordel-master-dark/25">
              <span className="text-[10px] font-semibold text-cordel-master-dark">
                {t('settings.modules.tamboursNamingAccordion.crossLinkProfileHint')}
              </span>
              <button
                type="button"
                onClick={() => onNavigateToView('config-profile')}
                className="px-2.5 py-1 text-[9.5px] font-black uppercase tracking-wider rounded border border-encre-noire bg-white hover:bg-amber-50 text-cordel-wood cursor-pointer shadow-[1px_1px_0px_0px_#181716] shrink-0"
              >
                {t('settings.modules.tamboursNamingAccordion.crossLinkProfileBtn')} →
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-dashed border-stone-200">
            <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">
              {t('settings.modules.tamboursNamingAccordion.traditionPreselectionRapide') || 'Tradition & Présélection Rapide'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {presetsList.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p.id)}
                  disabled={saving}
                  className={`px-2.5 py-1 text-[9.5px] font-bold rounded cursor-pointer transition-all ${
                    currentPresetId === p.id
                      ? 'bg-[var(--color-cordel-vert,#2d6a4f)] text-white shadow-2xs'
                      : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-50'
                  }`}
                >
                  {p.label || p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {rolesList.map((role) => {
              const defaultNom = getDefaultUniverseNomenclature(currentUniverse);
              const currentValue = activeNomenclature[role.key] ??
                defaultNom[role.key] ??
                role.defaultLabel ??
                role.label;

              return (
                <div key={role.key} className="flex flex-col gap-0.5 p-2 bg-white rounded border border-stone-200">
                  <span className="text-[9px] font-bold text-stone-500 uppercase">
                    {role.label || role.defaultLabel || role.key}
                  </span>
                  <input
                    type="text"
                    value={currentValue || ''}
                    onChange={(e) => handleRoleChange(role.key, e.target.value)}
                    disabled={saving}
                    className="theme-input text-xs font-bold py-1 bg-stone-50 w-full"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </CordelCard>
  );
}
