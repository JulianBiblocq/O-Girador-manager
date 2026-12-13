/**
 * Utilitaires et fonctions pures pour le Pôle Diffusion (Production & Prestations).
 * Source unique de vérité pour la normalisation des statuts du cycle de vie.
 */

import { toIsoDateString } from './treasuryMathUtils.js';

export const GIG_WORKFLOW_ORDER = [
  '1_demande',
  '3_devis',
  '2_option',
  '4_contrat',
  '5_facture',
  '6_paye'
];

const STATUS_ALIASES = {
  '1_demande': '1_demande',
  '1_demande_recue': '1_demande',
  '1_prospect': '1_demande',
  '2_option': '2_option',
  '2_option_posee': '2_option',
  '3_devis': '3_devis',
  '3_devis_envoye': '3_devis',
  '4_contrat': '4_contrat',
  '4_contrat_envoye': '4_contrat',
  '5_facture': '5_facture',
  '5_facture_emise': '5_facture',
  '6_paye': '6_paye',
  '6_valide': '6_paye',
  '7_annule': '7_annule'
};

/**
 * Ramène toute variante de statut historique ou d'action vers son étape canonique unique.
 */
export const normalizeGigStatus = (status) => {
  const clean = String(status || '').trim();
  return STATUS_ALIASES[clean] || clean || '1_demande';
};

/**
 * Compare un statut de dossier et une étape cible de façon tolérante aux variantes.
 */
export const matchesGigStatus = (gigStatus, targetStatus) => {
  return normalizeGigStatus(gigStatus) === normalizeGigStatus(targetStatus);
};

/**
 * Retourne l'indice d'avancement dans l'entonnoir (0..5), ou -1 si annulé / inconnu.
 */
export const getGigWorkflowStepIndex = (status) => {
  const normalized = normalizeGigStatus(status);
  if (normalized === '7_annule') return -1;
  return GIG_WORKFLOW_ORDER.indexOf(normalized);
};

/**
 * Indique si le dossier a atteint ou dépassé l'engagement contractuel (levée d'option Agenda).
 */
export const isGigConfirmedStatus = (status) => {
  return ['4_contrat', '5_facture', '6_paye'].includes(normalizeGigStatus(status));
};

/**
 * Indique si une facture est émise ou réglée sur le dossier.
 */
export const isGigInvoicedOrBeyond = (status) => {
  return ['5_facture', '6_paye'].includes(normalizeGigStatus(status));
};

/**
 * Indique si le dossier est définitivement payé / validé.
 */
export const isGigPaidStatus = (status) => {
  return normalizeGigStatus(status) === '6_paye';
};

/**
 * Calculateur du badge d'alerte "À relancer" (relance dépassée ou prévue dans les 7 jours).
 */
export const isToRelance = (dateRelanceVal) => {
  const iso = toIsoDateString(dateRelanceVal);
  if (!iso) return false;
  const relanceDate = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(relanceDate.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const in7Days = new Date(today);
  in7Days.setDate(in7Days.getDate() + 7);
  return relanceDate <= in7Days;
};

/**
 * Convertit une date de dossier (Timestamp Firestore, objet `{ seconds }`, ISO, `Date`) en millisecondes locales.
 * Retourne `0` si la valeur est absente ou invalide (jamais de `Invalid Date`).
 */
export const toGigDateMs = (value) => {
  const iso = toIsoDateString(value);
  if (!iso) return 0;
  const ms = new Date(`${iso}T00:00:00`).getTime();
  return Number.isNaN(ms) ? 0 : ms;
};

/**
 * Formate une date de dossier de façon sûre pour l'affichage (`fr-FR` ou `pt-BR`) ; chaîne vide si invalide.
 */
export const formatGigDate = (value, locale = 'fr') => {
  const ms = toGigDateMs(value);
  if (!ms) return '';
  return new Date(ms).toLocaleDateString(String(locale).startsWith('pt') ? 'pt-BR' : 'fr-FR');
};
