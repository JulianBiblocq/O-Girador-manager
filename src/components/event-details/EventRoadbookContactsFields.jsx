import React from 'react';
import { useTranslation } from '../LanguageContext';
import { useTerminologyContext } from '../TerminologyContext';
import { resolveAssociationSections } from '../../utils/associationSectionsHelper';
import { getUniverseDefaultInstruments } from '../../constants/universeDefaults';

/**
 * Sous-composant de saisie des contacts clés du jour J (Orga, Référent groupe, Chefs de pupitre).
 * Résout dynamiquement la liste des pupitres depuis l'association active ou l'univers culturel.
 *
 * @param {Object} props
 * @param {Object} props.contactsJourJ - Données des contacts
 * @param {Function} props.onChange - Fonction de mise à jour (champ, valeur)
 * @param {Array} props.allUsers - Liste des membres
 * @param {Array<string>} [props.pupitresList] - Noms réels des pupitres configurés
 * @param {Object|null} [props.associationData] - Document association pour résolution multi-univers
 * @param {string} [props.universeId] - Identifiant d'univers culturel optionnel
 * @param {boolean} [props.disabled] - Désactivation des champs
 */
export default function EventRoadbookContactsFields({
  contactsJourJ = {},
  onChange,
  allUsers = [],
  pupitresList = [],
  associationData = null,
  universeId = '',
  disabled = false
}) {
  const { t } = useTranslation();
  const { universeId: ctxUniverseId } = useTerminologyContext();
  const referentsPupitres = contactsJourJ.referentsPupitres || [];

  const resolvedSections = resolveAssociationSections(associationData).sections;
  const effectiveUniverse = universeId || associationData?.universeId || ctxUniverseId;
  const availablePupitres =
    Array.isArray(pupitresList) && pupitresList.length > 0
      ? pupitresList
      : resolvedSections.length > 0
        ? resolvedSections
        : getUniverseDefaultInstruments(effectiveUniverse);

  const handleAddReferentPupitre = (pupitre) => {
    if (!pupitre || referentsPupitres.some((p) => p.pupitre === pupitre)) return;
    const updated = [...referentsPupitres, { pupitre, memberId: '' }];
    onChange('referentsPupitres', updated);
  };

  const handleUpdateReferentPupitre = (index, memberId) => {
    const updated = [...referentsPupitres];
    updated[index] = { ...updated[index], memberId };
    onChange('referentsPupitres', updated);
  };

  const handleRemoveReferentPupitre = (index) => {
    const updated = referentsPupitres.filter((_, i) => i !== index);
    onChange('referentsPupitres', updated);
  };

  return (
    <div className="p-2.5 bg-white/70 dark:bg-stone-800/70 rounded border border-encre-noire/10 flex flex-col gap-2">
      <span className="text-[9px] font-black uppercase text-cordel-wood">
        {t('agenda.roadbookContacts.title')}
      </span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="text"
          placeholder={t('agenda.roadbookContacts.organizerNamePlaceholder')}
          value={contactsJourJ.referentOrgaNom || ''}
          onChange={(e) => onChange('referentOrgaNom', e.target.value)}
          disabled={disabled}
          className="theme-input text-[9px] py-1 px-1.5"
        />
        <input
          type="tel"
          placeholder={t('agenda.roadbookContacts.organizerPhonePlaceholder')}
          value={contactsJourJ.referentOrgaTel || ''}
          onChange={(e) => onChange('referentOrgaTel', e.target.value)}
          disabled={disabled}
          className="theme-input text-[9px] py-1 px-1.5"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[8px] uppercase font-bold text-cordel-master-dark">
          {t('agenda.roadbookContacts.groupReferentLabel')}
        </label>
        <select
          value={contactsJourJ.referentGroupeId || ''}
          onChange={(e) => onChange('referentGroupeId', e.target.value)}
          disabled={disabled}
          className="theme-input text-[9px] py-1 px-1.5 bg-white"
        >
          <option value="">{t('agenda.roadbookContacts.selectReferentPlaceholder')}</option>
          {allUsers.map((u) => (
            <option key={u.id} value={u.id}>
              {u.prenom} {u.nom} {u.telephone ? `(${u.telephone})` : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Référents Pupitres */}
      <div className="flex flex-col gap-1.5 pt-1.5 border-t border-dashed border-encre-noire/15">
        <div className="flex items-center justify-between">
          <span className="text-[8px] uppercase font-bold text-cordel-master-dark">
            {t('agenda.roadbookContacts.sectionLeadersLabel')}
          </span>
          <select
            value=""
            onChange={(e) => handleAddReferentPupitre(e.target.value)}
            disabled={disabled}
            className="text-[8px] font-bold py-0.5 px-1 rounded border border-encre-noire/20"
          >
            <option value="">{t('agenda.roadbookContacts.addSectionOption')}</option>
            {availablePupitres
              .filter((p) => !referentsPupitres.some((r) => r.pupitre === p))
              .map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
          </select>
        </div>

        {referentsPupitres.map((refPup, idx) => (
          <div key={refPup.pupitre} className="flex items-center gap-1.5">
            <span className="text-[8.5px] font-black w-16 text-cordel-wood shrink-0">
              {refPup.pupitre} :
            </span>
            <select
              value={refPup.memberId || ''}
              onChange={(e) => handleUpdateReferentPupitre(idx, e.target.value)}
              disabled={disabled}
              className="theme-input text-[8.5px] py-0.5 px-1 bg-white flex-1"
            >
              <option value="">{t('agenda.roadbookContacts.selectSectionLeaderPlaceholder')}</option>
              {allUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.prenom} {u.nom}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleRemoveReferentPupitre(idx)}
              disabled={disabled}
              title={t('agenda.roadbookContacts.removeSectionLeaderTitle')}
              className="text-red-600 hover:text-red-800 font-black text-xs px-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
