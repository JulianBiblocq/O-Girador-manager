import React from 'react';
import { useTranslation } from '../../LanguageContext';
import {
  DEFAULT_MARACATU_NOMENCLATURE_ABBR,
  normalizeGroupNomenclature,
  normalizeGroupNomenclatureAbbr,
  formatRoleAbbr
} from '../../../constants/nomenclature';
import {
  getUniverseNomenclaturePresets,
  getUniverseRolesList,
  getDefaultUniverseNomenclature
} from '../../../constants/universeNomenclaturePresets';
import { normalizeUniverseId } from '../../../constants/universeDefaults';

/**
 * Section d'administration multi-univers de la nomenclature personnalisée des instruments / sections.
 * S'adapte dynamiquement à l'univers de l'association (`maracatu`, `batucada`, `sambareggae`, `samba`, `capoeira`)
 * sans verrou Maracatu codé en dur.
 */
export default function PercussionNomenclatureSection({
  formData = {},
  associationData = null,
  handleChange,
  saving = false
}) {
  const { t } = useTranslation();

  const currentUniverse = normalizeUniverseId(
    associationData?.universeId || associationData?.universe || formData?.universeId || formData?.universe
  );
  const presetsList = getUniverseNomenclaturePresets(currentUniverse);
  const defaultPresetId = presetsList[0]?.id || 'traditional_baque_virado';
  const currentPresetId = formData?.nomenclaturePreset || defaultPresetId;
  const defaultUniverseNom = getDefaultUniverseNomenclature(currentUniverse);
  const rawUniverseNom = formData?.nomenclature?.[currentUniverse] ||
    (currentUniverse === 'maracatu' ? formData?.nomenclature : {}) ||
    {};
  const activeNomenclature = currentUniverse === 'maracatu'
    ? { ...defaultUniverseNom, ...normalizeGroupNomenclature(rawUniverseNom, 'maracatu') }
    : { ...defaultUniverseNom, ...rawUniverseNom };

  const rawAbbr = formData?.nomenclatureAbbr?.[currentUniverse] || {};
  const activeAbbr = currentUniverse === 'maracatu'
    ? { ...DEFAULT_MARACATU_NOMENCLATURE_ABBR, ...normalizeGroupNomenclatureAbbr(rawAbbr, 'maracatu') }
    : rawAbbr;

  const rolesList = getUniverseRolesList(currentUniverse, currentPresetId);
  const displayedRoles = currentUniverse === 'maracatu' ? rolesList.slice(0, 7) : rolesList;

  const handleSelectPreset = (presetId) => {
    const preset = presetsList.find((p) => p.id === presetId);
    if (!preset) return;
    handleChange('nomenclaturePreset', presetId);
    handleChange(`nomenclature.${currentUniverse}`, {
      ...defaultUniverseNom,
      ...(preset.mapping || {})
    });
    if (preset.mappingAbbr) {
      handleChange(`nomenclatureAbbr.${currentUniverse}`, {
        ...(currentUniverse === 'maracatu' ? DEFAULT_MARACATU_NOMENCLATURE_ABBR : {}),
        ...preset.mappingAbbr
      });
    }
  };

  const handleRoleNameChange = (roleKey, newName, defaultAbbr) => {
    handleChange('nomenclaturePreset', 'custom');
    handleChange(`nomenclature.${currentUniverse}.${roleKey}`, newName);

    const currentCode = activeAbbr[roleKey];
    if (!currentCode || currentCode === defaultAbbr) {
      const suggested = formatRoleAbbr(newName.slice(0, 2));
      if (suggested) handleChange(`nomenclatureAbbr.${currentUniverse}.${roleKey}`, suggested);
    }
  };

  const handleAbbrChange = (roleKey, value) => {
    handleChange('nomenclaturePreset', 'custom');
    handleChange(`nomenclatureAbbr.${currentUniverse}.${roleKey}`, formatRoleAbbr(value));
  };

  return (
    <div className="flex flex-col gap-3.5 p-3.5 bg-white/70 rounded-[4px_6px_3px_5px] border border-encre-noire/20 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-dashed border-stone-200">
        <div>
          <span className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>🥁</span>
            <span>{t('settings.modules.tamboursNamingAccordion.multiUniverseTitle')}</span>
          </span>
          <p className="text-[9px] text-stone-500 font-semibold">
            {t('settings.organization.pupitresNomenclatureAccordion.bateriaNomenclatureSubtitle') || 'Choisissez un préréglage traditionnel ou personnalisez les voix et codes :'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {presetsList.map((p) => {
            const isSelected = currentPresetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                disabled={saving}
                className={`px-2.5 py-1 text-[9.5px] font-black uppercase rounded cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-[var(--color-cordel-vert,#2d6a4f)] text-white shadow-2xs'
                    : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-50'
                }`}
                title={p.description}
              >
                {p.name || p.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
        {displayedRoles.map((role) => {
          const fallbackLabel = role.defaultLabel || role.label || role.key;
          const fallbackAbbr = role.defaultAbbr || formatRoleAbbr(fallbackLabel.slice(0, 2));
          const val = activeNomenclature[role.key] || fallbackLabel;
          const code = activeAbbr[role.key] || fallbackAbbr;
          return (
            <div key={role.key} className="flex flex-col gap-1 p-2 bg-cordel-bg-light/50 rounded border border-encre-noire/15">
              <div className="flex justify-between items-center text-[8.5px] text-stone-500 font-bold uppercase">
                <span>{role.category || role.key}</span>
                <span className="text-[8px] opacity-60">({fallbackLabel} · {fallbackAbbr})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={val}
                  onChange={(e) => handleRoleNameChange(role.key, e.target.value, fallbackAbbr)}
                  disabled={saving}
                  className="theme-input text-xs font-black py-1 px-2 bg-white flex-1 min-w-0"
                  placeholder={fallbackLabel}
                />
                <input
                  type="text"
                  value={code}
                  maxLength={3}
                  onChange={(e) => handleAbbrChange(role.key, e.target.value)}
                  disabled={saving}
                  className="theme-input text-xs font-mono font-black py-1 px-1 bg-white w-12 text-center shrink-0"
                  placeholder={fallbackAbbr}
                  title={t('settings.organization.pupitresNomenclatureAccordion.abbrCodeTooltip')}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
