import React from 'react';
import CordelCard from '../../CordelCard';
import { useTranslation } from '../../LanguageContext';
import { hasAssociationDanceSection } from '../../../utils/associationSectionsHelper';

/**
 * Interrupteur global d'activation ou de masquage de la section Danse
 * pour l'ensemble des modules de l'association (sans supprimer les données historiques).
 */
export default function DanceSectionToggleCard({ formData, handleChange, saving, t }) {
  const { t: tHook } = useTranslation();
  const tFunc = t || tHook;
  const isDanceActive = hasAssociationDanceSection(formData);

  const handleToggle = () => {
    if (saving) return;
    handleChange('hasDanceSection', !isDanceActive);
  };

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="py-3.5 px-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-left">
          <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-2">
            <span>💃</span>
            <span>{tFunc('settings.organization.danceSection.title')}</span>
          </h3>
          <p className="text-[11px] text-cordel-master-dark/80 mt-1 leading-relaxed">
            {tFunc('settings.organization.danceSection.description')}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isDanceActive}
          disabled={saving}
          onClick={handleToggle}
          className={`shrink-0 px-3.5 py-2 rounded-lg border-2 font-black text-[11px] uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
            isDanceActive
              ? 'bg-emerald-700 text-white border-emerald-900 shadow-sm'
              : 'bg-cordel-bg-light text-cordel-master-dark border-cordel-master-dark/30'
          }`}
        >
          <span
            className={`inline-block w-3 h-3 rounded-full border ${
              isDanceActive ? 'bg-white border-emerald-200' : 'bg-cordel-master-dark/30 border-cordel-master-dark/40'
            }`}
          />
          <span>
            {isDanceActive
              ? tFunc('settings.organization.danceSection.activeBadge')
              : tFunc('settings.organization.danceSection.inactiveBadge')}
          </span>
        </button>
      </div>
    </CordelCard>
  );
}
