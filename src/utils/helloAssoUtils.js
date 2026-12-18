/**
 * Utilitaires purs HelloAsso côté client : construction dynamique d'URL webhook
 * et conversion exacte des montants HelloAsso v5 (toujours en centimes entiers).
 */

import { doc, getDoc } from 'firebase/firestore';
import { isValidPercussionInstrument } from './memberArtisticProfileUtils.js';

/**
 * Construit dynamiquement l'URL du webhook HelloAsso en fonction du projet et de la région Firebase.
 *
 * @param {string} groupId Identifiant de l'association
 * @returns {string} URL HTTPS complète du webhook
 */
export function buildHelloAssoWebhookUrl(groupId) {
  const region = (import.meta?.env?.VITE_FIREBASE_FUNCTIONS_REGION || 'us-central1').trim();
  const projectId = (import.meta?.env?.VITE_FIREBASE_PROJECT_ID || 'o-girador-7828c').trim();
  const cleanGroup = encodeURIComponent(String(groupId || ''));
  return `https://${region}-${projectId}.cloudfunctions.net/helloAssoWebhook?groupId=${cleanGroup}`;
}

/**
 * Convertit un montant brut HelloAsso v5 (toujours en centimes entiers) en euros exacts.
 * Aucune heuristique `> 1000` : 1000 centimes = 10.00 €, 500 centimes = 5.00 €.
 *
 * @param {number|Object|null|undefined} rawCents Montant en centimes ou objet { total, amount }
 * @returns {number} Montant exact en euros
 */
export function centsToEuros(rawCents) {
  let num = 0;
  if (typeof rawCents === 'number') {
    num = rawCents;
  } else if (rawCents && typeof rawCents === 'object') {
    num = Number(rawCents.total !== undefined ? rawCents.total : rawCents.amount);
  } else if (typeof rawCents === 'string' && rawCents.trim() !== '') {
    num = Number(rawCents);
  }
  return Number.isFinite(num) && num > 0 ? Math.round(num) / 100 : 0;
}

/**
 * Résout un montant en euros en distinguant explicitement centimes HelloAsso vs euros déjà convertis.
 *
 * @param {Object} params Paramètres typés
 * @returns {number} Montant exact en euros
 */
export function resolveHelloAssoAmountEuros({ amountCents, amountEur } = {}) {
  if (amountEur !== undefined && amountEur !== null && Number.isFinite(Number(amountEur))) {
    const val = Number(amountEur);
    return val > 0 ? Math.round(val * 100) / 100 : 0;
  }
  return centsToEuros(amountCents);
}

/**
 * Construit la clé scopée multi-tenant `${groupId}__${email}` pour le sas `pending_payments`.
 *
 * @param {string} groupId Identifiant de l'association
 * @param {string} email Adresse e-mail du membre
 * @returns {string|null} Clé documentaire sécurisée
 */
export function buildScopedPendingPaymentId(groupId, email) {
  const cleanGroup = String(groupId || '').trim().toLowerCase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanGroup || !cleanEmail) return null;
  return `${cleanGroup}__${cleanEmail}`;
}

/**
 * Vérifie si un document `pending_payments` appartient bien au groupe ciblé (ou est legacy sans groupId).
 *
 * @param {Object} pendingData Données du document pending_payments
 * @param {string} targetGroupId Identifiant de l'association courante
 * @returns {boolean} true si concordant
 */
export function isPendingPaymentGroupCompatible(pendingData, targetGroupId) {
  const docGroup = String(pendingData?.groupId || '').trim().toLowerCase();
  const cleanTarget = String(targetGroupId || '').trim().toLowerCase();
  if (!docGroup) return true;
  return Boolean(cleanTarget) && docGroup === cleanTarget;
}

/**
 * Recherche un paiement HelloAsso en attente dans `pending_payments` avec scoping multi-tenant
 * (`${groupId}__${email}` prioritaire, repli legacy `${email}` uniquement si groupId concordant).
 *
 * @param {Object} dbInstance Instance Firestore client
 * @param {Object} params Identifiants association et e-mail
 * @returns {Promise<Object|null>} Données du paiement compatible ou null
 */
export async function fetchScopedPendingPayment(dbInstance, { groupId, email }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!dbInstance || !cleanEmail) return null;

  const scopedId = buildScopedPendingPaymentId(groupId, cleanEmail);
  if (scopedId) {
    try {
      const scopedSnap = await getDoc(doc(dbInstance, 'pending_payments', scopedId));
      if (scopedSnap.exists()) {
        const data = scopedSnap.data() || {};
        if (isPendingPaymentGroupCompatible(data, groupId)) return data;
      }
    } catch {
      // Les règles Firestore peuvent restreindre la lecture directe de `${groupId}__${email}` côté client :
      // on poursuit silencieusement vers le repli legacy `${email}` (la réconciliation finale est assurée par onUserCreate).
    }
  }

  const legacySnap = await getDoc(doc(dbInstance, 'pending_payments', cleanEmail));
  if (legacySnap.exists()) {
    const data = legacySnap.data() || {};
    if (isPendingPaymentGroupCompatible(data, groupId)) return data;
  }
  return null;
}

/**
 * Vérifie si le document `pending_payments/${email}` exigé par les règles Firestore
 * (`canSelfAssignUserGroup`) existe et correspond exactement au `groupId` cible.
 *
 * @param {Object} dbInstance Instance Firestore client
 * @param {Object} params Identifiants association et e-mail
 * @returns {Promise<boolean>} true si l'auto-activation via `pending_payments/{email}` est autorisée
 */
export async function hasVerifiedDirectEmailPendingPayment(dbInstance, { groupId, email }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanTarget = String(groupId || '').trim().toLowerCase();
  if (!dbInstance || !cleanEmail || !cleanTarget) return false;

  const directSnap = await getDoc(doc(dbInstance, 'pending_payments', cleanEmail));
  if (!directSnap.exists()) return false;
  const data = directSnap.data() || {};
  const docGroup = String(data.groupId || '').trim().toLowerCase();
  return !data.reconciled && docGroup === cleanTarget;
}

/**
 * Détermine si le profil utilisateur existant atteste déjà d'une pratique percussion
 * (`pratiquePercussion === true` ou instrument/pupitre percussion renseigné).
 *
 * @param {Object|null} existingUser Document utilisateur Firestore existant
 * @returns {boolean} true si une pratique percussion est déjà établie
 */
export function hasExistingPercussionProfile(existingUser = null) {
  if (!existingUser || typeof existingUser !== 'object') return false;
  if (existingUser.pratiquePercussion === true) return true;
  if (isValidPercussionInstrument(existingUser.instrument)) return true;
  if (isValidPercussionInstrument(existingUser.instrumentPrincipal)) return true;
  if (Array.isArray(existingUser.instrumentsJoues)) {
    return existingUser.instrumentsJoues.some((inst) => isValidPercussionInstrument(inst));
  }
  return false;
}

/**
 * Résout le drapeau `pratiquePercussion` lors d'une synchro HelloAsso.
 * Préserve `true` si le paiement porte sur une adhésion seule (`selectedOptions: []`)
 * et que le membre possède déjà une pratique ou un instrument de percussion renseigné.
 *
 * @param {Object|null} existingUser Document utilisateur Firestore existant
 * @param {Object|null} optionsAnalysis Résultat de `detectHelloAssoOptions`
 * @returns {boolean} Valeur sûre à persister pour `pratiquePercussion`
 */
export function resolveHelloAssoPratiquePercussion(existingUser, optionsAnalysis) {
  if (optionsAnalysis?.pratiquePercussion) return true;
  const selectedOpts = Array.isArray(optionsAnalysis?.selectedOptions) ? optionsAnalysis.selectedOptions : [];
  if (selectedOpts.length === 0 && hasExistingPercussionProfile(existingUser)) {
    return true;
  }
  return Boolean(optionsAnalysis?.pratiquePercussion);
}
