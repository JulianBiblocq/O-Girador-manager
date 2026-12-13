import React from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import { resolveAdaptiveLegalLabels } from '../../../utils/legalLocaleLabelsHelper';

/**
 * Champs légaux optionnels imprimés sur les contrats et factures PDF :
 * licence d'entrepreneur de spectacles / registre culturel, nom et fonction du représentant légal.
 */
export default function LegalContractFieldsBlock({ formData = {}, handleChange, saving }) {
  const { t, locale } = useTranslation();
  const legalLabels = resolveAdaptiveLegalLabels(formData, locale, t);

  const fields = [
    {
      key: 'licenceSpectacle',
      label: legalLabels.licenceLabel,
      placeholder: legalLabels.licencePlaceholder,
      className: 'font-mono'
    },
    {
      key: 'representantLegalNom',
      label: t('vitrine.admin.general.legalInfoBlock.representantLegalNom', 'Représentant légal : Nom (Optionnel)'),
      placeholder: t('vitrine.admin.general.legalInfoBlock.exRepresentantLegalNom', 'ex: Marie Dupont'),
      className: ''
    },
    {
      key: 'representantLegalFonction',
      label: t('vitrine.admin.general.legalInfoBlock.representantLegalFonction', 'Représentant légal : Fonction (Optionnel)'),
      placeholder: t('vitrine.admin.general.legalInfoBlock.exRepresentantLegalFonction', 'ex: Présidente'),
      className: ''
    }
  ];

  return (
    <div className="flex flex-col gap-1 border-t border-dashed border-cordel-master-dark/15 pt-3">
      <span className="text-[8px] font-normal italic text-cordel-wood">
        {t('vitrine.admin.general.legalInfoBlock.sImprimeSurLesContrats', "S'imprime sur les contrats PDF")}
      </span>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {fields.map((field) => (
          <div key={field.key} className="flex flex-col gap-1">
            <label htmlFor={field.key} className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
              {field.label}
            </label>
            <input
              id={field.key}
              type="text"
              value={formData[field.key] || ''}
              onChange={(e) => handleChange(field.key, e.target.value)}
              disabled={saving}
              placeholder={field.placeholder}
              className={`theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full ${field.className}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
