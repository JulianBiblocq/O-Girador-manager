/**
 * Utilitaires purs pour la ligne de cotisation adhérent (MemberTreasuryRow)
 * et le moteur comptable. Préserve strictement un tarif de 0 € (jamais remplacé par 10 €),
 * synchronise les champs de statut / exonération et calcule les montants en centimes entiers.
 */

import { parseAmountFloat, toCents, fromCents, normalizeTextKey } from './treasuryMathUtils.js';

/**
 * Résout le montant de l'adhésion de base sans jamais remplacer 0 € par un tarif arbitraire.
 *
 * @param {number|string|null|undefined} rawAmount Valeur issue de la configuration d'association
 * @returns {number} Montant >= 0 en euros
 */
export function resolveBaseAdhesionAmount(rawAmount) {
  if (rawAmount === undefined || rawAmount === null || rawAmount === '') {
    return 0;
  }
  const parsed = parseAmountFloat(rawAmount);
  return parsed > 0 ? fromCents(toCents(parsed)) : 0;
}

/**
 * Résout le statut canonique d'un adhérent (`paid` | `partial` | `exempted` | `unpaid`)
 * en tenant compte de `isCotisationExoneree`, `paymentStatus` et `cotisation.statut`.
 *
 * @param {Object} member Document utilisateur Firestore
 * @returns {string} Statut normalisé
 */
export function resolveMemberCotisationStatus(member) {
  if (!member) return 'unpaid';
  const rawPayment = normalizeTextKey(member.paymentStatus || '');
  const rawCotStatut = normalizeTextKey(member.cotisation?.statut || '');

  if (member.isCotisationExoneree === true || rawPayment === 'exempted' || rawPayment === 'exonere' || rawCotStatut === 'exonere') {
    return 'exempted';
  }
  if (rawPayment === 'paid' || rawPayment === 'a_jour' || rawCotStatut === 'a_jour') {
    return 'paid';
  }
  if (rawPayment === 'partial' || rawPayment === 'en_cours' || rawCotStatut === 'en_cours') {
    return 'partial';
  }
  return 'unpaid';
}

/**
 * Recherche une option de cotisation configurée dans l'association à partir d'un identifiant ou libellé.
 * Ne force jamais de tarif en dur si l'option n'est pas configurée dans l'association.
 *
 * @param {string} optKey Identifiant ou libellé d'option
 * @param {Array<Object>} optionsCotisation Options configurées de l'association
 * @returns {Object|null} Option résolue ou null
 */
export function resolveMemberOption(optKey, optionsCotisation = []) {
  if (!optKey) return null;
  const list = Array.isArray(optionsCotisation) ? optionsCotisation : [];
  const normKey = normalizeTextKey(optKey);

  const exact = list.find((o) =>
    o.id === optKey ||
    normalizeTextKey(o.id) === normKey ||
    normalizeTextKey(o.nom) === normKey ||
    normalizeTextKey(o.label) === normKey
  );
  if (exact) {
    return {
      ...exact,
      id: exact.id || exact.nom || exact.label,
      nom: exact.nom || exact.label || String(optKey),
      montant: resolveBaseAdhesionAmount(exact.montant !== undefined ? exact.montant : exact.amount)
    };
  }

  // Correspondance tolérante uniquement sur les options réellement configurées dans l'association
  const fuzzy = list.find((o) => {
    const optLabel = normalizeTextKey(`${o.id || ''} ${o.nom || ''} ${o.label || ''}`);
    return Boolean(optLabel && (optLabel.includes(normKey) || normKey.includes(optLabel)));
  });
  if (fuzzy) {
    return {
      ...fuzzy,
      id: fuzzy.id || fuzzy.nom || fuzzy.label,
      nom: fuzzy.nom || fuzzy.label || String(optKey),
      montant: resolveBaseAdhesionAmount(fuzzy.montant !== undefined ? fuzzy.montant : fuzzy.amount)
    };
  }

  return typeof optKey === 'string' && optKey.trim()
    ? { id: optKey, nom: optKey, montant: 0 }
    : null;
}

/**
 * Déduplique les options souscrites d'un adhérent sans empiler deux fois la même option.
 *
 * @param {Array<string>} optionKeys Clés d'options brutes
 * @param {Array<Object>} optionsCotisation Options configurées
 * @returns {Array<Object>} Liste unique d'options résolues
 */
export function deduplicateMemberOptions(optionKeys = [], optionsCotisation = []) {
  const seenIds = new Set();
  const result = [];
  (optionKeys || []).forEach((key) => {
    const resolved = resolveMemberOption(key, optionsCotisation);
    if (!resolved) return;
    const dedupKey = normalizeTextKey(resolved.id || resolved.nom);
    if (!dedupKey || seenIds.has(dedupKey)) return;
    seenIds.add(dedupKey);
    result.push(resolved);
  });
  return result;
}

/**
 * Calcule le total dû par un adhérent en centimes entiers puis le retourne en euros exacts.
 *
 * @param {Object} params Paramètres de cotisation
 * @returns {number} Montant dû exact en euros (0 si exonéré)
 */
export function computeMemberDueEuros({ hasBaseAdhesion, baseAdhesionAmount, activeOptions = [], isExempted = false }) {
  if (isExempted) return 0;
  let totalCents = hasBaseAdhesion ? toCents(resolveBaseAdhesionAmount(baseAdhesionAmount)) : 0;
  activeOptions.forEach((opt) => {
    totalCents += toCents(opt?.montant);
  });
  return fromCents(totalCents);
}

/**
 * Construit le payload Firestore synchronisé lors d'un pointage manuel de cotisation.
 * Maintient en cohérence stricte `paymentStatus`, `cotisationAjour`, `isCotisationExoneree`,
 * `paymentDate` / `paidAt` et le sous-objet `cotisation`.
 *
 * @param {Object} member Document adhérent courant
 * @param {string} newStatus Nouveau statut (`paid` | `partial` | `exempted` | `unpaid`)
 * @param {string} [nowIso] Horodatage ISO courant
 * @returns {Object} Champs à mettre à jour sur `/users/{uid}`
 */
export function buildMemberStatusUpdatePayload(member, newStatus, nowIso = new Date().toISOString()) {
  const isPaid = newStatus === 'paid';
  const isExempted = newStatus === 'exempted';
  const isUpToDate = isPaid || isExempted;
  const cotStatut = isExempted ? 'exonere' : (isPaid ? 'a_jour' : (newStatus === 'partial' ? 'en_cours' : 'non_paye'));
  const existingDate = member?.paymentDate || member?.paidAt || null;
  const nextPaymentDate = isPaid ? (existingDate || nowIso) : (newStatus === 'unpaid' ? null : existingDate);

  return {
    paymentStatus: newStatus,
    cotisationAjour: isUpToDate,
    isCotisationExoneree: isExempted,
    paymentDate: nextPaymentDate,
    paidAt: nextPaymentDate,
    cotisation: {
      ...(member?.cotisation || {}),
      aJour: isUpToDate,
      statut: cotStatut,
      datePaiement: nextPaymentDate,
      derniereMiseAJour: nowIso
    }
  };
}
