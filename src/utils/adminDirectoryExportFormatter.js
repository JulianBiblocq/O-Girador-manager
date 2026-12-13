/**
 * Formatage unitaire bilingue des cellules de l'export CSV Annuaire Secrétariat.
 * Extrait de `adminDirectoryExportUtils.js` (protocole anti-monolithe).
 */

import { formatPratiques } from './instrumentUtils.js';

function formatPushReachableLabel(member, t) {
  if (Array.isArray(member?.fcmTokens) && member.fcmTokens.length > 0) {
    return t ? t('lot2.secretariatUi.exportPushYes', 'Joignable (Oui)') : 'Joignable (Oui)';
  }
  const diagLabel = member?.pushDiagnostics?.label || (t ? t('lot2.secretariatUi.memberPending', 'En attente') : 'En attente');
  return t ? t('lot2.secretariatUi.exportPushNo', { label: diagLabel }) : `Non joignable (${diagLabel})`;
}

/**
 * Formate la valeur d'une colonne CSV pour un adhérent donné (FR/PT-BR).
 */
export function formatDirectoryCsvCell(member, fieldKey, {
  baseAdhesionAmount = 0,
  optionsCotisation = [],
  currentYear = new Date().getFullYear(),
  t,
  tRole
}) {
  const tr = (key, fallback) => (t ? t(key, fallback) : fallback);
  const val = member[fieldKey];
  if (fieldKey === 'pushReachable') return formatPushReachableLabel(member, t);
  if (fieldKey === 'instrumentsJoues') return formatPratiques(member);
  if (fieldKey === 'niveau' || fieldKey === 'niveauDanse') {
    if (val === 'confirme') return tr('lot2.secretariatUi.exportLevelConfirmed', 'Confirmé');
    if (val === 'debutant') return tr('lot2.secretariatUi.exportLevelBeginner', 'Débutant');
    return tr('lot2.secretariatUi.exportLevelNone', 'Aucun');
  }
  if (fieldKey === 'role') {
    return val === 'membre' || !val
      ? (member.genre === 'femme' ? tr('secretariat.badgeMemberFem', 'Adhérente') : tr('secretariat.badgeMemberMasc', 'Adhérent'))
      : tRole(val, member.genre);
  }
  if (fieldKey === 'tags') return Array.isArray(val) ? val.join(', ') : '';
  if (fieldKey === 'droitImage') {
    if (member.droitImage === false) return tr('lot2.secretariatUi.exportRefused', 'Refusé');
    if (member.droitImage === true) return tr('lot2.secretariatUi.exportGranted', 'Accordé');
    return tr('lot2.secretariatUi.exportNotSpecified', 'Non renseigné');
  }
  if (fieldKey === 'aptitudeMedicale') {
    return member.aptitudeMedicale === true
      ? tr('lot2.secretariatUi.exportAttested', 'Attestée')
      : tr('lot2.secretariatUi.exportNotAttested', 'Non attestée');
  }
  if (fieldKey === 'isDependent') {
    if (member.isDependent === true) {
      return member.managedBy
        ? tr('lot2.secretariatUi.exportDependentAttached', 'Rattaché (mineur/dépendant)')
        : tr('lot2.secretariatUi.exportDependentSimple', 'Rattaché');
    }
    return tr('lot2.secretariatUi.exportAutonomous', 'Autonome');
  }
  if (fieldKey === 'adhesionBase') return val !== false ? tr('lot2.secretariatUi.exportYes', 'Oui') : tr('lot2.secretariatUi.exportNo', 'Non');
  if (fieldKey === 'selectedOptions') {
    return (member.selectedOptions || [])
      .map((optId) => optionsCotisation.find((o) => o.id === optId)?.nom)
      .filter(Boolean)
      .join(', ');
  }
  if (fieldKey === 'montantTotal') {
    const hasBase = member.adhesionBase !== false;
    const baseAmount = hasBase ? parseFloat(baseAdhesionAmount) || 0 : 0;
    const optionsAmount = (member.selectedOptions || []).reduce((sum, optId) => {
      const opt = optionsCotisation.find((o) => o.id === optId);
      return sum + (opt ? parseFloat(opt.montant) || 0 : 0);
    }, 0);
    return baseAmount + optionsAmount;
  }
  if (fieldKey === 'anneeEnCours') return currentYear;
  if (fieldKey === 'paymentStatus') {
    if (val === 'paid') return tr('lot2.secretariatUi.exportPaid', 'À jour');
    if (val === 'partial') return tr('lot2.secretariatUi.exportPartial', 'Partiel');
    return tr('lot2.secretariatUi.exportUnpaid', 'Non payé');
  }
  if (fieldKey === 'adresse') {
    if (member.adresseRue || member.adresseCP || member.adresseVille) {
      return [member.adresseRue, member.adresseCP, member.adresseVille].filter(Boolean).join(', ');
    }
    return member.adresse || member.adressePhysique || '';
  }
  if (fieldKey === 'dietaryRestrictions') return Array.isArray(val) ? val.join(', ') : (val || '');
  if (fieldKey === 'allergies') return val || '';
  if (val === undefined || val === null) return '';
  return String(val);
}
