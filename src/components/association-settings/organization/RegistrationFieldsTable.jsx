import React, { useState } from 'react';
import CordelCard from '../../CordelCard';
import { DEFAULT_FIELDS_CONFIG } from '../../../hooks/useAssociationSettings';
import { useTranslation } from '../../LanguageContext';

/**
 * Accordéon repliable du formulaire d'inscription et des champs de profil des adhérents.
 * Aligné sur le gabarit Cordel des cartes de `TabOrganization` (fermé par défaut avec comptage dynamique).
 */
export default function RegistrationFieldsTable({ formData = {}, handleChange, saving }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const fieldsConfig = formData.fieldsConfig || DEFAULT_FIELDS_CONFIG;

  const handleToggleActive = (key) => {
    const current = fieldsConfig[key] || DEFAULT_FIELDS_CONFIG[key] || { enabled: true, isRequired: false };
    const updated = {
      ...fieldsConfig,
      [key]: {
        ...current,
        enabled: !current.enabled
      }
    };
    handleChange('fieldsConfig', updated);
  };

  const handleToggleRequired = (key) => {
    const current = fieldsConfig[key] || DEFAULT_FIELDS_CONFIG[key] || { enabled: true, isRequired: false };
    const updated = {
      ...fieldsConfig,
      [key]: {
        ...current,
        isRequired: !current.isRequired
      }
    };
    handleChange('fieldsConfig', updated);
  };

  const FIELDS_METADATA = [
    { key: 'telephone', label: t('settings.organization.registrationFieldsTable.telephone'), desc: t('settings.organization.registrationFieldsTable.contactMobileDuMembre') },
    { key: 'adresse', label: t('settings.organization.registrationFieldsTable.adressePhysique'), desc: t('settings.organization.registrationFieldsTable.domicileVille') },
    { key: 'surnom', label: t('settings.organization.registrationFieldsTable.surnomNomDeScene'), desc: t('settings.organization.registrationFieldsTable.apelidoAuSeinDeLa') },
    { key: 'tailleTshirt', label: t('settings.organization.registrationFieldsTable.tailleTShirt'), desc: t('settings.organization.registrationFieldsTable.mensurationsTextileHaut') },
    { key: 'taillePantalon', label: t('settings.organization.registrationFieldsTable.taillePantalonBas'), desc: t('settings.organization.registrationFieldsTable.mensurationsCostumeBas') },
    { key: 'droitImage', label: t('settings.organization.registrationFieldsTable.droitALImage'), desc: t('settings.organization.registrationFieldsTable.autorisationCaptationsDiffusions') },
    { key: 'aptitudeMedicale', label: t('settings.organization.registrationFieldsTable.aptitudeMedicale'), desc: t('settings.organization.registrationFieldsTable.questionnaireQsSportDecharge') },
    { key: 'lateralite', label: t('settings.organization.registrationFieldsTable.lateralite'), desc: t('settings.organization.registrationFieldsTable.gaucherOuDroitier') },
    { key: 'dateNaissance', label: t('settings.organization.registrationFieldsTable.dateDeNaissance'), desc: t('settings.organization.registrationFieldsTable.anniversairesCategoriesDAge') },
    { key: 'niveaux', label: t('settings.organization.registrationFieldsTable.niveauxTrombinoscope'), desc: t('settings.organization.registrationFieldsTable.affichageDesBadgesSurL') }
  ];

  // Calcul dynamique des champs configurés (actifs) et obligatoires
  const activeCount = FIELDS_METADATA.filter(f => {
    const cfg = fieldsConfig[f.key] || DEFAULT_FIELDS_CONFIG[f.key] || { enabled: true };
    return cfg.enabled !== false;
  }).length;

  const requiredCount = FIELDS_METADATA.filter(f => {
    const cfg = fieldsConfig[f.key] || DEFAULT_FIELDS_CONFIG[f.key] || { enabled: true, isRequired: false };
    return cfg.enabled !== false && cfg.isRequired;
  }).length;

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="p-0 overflow-hidden mb-4">
      <div
        onClick={() => setIsOpen((prev) => !prev)}
        className="py-3 px-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 w-full cursor-pointer bg-cordel-bg-light/60 hover:bg-cordel-bg-light transition-colors select-none"
      >
        <div className="flex items-center gap-2 text-left flex-1 min-w-0 break-words">
          <span className="text-sm">👥</span>
          <span className="text-xs font-black uppercase tracking-wider text-cordel-wood break-words">
            {t('settings.organization.registrationFieldsTable.formulaireDInscriptionProfilMembre')} {isOpen ? '▲' : '▾'}
          </span>
          <span className="text-[9px] text-cordel-master-dark/60 font-semibold hidden sm:inline">
            ({t('settings.organization.registrationFieldsTable.paramChampsConfiguresParamObligatoire').replace('{param}', activeCount).replace('{param}', requiredCount).replace('{param}', requiredCount > 1 ? 's' : '')})
          </span>
        </div>

        <button
          type="button"
          className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded border border-encre-noire/30 bg-white hover:bg-stone-50 text-encre-noire transition-all cursor-pointer shadow-2xs shrink-0"
        >
          {isOpen ? t('settings.organization.pupitresNomenclatureAccordion.fermer') : t('settings.organization.pupitresNomenclatureAccordion.configurer')}
        </button>
      </div>

      {isOpen && (
      <div className="p-4 border-t border-dashed border-cordel-master-dark/20 flex flex-col gap-2 text-left animate-fade-in bg-white/40">
        <p className="text-[10px] text-cordel-master-dark/70 font-semibold mb-2">
          {t('settings.organization.registrationFieldsTable.definissezLesInformationsCollecteesLors')}
        </p>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-cordel-master-dark/20 text-[9px] uppercase font-black text-cordel-master-dark/70">
              <th className="py-2 px-2">{t('settings.organization.registrationFieldsTable.champStandard')}</th>
              <th className="py-2 px-2 text-center w-28">{t('settings.organization.registrationFieldsTable.activation')}</th>
              <th className="py-2 px-2 text-center w-28">{t('settings.organization.registrationFieldsTable.exigence')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cordel-master-dark/10">
            {FIELDS_METADATA.map((f) => {
              const currentCfg = fieldsConfig[f.key] || DEFAULT_FIELDS_CONFIG[f.key] || { enabled: true, isRequired: false };
              const isEnabled = currentCfg.enabled !== false;
              const isRequired = Boolean(currentCfg.isRequired);

              return (
                <tr key={f.key} className="hover:bg-cordel-bg-light/40 transition-colors">
                  <td className="py-2.5 px-2">
                    <span className="font-extrabold text-encre-noire block text-[11px]">{f.label}</span>
                    <span className="text-[9px] text-stone-500 font-medium block">{f.desc}</span>
                  </td>

                  {/* Toggle Actif / Inactif */}
                  <td className="py-2.5 px-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(f.key)}
                      disabled={saving}
                      className={`px-2.5 py-1 text-[9px] font-black uppercase tracking-wider rounded transition-all cursor-pointer ${
                        isEnabled
                          ? 'bg-[var(--color-cordel-vert,#2d6a4f)] text-white shadow-2xs hover:brightness-110'
                          : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                      }`}
                    >
                      {isEnabled ? t('settings.organization.registrationFieldsTable.actif') : t('settings.organization.registrationFieldsTable.inactif')}
                    </button>
                  </td>

                  {/* Toggle Obligatoire / Facultatif */}
                  <td className="py-2.5 px-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleRequired(f.key)}
                      disabled={saving || !isEnabled}
                      className={`px-2 py-1 text-[9px] font-black uppercase tracking-wider rounded transition-all cursor-pointer ${
                        !isEnabled 
                          ? 'opacity-30 cursor-not-allowed bg-stone-100 text-stone-400' 
                          : isRequired
                            ? 'bg-[var(--color-cordel-rouge,#8b2a1a)] text-white shadow-2xs hover:brightness-110'
                            : 'bg-stone-100 text-stone-700 border border-stone-300 hover:bg-stone-200'
                      }`}
                    >
                      {isRequired ? t('settings.organization.registrationFieldsTable.obligatoire') : t('settings.organization.registrationFieldsTable.facultatif')}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      </div>
      )}
    </CordelCard>
  );
}
