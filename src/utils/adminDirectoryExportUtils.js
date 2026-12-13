/**
 * Utilitaires de configuration des colonnes et d'export CSV pour l'Annuaire Secrétariat.
 * Intègre le cloisonnement RGPD Art. 9 (opt-in explicite pour données médicales/alimentaires)
 * et la révocation propre de l'URL Blob après téléchargement.
 */

import { formatDirectoryCsvCell } from './adminDirectoryExportFormatter.js';

export const HEALTH_SENSITIVE_FIELD_KEYS = ['dietaryRestrictions', 'allergies'];

/**
 * Construit la configuration des catégories et champs exportables de l'annuaire.
 */
export function buildDirectoryColumnsConfig(t) {
  return {
    identity: {
      label: t('export.catIdentity', 'Identité & Contact'),
      fields: [
        { key: 'nom', label: t('export.nom', 'Nom'), defaultSelected: true },
        { key: 'prenom', label: t('export.prenom', 'Prénom'), defaultSelected: true },
        { key: 'email', label: t('export.email', 'Email'), defaultSelected: true },
        { key: 'telephone', label: t('export.telephone', 'Téléphone'), defaultSelected: true },
        { key: 'pushReachable', label: t('export.pushReachable', 'Notifications Push'), defaultSelected: true },
        { key: 'adresse', label: t('export.adresse', 'Adresse physique'), defaultSelected: false }
      ]
    },
    artistic: {
      label: t('export.catArtistic', 'Profil & Pratiques'),
      fields: [
        { key: 'instrumentsJoues', label: t('export.instrumentsJoues', 'Sections / Pratiques'), defaultSelected: true },
        { key: 'niveau', label: t('lot2.secretariatUi.exportPrimaryLevel', 'Niveau pratique principale'), defaultSelected: false },
        { key: 'niveauDanse', label: t('lot2.secretariatUi.exportSecondaryLevel', 'Niveau pratique secondaire'), defaultSelected: false }
      ]
    },
    roles: {
      label: t('export.catRoles', 'Rôles & Statuts Administratifs'),
      fields: [
        { key: 'role', label: t('export.role', 'Rôle'), defaultSelected: true },
        { key: 'tags', label: t('export.tags', 'Badges / Étiquettes'), defaultSelected: false },
        { key: 'droitImage', label: t('export.droitImage', "Droit à l'image"), defaultSelected: false },
        { key: 'aptitudeMedicale', label: t('export.aptitudeMedicale', 'Aptitude médicale'), defaultSelected: false },
        { key: 'isDependent', label: t('export.isDependent', 'Statut mineur / rattaché'), defaultSelected: false }
      ]
    },
    treasury: {
      label: t('export.catTreasury', 'Trésorerie'),
      fields: [
        { key: 'paymentStatus', label: t('export.paymentStatus', 'Statut de paiement'), defaultSelected: false },
        { key: 'adhesionBase', label: t('export.adhesionBase', 'Adhésion de base'), defaultSelected: false },
        { key: 'selectedOptions', label: t('export.selectedOptions', 'Options cochées'), defaultSelected: false },
        { key: 'montantTotal', label: t('export.montantTotal', 'Montant total'), defaultSelected: false },
        { key: 'anneeEnCours', label: t('export.anneeEnCours', 'Année en cours'), defaultSelected: false }
      ]
    },
    logistics: {
      label: t('export.catLogistics', 'Logistique & Santé (RGPD Art. 9)'),
      isSensitiveHealthCategory: true,
      fields: [
        { key: 'dietaryRestrictions', label: t('export.dietaryRestrictions', 'Régime / Préférences alimentaires'), defaultSelected: false, sensitiveHealth: true },
        { key: 'allergies', label: t('export.allergies', 'Allergies & Précisions'), defaultSelected: false, sensitiveHealth: true }
      ]
    }
  };
}

/**
 * Construit les en-têtes et lignes CSV en appliquant le filtre RGPD Art. 9 :
 * aucune colonne santé/alimentation n'est exportée tant que `includeHealthData !== true`.
 */
export function buildDirectoryCsvMatrix({
  columnsConfig,
  checkedFields,
  filteredMembers,
  associationSettings,
  includeHealthData = false,
  t,
  tRole
}) {
  const activeHeaders = [];
  const fieldMapping = [];

  Object.entries(columnsConfig).forEach(([catKey, category]) => {
    category.fields.forEach((field) => {
      const isHealthField = Boolean(field.sensitiveHealth || HEALTH_SENSITIVE_FIELD_KEYS.includes(field.key));
      if (isHealthField && includeHealthData !== true) return;
      if (checkedFields[field.key]) {
        activeHeaders.push(field.label);
        fieldMapping.push({ key: field.key, catKey, label: field.label });
      }
    });
  });

  const baseAdhesionAmount = associationSettings?.montantAdhesion !== undefined
    ? associationSettings.montantAdhesion
    : (associationSettings?.montantCotisation || 0);
  const optionsCotisation = Array.isArray(associationSettings?.optionsCotisation)
    ? associationSettings.optionsCotisation
    : [];
  const currentYear = new Date().getFullYear();

  const rows = (filteredMembers || []).map((member) =>
    fieldMapping.map((field) =>
      formatDirectoryCsvCell(member, field.key, {
        baseAdhesionAmount,
        optionsCotisation,
        currentYear,
        t,
        tRole
      })
    )
  );

  return { activeHeaders, fieldMapping, rows };
}

/**
 * Formate et déclenche le téléchargement CSV compatible Excel France (UTF-8 BOM, `;`).
 */
export function exportDirectoryMembersToCsv({
  columnsConfig,
  checkedFields,
  filteredMembers,
  associationSettings,
  includeHealthData = false,
  onError = null,
  t,
  tRole
}) {
  const { activeHeaders, fieldMapping, rows } = buildDirectoryCsvMatrix({
    columnsConfig,
    checkedFields,
    filteredMembers,
    associationSettings,
    includeHealthData,
    t,
    tRole
  });

  if (fieldMapping.length === 0) {
    const errMsg = t ? t('lot2.secretariatUi.exportNoColumns', 'Veuillez sélectionner au moins une colonne à exporter.') : 'Veuillez sélectionner au moins une colonne à exporter.';
    if (onError) onError(errMsg);
    return { ok: false, error: errMsg };
  }

  const csvContent = '\uFEFF' + [activeHeaders, ...rows]
    .map((row) => row.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(';'))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const dateStr = new Date().toISOString().split('T')[0];
  link.setAttribute('download', `O_Girador_Membres_${dateStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true };
}
