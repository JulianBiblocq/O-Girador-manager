import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Sous-composant Multi-Univers de sélection des sections, disciplines et cotisation
 * dans la modale de création manuelle d'un adhérent.
 */
export default function ManualMemberDisciplinesSection({
  pratiquePercussion,
  setPratiquePercussion,
  pratiqueDanse,
  setPratiqueDanse,
  hasSecondaryDiscipline,
  instrument,
  setInstrument,
  sectionsList,
  cotisationAjour,
  setCotisationAjour,
  saving
}) {
  const { t } = useTranslation();

  return (
    <>
      {/* Sections & pratiques multi-univers */}
      <div className="flex flex-col gap-1.5 pt-1 border-t border-dashed border-cordel-master-dark/15">
        <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">
          {t('lot2.manualMember.disciplinesLabel')}
        </span>
        <div className={`grid gap-2 ${hasSecondaryDiscipline ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <label className="flex items-center gap-2 p-2 rounded bg-white/70 border border-cordel-master-dark/15 cursor-pointer">
            <input
              type="checkbox"
              checked={pratiquePercussion}
              onChange={(e) => setPratiquePercussion(e.target.checked)}
              disabled={saving}
              className="w-4 h-4 accent-cordel-wood cursor-pointer"
            />
            <span className="text-xs font-bold text-encre-noire">🏷️ {t('lot2.manualMember.primaryDiscipline')}</span>
          </label>
          {hasSecondaryDiscipline && (
            <label className="flex items-center gap-2 p-2 rounded bg-white/70 border border-cordel-master-dark/15 cursor-pointer">
              <input
                type="checkbox"
                checked={pratiqueDanse}
                onChange={(e) => setPratiqueDanse(e.target.checked)}
                disabled={saving}
                className="w-4 h-4 accent-cordel-wood cursor-pointer"
              />
              <span className="text-xs font-bold text-encre-noire">🎭 {t('lot2.manualMember.secondaryDiscipline')}</span>
            </label>
          )}
        </div>
      </div>

      {/* Section / Pupitre principal dynamique ou saisie libre */}
      <div className="flex flex-col gap-1">
        <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark flex items-center justify-between">
          <span>{t('lot2.manualMember.sectionLabel')}</span>
          <span className="text-[8px] font-semibold text-stone-500 normal-case">{t('lot2.manualMember.optional')}</span>
        </label>
        {sectionsList.length > 0 ? (
          <select
            value={instrument}
            onChange={(e) => setInstrument(e.target.value)}
            disabled={saving}
            className="theme-input text-xs font-bold py-1.5 px-2 bg-white"
          >
            <option value="">{t('lot2.manualMember.sectionUnassigned')}</option>
            {sectionsList.map((sec) => (
              <option key={sec} value={sec}>{sec}</option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            value={instrument}
            onChange={(e) => setInstrument(e.target.value)}
            placeholder={t('lot2.manualMember.sectionCustomPlaceholder')}
            disabled={saving}
            className="theme-input text-xs font-bold py-1.5 px-2 bg-white"
          />
        )}
      </div>

      {/* Statut administratif adhésion / cotisation */}
      <div className="p-2.5 rounded bg-white/70 border border-cordel-master-dark/15 flex items-center justify-between">
        <div className="flex flex-col">
          <span className="text-xs font-black text-encre-noire uppercase tracking-wider">
            {t('lot2.manualMember.membershipTitle')}
          </span>
          <span className="text-[10px] text-cordel-master-dark opacity-70">
            {cotisationAjour ? t('lot2.manualMember.statusPaidDesc') : t('lot2.manualMember.statusPendingDesc')}
          </span>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={cotisationAjour}
            onChange={(e) => setCotisationAjour(e.target.checked)}
            disabled={saving}
            className="w-4 h-4 accent-[var(--color-cordel-vert)] cursor-pointer"
          />
          <span className={`text-xs font-bold ${cotisationAjour ? 'text-green-800' : 'text-stone-600'}`}>
            {cotisationAjour ? `✅ ${t('lot2.manualMember.badgePaid')}` : `⏳ ${t('lot2.manualMember.badgePending')}`}
          </span>
        </label>
      </div>
    </>
  );
}
