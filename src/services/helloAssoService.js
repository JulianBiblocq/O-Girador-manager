/**
 * Service de synchronisation et de réconciliation HelloAsso & Cotisations.
 * Gère le mapping des options, les paiements échelonnés (3x), la réconciliation
 * des adhérents (customFields / email), l'écriture comptable sans doublon,
 * et la préservation stricte des saisies manuelles du trésorier.
 *
 * Conforme aux règles d'architecture et de modularité O-Girador-manager.
 */

import { collection, doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc, query, where, limit, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db } from '../firebase.js';
import { isMemberArchived } from '../utils/memberUtils.js';
import { hasAssociationDanceSection } from '../utils/associationSectionsHelper.js';
import { normalizeTextKey as normalizeStr } from '../utils/treasuryMathUtils.js';
import { resolveBaseAdhesionAmount, deduplicateMemberOptions, computeMemberDueEuros } from '../utils/memberTreasuryHelper.js';
import { buildHelloAssoWebhookUrl, centsToEuros, resolveHelloAssoAmountEuros, resolveHelloAssoPratiquePercussion } from '../utils/helloAssoUtils.js';

export { buildHelloAssoWebhookUrl, centsToEuros, resolveHelloAssoAmountEuros };

/**
 * Détecte les options d'adhésion, les formules de pratique, les paiements échelonnés (3x)
 * et les dons complémentaires depuis les items HelloAsso et les options configurées de l'association.
 *
 * @param {Array<Object>} items Liste des articles du panier HelloAsso
 * @param {Object} [rawData={}] Données brutes de la commande
 * @param {Array<Object>} [configuredOptions=[]] Liste des options configurées dans l'association
 * @returns {Object} Analyse complète des options, drapeaux métier et identifiants
 */
export function detectHelloAssoOptions(items = [], rawData = {}, configuredOptions = [], assocConfig = null) {
  const safeItems = Array.isArray(items) ? items : [];
  const safeConfiguredOptions = Array.isArray(configuredOptions) ? configuredOptions : [];
  const danceSectionActive = assocConfig ? hasAssociationDanceSection(assocConfig) : true;

  let formulePrincipale = null;
  const optionsAdditionnelles = [];
  let montantDons = 0;
  const detailsOptions = [];

  let hasAdhesionBase = false;
  let hasDanse = false;
  let hasPercussion = false;
  let isEchelonne = false;
  let echeanceCount = 1;
  const matchedOptionIds = new Set();

  for (const item of safeItems) {
    const rawName = (item.name || item.customName || '').trim();
    const cleanLower = rawName.toLowerCase();
    const cleanNormalized = normalizeStr(rawName);
    const itemType = (item.type || '').toLowerCase();
    const rawAmount = typeof item.amount === 'number' ? item.amount : (item.amount?.total || 0);
    const amountEuros = centsToEuros(rawAmount);

    // Correspondance dynamique avec les options configurées de l'association
    safeConfiguredOptions.forEach((cfgOpt) => {
      const cfgNom = normalizeStr(cfgOpt?.nom || cfgOpt?.label || '');
      const cfgId = cfgOpt?.id || cfgOpt?.nom;
      if (cfgId && cfgNom && cleanNormalized.includes(cfgNom)) {
        matchedOptionIds.add(cfgId);
      }
    });

    detailsOptions.push({
      name: rawName,
      type: itemType,
      amount: amountEuros
    });

    // 1. Dons complémentaires (5 €, 10 €, 20 € ou libre)
    if (
      itemType === 'donation' ||
      cleanLower.includes('don ') ||
      cleanLower === 'don' ||
      cleanNormalized.includes('don ') ||
      cleanNormalized === 'don' ||
      cleanNormalized.includes('pourboire')
    ) {
      montantDons += amountEuros;
      continue;
    }

    // 2. Adhésion de base
    if (
      cleanLower.includes('adhésion') ||
      cleanNormalized.includes('adhesion') ||
      itemType === 'membership'
    ) {
      hasAdhesionBase = true;
      if (!formulePrincipale) {
        formulePrincipale = rawName;
      }
    }

    // 3. Option Percussions (comptant ou échelonné)
    if (
      cleanLower.includes('percussion') ||
      cleanNormalized.includes('percussion')
    ) {
      hasPercussion = true;
      matchedOptionIds.add('percussions');
      if (cleanLower.includes('3x') || cleanNormalized.includes('3x') || cleanNormalized.includes('3 fois')) {
        isEchelonne = true;
        echeanceCount = 3;
      }
      if (!formulePrincipale || formulePrincipale.toLowerCase().includes('adhésion seule') || formulePrincipale.toLowerCase().includes('adhesion seule')) {
        formulePrincipale = rawName;
      }
    }

    // 4. Option Danse (comptant ou échelonné, uniquement si section Danse active)
    if (
      danceSectionActive && (
        cleanLower.includes('danse') ||
        cleanNormalized.includes('danse')
      )
    ) {
      hasDanse = true;
      matchedOptionIds.add('danse');
      if (cleanLower.includes('3x') || cleanNormalized.includes('3x') || cleanNormalized.includes('3 fois')) {
        isEchelonne = true;
        echeanceCount = 3;
      }
      if (!formulePrincipale || formulePrincipale.toLowerCase().includes('adhésion seule') || formulePrincipale.toLowerCase().includes('adhesion seule')) {
        formulePrincipale = rawName;
      }
    }

    // 5. Typage des options additionnelles matérielles / costumes (hors cotisation de cours)
    const isCostume = cleanNormalized.includes('costume') || cleanNormalized.includes('tenue') || cleanNormalized.includes('t-shirt') || cleanNormalized.includes('jupe') || cleanNormalized.includes('veste');
    const isInstrument = (cleanNormalized.includes('instrument') || cleanNormalized.includes('location')) && !cleanNormalized.includes('percussion') && !cleanNormalized.includes('cotisation');

    if (isCostume || isInstrument) {
      optionsAdditionnelles.push({
        nom: rawName,
        montant: amountEuros,
        categorie: isCostume ? 'costume' : 'instrument'
      });
    }
  }

  // Détection globale 3x depuis l'ensemble du payload
  const rawText = JSON.stringify(rawData || {}).toLowerCase();
  if (rawText.includes('3x') || rawText.includes('3 fois') || rawText.includes('echelonne') || rawText.includes('échelonné')) {
    isEchelonne = true;
    echeanceCount = 3;
  }

  // Construction unitaire et strictement dédupliquée des options de l'adhérent
  const finalSelectedOptions = new Set(matchedOptionIds);
  if (hasPercussion) {
    finalSelectedOptions.add('percussions');
  }
  if (hasDanse) {
    finalSelectedOptions.add('danse');
  }
  for (const opt of optionsAdditionnelles) {
    if (opt.id) {
      finalSelectedOptions.add(opt.id);
    }
  }

  // Construction de la formule principale synthétique
  if (hasPercussion && hasDanse) {
    formulePrincipale = 'Adhésion + Percussions + Danse';
  } else if (hasPercussion) {
    formulePrincipale = 'Adhésion + Percussions';
  } else if (hasDanse) {
    formulePrincipale = 'Adhésion + Danse';
  } else if (hasAdhesionBase) {
    if (!formulePrincipale || formulePrincipale.toLowerCase().includes('adhésion seule') || formulePrincipale.toLowerCase().includes('adhesion seule')) {
      formulePrincipale = formulePrincipale || 'Adhésion seule';
    }
  } else if (!formulePrincipale && safeItems.length > 0) {
    formulePrincipale = safeItems[0].name || 'Adhésion HelloAsso';
  } else if (!formulePrincipale) {
    formulePrincipale = 'Cotisation HelloAsso';
  }

  // Si au moins une cotisation / option est présente, l'adhésion de base est obligatoirement acquise
  if (hasPercussion || hasDanse || formulePrincipale) {
    hasAdhesionBase = true;
  }

  return {
    formulePrincipale,
    optionsAdditionnelles,
    // Ne classer en Dons QUE les lignes où l'article HelloAsso contient explicitement la mention "don" ou "pourboire"
    montantDons,
    detailsOptions,
    adhesionBase: hasAdhesionBase,
    pratiqueDanse: hasDanse,
    pratiquePercussion: hasPercussion,
    selectedOptions: Array.from(finalSelectedOptions),
    echelonne: isEchelonne,
    echeance: echeanceCount
  };
}

/**
 * Capitalise un prénom (gère les prénoms composés avec tiret ou espace).
 * Exemples : "jean-pierre" -> "Jean-Pierre", "jean pierre" -> "Jean-Pierre", "marie" -> "Marie".
 *
 * @param {string} str Prénom brut
 * @returns {string} Prénom capitalisé normalisé
 */
export function formatCapitalizedFirstName(str) {
  if (!str || typeof str !== 'string') return '';
  const parts = str.trim().split(/[\s-]+/).filter(Boolean);
  return parts.map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join('-');
}

/**
 * Passe un nom de famille entièrement en MAJUSCULES.
 * Exemples : "dupont" -> "DUPONT", "de la tour" -> "DE LA TOUR".
 *
 * @param {string} str Nom de famille brut
 * @returns {string} Nom en majuscules
 */
export function formatUppercaseLastName(str) {
  if (!str || typeof str !== 'string') return '';
  return str.trim().toUpperCase();
}

/**
 * Normalise un nom de payeur au format canonique : [Prénom Capitalisé] [NOM MAJUSCULE].
 * Exemples :
 * - "Jean-pierre DUPONT" -> "Jean-Pierre DUPONT"
 * - "Camille Martin" -> "Camille MARTIN"
 * - "Claire de la Tour" -> "Claire DE LA TOUR"
 *
 * @param {Object|string} input Objet { firstName, lastName, fullName } ou chaîne complète
 * @returns {string} Nom normalisé
 */
export function formatNormalizedPayerName(input) {
  if (!input) return 'Adhérent';

  let fName = '';
  let lName = '';

  if (typeof input === 'string') {
    const raw = input.trim();
    if (!raw) return 'Adhérent';
    const tokens = raw.split(/\s+/).filter(Boolean);
    if (tokens.length === 1) {
      return formatCapitalizedFirstName(tokens[0]);
    } else if (tokens.length === 2) {
      fName = tokens[0];
      lName = tokens[1];
    } else {
      // 3 mots ou plus (nom composé ou particule)
      const upperIdx = tokens.findIndex((t, idx) => idx > 0 && t === t.toUpperCase() && t.length > 1 && !/^[0-9]+$/.test(t));
      if (upperIdx > 0) {
        fName = tokens.slice(0, upperIdx).join(' ');
        lName = tokens.slice(upperIdx).join(' ');
      } else {
        fName = tokens[0];
        lName = tokens.slice(1).join(' ');
      }
    }
  } else if (typeof input === 'object') {
    fName = (input.firstName || input.prenom || '').trim();
    lName = (input.lastName || input.nom || '').trim();
    if (!fName && !lName && (input.fullName || input.displayName)) {
      return formatNormalizedPayerName(input.fullName || input.displayName);
    }
  }

  const cleanFirst = formatCapitalizedFirstName(fName);
  const cleanLast = formatUppercaseLastName(lName);

  if (cleanFirst && cleanLast) {
    return `${cleanFirst} ${cleanLast}`;
  }
  return cleanFirst || cleanLast || 'Adhérent';
}

/**
 * Génère le libellé synthétique standardisé pour une écriture HelloAsso.
 * Format attendu : Paiement HelloAsso - [Prénom Capitalisé] [NOM MAJUSCULE] ([Options])
 *
 * @param {string|Object} payerName Prénom et Nom du payeur ou adhérent
 * @param {Object} options Activités souscrites { adhesionBase, hasPercussion, hasDanse, options }
 * @returns {string} Libellé comptable synthétique
 */
export function formatHelloAssoSyntheticLabel(payerName, { adhesionBase = true, hasPercussion = false, hasDanse = false, options = [] } = {}) {
  const activities = [];
  if (adhesionBase) {
    activities.push('Adhésion');
  }
  if (hasPercussion) {
    activities.push('Percussions');
  }
  if (hasDanse) {
    activities.push('Danse');
  }
  if (activities.length === 0 && Array.isArray(options) && options.length > 0) {
    options.forEach(opt => {
      const oStr = String(opt).toLowerCase();
      if (oStr.includes('percu')) activities.push('Percussions');
      else if (oStr.includes('danse')) activities.push('Danse');
      else activities.push(opt);
    });
  }
  const actStr = activities.length > 0 ? Array.from(new Set(activities)).join(' + ') : 'Cotisation';
  const cleanName = formatNormalizedPayerName(payerName);
  return `Paiement HelloAsso - ${cleanName} (${actStr})`;
}

/**
 * Analyse si le paiement est un règlement échelonné (ex: prélèvement en 3 fois).
 *
 * @param {Object} data Données de la commande ou du paiement
 * @returns {Object} { isInstallment, isComplete, installmentNumber, installmentCount, status }
 */
export function detectInstallmentPayment(data = {}) {
  const payments = Array.isArray(data.payments) 
    ? data.payments 
    : (Array.isArray(data.order?.payments) ? data.order.payments : []);

  const rawText = JSON.stringify(data).toLowerCase();
  const has3xKeyword = rawText.includes('3 fois') || rawText.includes('3x') || rawText.includes('échelonné') || rawText.includes('echelonne') || rawText.includes('plusieurs fois');

  if (payments.length > 1 || has3xKeyword) {
    const totalPaymentsCount = payments.length > 1 ? payments.length : 3;
    const authorizedPayments = payments.filter(p => (p.state || '').toLowerCase() === 'authorized');
    const authorizedCount = authorizedPayments.length > 0 ? authorizedPayments.length : 1;

    const isComplete = authorizedCount >= totalPaymentsCount;
    return {
      isInstallment: true,
      isComplete,
      installmentNumber: authorizedCount,
      installmentCount: totalPaymentsCount,
      // Si au moins 1 échéance est validée mais pas toutes : statut 'en_cours' (et non 'impayé')
      status: isComplete ? 'a_jour' : 'en_cours',
      paymentStatus: isComplete ? 'paid' : 'en_cours'
    };
  }

  return {
    isInstallment: false,
    isComplete: true,
    installmentNumber: 1,
    installmentCount: 1,
    status: 'a_jour',
    paymentStatus: 'paid'
  };
}

/**
 * Extrait l'identifiant utilisateur (UID) depuis les customFields ou métadonnées du paiement.
 *
 * @param {Array} customFields Liste des champs personnalisés
 * @param {Object} metadata Métadonnées éventuelles
 * @param {Object} data Données brutes
 * @returns {string|null} Identifiant utilisateur si détecté
 */
export function findUserIdentifierFromCustomFields(customFields = [], metadata = {}, data = {}) {
  // 1. Recherche directe dans metadata
  if (metadata?.userId || metadata?.uid || metadata?.user_id) {
    return String(metadata.userId || metadata.uid || metadata.user_id).trim();
  }

  // 2. Recherche dans customFields à la racine
  const allFields = [
    ...(Array.isArray(customFields) ? customFields : []),
    ...(Array.isArray(data.customFields) ? data.customFields : []),
    ...(Array.isArray(data.order?.customFields) ? data.order.customFields : [])
  ];

  for (const field of allFields) {
    const name = String(field?.name || field?.label || '').toLowerCase();
    const val = String(field?.answer || field?.value || '').trim();

    if (
      name.includes('userid') ||
      name.includes('user_id') ||
      name.includes('identifiant') ||
      name.includes('uid') ||
      name.includes('id membre') ||
      name.includes('adh_id')
    ) {
      if (val && val.length > 5) {
        return val;
      }
    }
  }

  // 3. Recherche dans les items de commande
  const items = Array.isArray(data.items) ? data.items : [];
  for (const item of items) {
    if (Array.isArray(item.customFields)) {
      for (const field of item.customFields) {
        const name = String(field?.name || field?.label || '').toLowerCase();
        const val = String(field?.answer || field?.value || '').trim();
        if (
          name.includes('userid') ||
          name.includes('user_id') ||
          name.includes('identifiant') ||
          name.includes('uid')
        ) {
          if (val && val.length > 5) return val;
        }
      }
    }
  }

  return null;
}

/**
 * Réconcilie un paiement HelloAsso avec un membre de l'association.
 * Priorités :
 * 1. Identifiant utilisateur customField (UID)
 * 2. Adresse email du payeur
 * 3. Prénom et nom du payeur / participant (recherche tolérante)
 *
 * @param {Object} dbInstance Instance Firestore
 * @param {string} groupId Identifiant du groupe
 * @param {Object} criteria Critères de recherche { customUserId, payerEmail, payerFirstName, payerLastName, payerFullName }
 * @returns {Promise<Object|null>} { id, ...data } du membre trouvé ou null
 */
export async function matchMemberFromPayment(dbInstance, groupId, { customUserId, payerEmail, payerFirstName, payerLastName, payerFullName }) {
  if (!groupId) return null;

  const usersRef = collection(dbInstance, 'users');

  // Priorité 1 : Identifiant utilisateur customField
  if (customUserId) {
    try {
      const directDocRef = doc(dbInstance, 'users', customUserId);
      const directSnap = await getDoc(directDocRef);
      if (directSnap.exists()) {
        const data = directSnap.data();
        if (!data.groupId || data.groupId === groupId || data.groupId.toLowerCase() === groupId.toLowerCase()) {
          return { id: directSnap.id, ...data };
        }
      }
    } catch (err) {
      console.warn("matchMemberFromPayment - Erreur vérification directe customUserId :", err);
    }
  }

  // Priorité 2 : Adresse email (payer.email)
  if (payerEmail) {
    const cleanEmail = payerEmail.trim().toLowerCase();
    try {
      const q = query(
        usersRef,
        where('groupId', '==', groupId),
        where('email', '==', cleanEmail),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const docSnap = snap.docs[0];
        return { id: docSnap.id, ...docSnap.data() };
      }

      // Repli si le groupId est en minuscules
      if (groupId !== groupId.toLowerCase()) {
        const qLower = query(
          usersRef,
          where('groupId', '==', groupId.toLowerCase()),
          where('email', '==', cleanEmail),
          limit(1)
        );
        const snapLower = await getDocs(qLower);
        if (!snapLower.empty) {
          const docSnap = snapLower.docs[0];
          return { id: docSnap.id, ...docSnap.data() };
        }
      }
    } catch (err) {
      console.warn("matchMemberFromPayment - Erreur recherche par email :", err);
    }
  }

  // Priorité 3 : Rapprochement tolérant par Prénom et Nom avec garde anti-homonymes sur membres actifs
  const cleanFirstName = normalizeStr(payerFirstName || '');
  const cleanLastName = normalizeStr(payerLastName || '');
  let fullSearchName = normalizeStr(payerFullName || '');
  if (!fullSearchName && (cleanFirstName || cleanLastName)) {
    fullSearchName = `${cleanFirstName} ${cleanLastName}`.trim();
  }

  if (cleanFirstName || cleanLastName || fullSearchName) {
    try {
      const usersQuery = query(usersRef, where('groupId', '==', groupId));
      const allMembersSnap = await getDocs(usersQuery);

      const exactMatches = [];
      const partialMatches = [];

      for (const mDoc of allMembersSnap.docs) {
        const mData = mDoc.data();
        if (isMemberArchived(mData)) continue;

        const mPrenom = normalizeStr(mData.prenom || '');
        const mNom = normalizeStr(mData.nom || '');
        const mDisplay = normalizeStr(mData.displayName || `${mData.prenom || ''} ${mData.nom || ''}`);

        const isExactPair = Boolean(cleanFirstName && cleanLastName && mPrenom === cleanFirstName && mNom === cleanLastName);
        const isExactFull = Boolean(fullSearchName && (mDisplay === fullSearchName || `${mPrenom} ${mNom}`.trim() === fullSearchName));
        if (isExactPair || isExactFull) {
          exactMatches.push({ id: mDoc.id, ...mData });
          continue;
        }

        if (cleanLastName && mNom === cleanLastName && cleanFirstName && mPrenom) {
          if (mPrenom.includes(cleanFirstName) || cleanFirstName.includes(mPrenom)) {
            partialMatches.push({ id: mDoc.id, ...mData });
          }
        }
      }

      if (exactMatches.length === 1) return exactMatches[0];
      if (exactMatches.length > 1) return null;
      if (partialMatches.length === 1) return partialMatches[0];
      return null;
    } catch (nameErr) {
      console.warn("matchMemberFromPayment - Erreur recherche par nom/prénom :", nameErr);
    }
  }

  return null;
}

/**
 * Enregistre une écriture comptable dans la collection 'transactions' avec unicité stricte.
 * Règle d'or : Une commande HelloAsso = Une seule écriture comptable.
 * Verrouille l'ID du document Firestore : `helloasso_${orderId || paymentId}`
 * Utilise la catégorie 'Cotisations' pour l'activité et 'Dons' uniquement si don réel explicite.
 *
 * @param {Object} dbInstance Instance Firestore
 * @param {string} groupId Identifiant du groupe
 * @param {Object} txDetails Détails de la transaction { paymentId, orderId, amountEuros, paymentDate, payerName, formule, memberId, montantDons, hasPercussion, hasDanse, adhesionBase }
 * @returns {Promise<{ created: boolean, transactionId: string }>}
 */
export async function recordHelloAssoTransaction(dbInstance, groupId, txDetails) {
  const {
    paymentId,
    orderId,
    amountEuros,
    paymentDate = new Date(),
    payerName = 'Adhérent',
    formule: _formule = 'Cotisation',
    memberId = null,
    montantDons = 0,
    hasPercussion = false,
    hasDanse = false,
    adhesionBase = true
  } = txDetails;

  const rawKey = orderId || paymentId;
  if (!groupId || !rawKey || amountEuros <= 0) {
    return { created: false, transactionId: null };
  }

  // Clé déterministe canonique basée sur l'identifiant du paiement bancaire : ha_pay_${paymentId}
  const canonicalKey = String(rawKey).trim();
  const txDocId = `ha_pay_${canonicalKey}`;
  const txRef = collection(dbInstance, 'transactions');
  const docRef = doc(txRef, txDocId);

  // Ventilation stricte : la danse, les percussions et l'adhésion relèvent de 'Cotisations'
  // Ne classer en 'Dons' QUE les montants provenant d'articles portant explicitement la mention "don" ou "pourboire"
  const donAmount = typeof montantDons === 'number' && montantDons > 0 ? montantDons : 0;
  const cotisationAmount = Math.max(0, amountEuros - donAmount);

  const txDateObj = paymentDate instanceof Date 
    ? paymentDate 
    : (paymentDate?.toDate ? paymentDate.toDate() : new Date(paymentDate));
  const safeDate = isNaN(txDateObj.getTime()) ? new Date() : txDateObj;

  // Libellé synthétique normalisé : Paiement HelloAsso - [Prénom Capitalisé] [NOM MAJUSCULE] ([Options])
  const syntheticLabel = formatHelloAssoSyntheticLabel(payerName, { adhesionBase, hasPercussion, hasDanse });
  const normalizedPayer = formatNormalizedPayerName(payerName);

  if (cotisationAmount > 0) {
    const payload = {
      groupId,
      date: Timestamp.fromDate(safeDate),
      type: 'recette',
      categorie: 'Cotisations',
      montant: cotisationAmount,
      libelle: syntheticLabel,
      justificatif: 'HelloAsso',
      justificatifNom: `HelloAsso #${canonicalKey}`,
      refExterne: canonicalKey,
      helloAssoOrderId: String(orderId || canonicalKey).trim(),
      helloAssoPaymentId: String(paymentId || canonicalKey).trim(),
      userId: memberId || null,
      source: 'helloasso',
      updatedAt: serverTimestamp()
    };
    await setDoc(docRef, payload, { merge: true });
  }

  // Écriture séparée sous la catégorie 'Dons' uniquement si un don explicite réel a été versé
  if (donAmount > 0) {
    const donDocId = `ha_pay_${canonicalKey}_don`;
    const donDocRef = doc(txRef, donDocId);
    const donPayload = {
      groupId,
      date: Timestamp.fromDate(safeDate),
      type: 'recette',
      categorie: 'Dons',
      montant: donAmount,
      libelle: `Paiement HelloAsso - Don - ${normalizedPayer}`,
      justificatif: 'HelloAsso',
      justificatifNom: `HelloAsso #${canonicalKey} (Don)`,
      refExterne: `${canonicalKey}_don`,
      helloAssoOrderId: String(orderId || canonicalKey).trim(),
      helloAssoPaymentId: String(paymentId || canonicalKey).trim(),
      userId: memberId || null,
      source: 'helloasso',
      updatedAt: serverTimestamp()
    };
    await setDoc(donDocRef, donPayload, { merge: true });
  }

  return { created: true, transactionId: txDocId };
}

/**
 * Traite et synchronise un paiement HelloAsso complet dans Firestore.
 * Met à jour le profil adhérent en préservant les saisies manuelles antérieures du trésorier,
 * et enregistre l'écriture comptable sans doublon.
 *
 * @param {Object} dbInstance Instance Firestore
 * @param {string} groupId Identifiant du groupe
 * @param {Object} payload Données brutes de la notification ou de l'appel HelloAsso
 * @returns {Promise<Object>} Résultat de la réconciliation et de la synchronisation
 */
export async function processHelloAssoPayment(dbInstance, groupId, payload) {
  if (!groupId || !payload) {
    return { success: false, reason: "Paramètres manquants." };
  }

  const data = payload.data || payload;
  const payer = data.payer || (data.order && data.order.payer) || {};
  const payerEmail = (payer.email || '').trim().toLowerCase();
  const payerFirstName = payer.firstName || '';
  const payerLastName = payer.lastName || '';
  const payerFullName = `${payerFirstName} ${payerLastName}`.trim() || payerEmail || 'Adhérent';

  // Montant en euros exact (distinction explicite amountEur vs centimes HelloAsso v5)
  const rawCents = data.amount !== undefined ? data.amount : data.order?.amount;
  const amountEuros = resolveHelloAssoAmountEuros({
    amountCents: rawCents,
    amountEur: data.amountEuros
  });

  const paymentId = String(data.id || data.order?.id || payload.id || `ha_${Date.now()}`);
  const paymentDate = data.date || data.order?.date || new Date().toISOString();

  // 1. Récupération des options configurées dans l'association pour le mapping dynamique
  let configuredOptions = [];
  try {
    const assocSnap = await getDoc(doc(dbInstance, 'associations', groupId));
    if (assocSnap.exists()) {
      configuredOptions = assocSnap.data()?.optionsCotisation || [];
    }
  } catch (err) {
    console.warn("processHelloAssoPayment - Impossible de lire optionsCotisation :", err);
  }

  // 2. Analyse chirurgicale et isolée des options et formules de la commande
  const orderItems = Array.isArray(data.items) 
    ? data.items 
    : (Array.isArray(data.order?.items) 
        ? data.order.items 
        : (Array.isArray(data.payments) && Array.isArray(data.payments[0]?.items) 
            ? data.payments[0].items 
            : []));
  const optionsAnalysis = detectHelloAssoOptions(orderItems, data, configuredOptions);
  const installmentAnalysis = detectInstallmentPayment(data);

  // 3. Recherche du customField utilisateur
  const customUserId = findUserIdentifierFromCustomFields(data.customFields, data.metadata, data);

  // 4. Réconciliation du membre (par UID, Email ou Prénom / Nom)
  const matchedMember = await matchMemberFromPayment(dbInstance, groupId, {
    customUserId,
    payerEmail,
    payerFirstName,
    payerLastName,
    payerFullName
  });

  const nowIso = new Date().toISOString();
  let updatedMember = false;

  if (matchedMember) {
    const userRef = doc(dbInstance, 'users', matchedMember.id);

    // Protection contre l'écrasement des saisies manuelles du trésorier
    const isManualOverride = Boolean(
      matchedMember.saisieManuelle === true ||
      matchedMember.cotisationManuelle === true ||
      (matchedMember.cotisation?.modeReglement && matchedMember.cotisation.modeReglement !== 'helloasso') ||
      (matchedMember.modeReglement && matchedMember.modeReglement !== 'helloasso' && matchedMember.paymentStatus === 'paid')
    );

    const isFullyPaid = installmentAnalysis.isComplete;
    const isInstallmentActive = (installmentAnalysis.isInstallment || optionsAnalysis.echelonne) && !installmentAnalysis.isComplete;

    const cotisationStatut = isInstallmentActive ? 'en_cours' : 'a_jour';
    const paymentStatusField = isInstallmentActive ? 'en_cours' : 'paid';

    // Réinitialisation stricte du tableau des options de la commande sans empilage d'anciennes valeurs
    const cleanOptions = Array.from(new Set(optionsAnalysis.selectedOptions || []));

    if (!isManualOverride) {
      const updatePayload = {
        adhesionBase: true,
        selectedOptions: cleanOptions,
        cotisationAjour: isFullyPaid || !isInstallmentActive,
        paymentStatus: paymentStatusField,
        modePaiement: 'helloasso',
        modeReglement: 'helloasso',
        derniereCotisationMontant: amountEuros,
        echelonne: optionsAnalysis.echelonne || installmentAnalysis.isInstallment,
        echeance: optionsAnalysis.echeance || installmentAnalysis.installmentCount || 1,
        cotisation: {
          aJour: isFullyPaid || !isInstallmentActive,
          statut: cotisationStatut,
          formule: optionsAnalysis.formulePrincipale,
          montantTotal: amountEuros,
          modeReglement: 'helloasso',
          derniereSynchro: nowIso,
          options: cleanOptions,
          echelonne: optionsAnalysis.echelonne || installmentAnalysis.isInstallment,
          echeance: optionsAnalysis.echeance || installmentAnalysis.installmentCount || 1
        },
        helloAssoLastPayment: {
          paymentId,
          orderId: paymentId,
          amount: amountEuros,
          date: paymentDate,
          formule: optionsAnalysis.formulePrincipale,
          isInstallment: installmentAnalysis.isInstallment || optionsAnalysis.echelonne,
          installmentNumber: installmentAnalysis.installmentNumber,
          updatedAt: serverTimestamp()
        },
        pratiqueDanse: Boolean(optionsAnalysis.pratiqueDanse),
        pratiquePercussion: resolveHelloAssoPratiquePercussion(matchedMember, optionsAnalysis)
      };

      await updateDoc(userRef, updatePayload);
      updatedMember = true;
    } else {
      // Conservation du statut manuel du trésorier tout en enregistrant les métadonnées de paiement HelloAsso épurées
      const existingCotisation = matchedMember.cotisation || {};

      const overridePayload = {
        adhesionBase: true,
        selectedOptions: cleanOptions,
        derniereCotisationMontant: amountEuros,
        helloAssoLastPayment: {
          paymentId,
          orderId: paymentId,
          amount: amountEuros,
          date: paymentDate,
          formule: optionsAnalysis.formulePrincipale,
          isInstallment: installmentAnalysis.isInstallment || optionsAnalysis.echelonne,
          installmentNumber: installmentAnalysis.installmentNumber,
          updatedAt: serverTimestamp()
        },
        cotisation: {
          ...existingCotisation,
          options: cleanOptions,
          derniereSynchro: nowIso
        },
        pratiqueDanse: Boolean(optionsAnalysis.pratiqueDanse),
        pratiquePercussion: resolveHelloAssoPratiquePercussion(matchedMember, optionsAnalysis)
      };
      await updateDoc(userRef, overridePayload);
      updatedMember = true;
    }
  }

  // 5. Écriture comptable dans la collection 'transactions' (Une seule transaction unitaire par commande)
  let txResult = { created: false, transactionId: null };
  if (amountEuros > 0) {
    const rawOrderId = (data.order && data.order.id) || (data.eventType === 'Order' ? data.id : null) || data.orderId || null;
    txResult = await recordHelloAssoTransaction(dbInstance, groupId, {
      paymentId,
      orderId: rawOrderId || paymentId,
      amountEuros,
      paymentDate,
      payerName: matchedMember ? `${matchedMember.prenom || ''} ${matchedMember.nom || ''}`.trim() : payerFullName,
      formule: optionsAnalysis.formulePrincipale,
      memberId: matchedMember?.id || null,
      montantDons: optionsAnalysis.montantDons || 0,
      hasPercussion: optionsAnalysis.pratiquePercussion,
      hasDanse: optionsAnalysis.pratiqueDanse,
      adhesionBase: optionsAnalysis.adhesionBase
    });
  }

  return {
    success: true,
    matched: !!matchedMember,
    memberId: matchedMember?.id || null,
    memberName: matchedMember ? `${matchedMember.prenom || ''} ${matchedMember.nom || ''}`.trim() : null,
    updatedMember,
    formule: optionsAnalysis.formulePrincipale,
    isInstallment: installmentAnalysis.isInstallment || optionsAnalysis.echelonne,
    status: installmentAnalysis.status,
    transactionCreated: txResult.created,
    transactionId: txResult.transactionId
  };
}

/**
 * Fonction de resynchronisation manuelle appelée depuis l'interface Trésorier (Bouton « SYNCHRONISER HELLOASSO »).
 * Balaye les logs HelloAsso, les paiements en attente (pending_payments) et réaligne les profils
 * exclusivement d'après les formules/options configurées dans l'association et les métadonnées de paiement.
 *
 * @param {string} groupId Identifiant du groupe/association
 * @returns {Promise<{ success: boolean, syncedMembersCount: number, syncedTxCount: number, details: Array }>}
 */
export async function syncHelloAssoPayments(groupId) {
  if (!groupId) {
    return { success: false, syncedMembersCount: 0, syncedTxCount: 0, error: "GroupId manquant." };
  }

  let syncedMembersCount = 0;
  let syncedTxCount = 0;
  const results = [];

  try {
    // 1. Lire les logs de notification HelloAsso récents de l'association
    const logsRef = collection(db, 'associations', groupId, 'helloasso_logs');
    const logsQuery = query(logsRef, limit(100));
    const logsSnap = await getDocs(logsQuery);

    const logItems = [];
    logsSnap.forEach((docSnap) => {
      logItems.push({ id: docSnap.id, ...docSnap.data() });
    });

    for (const log of logItems) {
      try {
        const payloadData = log.rawPayload ? JSON.parse(log.rawPayload) : log;
        const res = await processHelloAssoPayment(db, groupId, payloadData);
        if (res.success) {
          if (res.updatedMember) syncedMembersCount++;
          if (res.transactionCreated) syncedTxCount++;
          results.push(res);
        }
      } catch (logErr) {
        console.warn("syncHelloAssoPayments - Erreur traitement log :", logErr);
      }
    }

    // 2. Traiter également les éventuels paiements en attente dans pending_payments
    try {
      const pendingRef = collection(db, 'pending_payments');
      const pendingQuery = query(pendingRef, where('groupId', '==', groupId), limit(50));
      const pendingSnap = await getDocs(pendingQuery);

      for (const pDoc of pendingSnap.docs) {
        const pData = pDoc.data();
        if (pData.reconciled) continue;

        const res = await processHelloAssoPayment(db, groupId, { data: pData });
        if (res.success && res.matched) {
          syncedMembersCount++;
          if (res.transactionCreated) syncedTxCount++;
          await updateDoc(pDoc.ref, { reconciled: true, reconciledUserId: res.memberId });
        }
      }
    } catch (pendingErr) {
      console.warn("syncHelloAssoPayments - Avertissement pending_payments :", pendingErr);
    }

    // 3. Réalignement générique des profils HelloAsso selon les options configurées dans l'association
    try {
      const nowIso = new Date().toISOString();
      const assocSnap = await getDoc(doc(db, 'associations', groupId));
      const assocData = assocSnap.exists() ? (assocSnap.data() || {}) : {};
      const baseAdhesion = resolveBaseAdhesionAmount(
        assocData.montantAdhesion !== undefined ? assocData.montantAdhesion : assocData.montantCotisation
      );
      const configuredOptions = Array.isArray(assocData.optionsCotisation) ? assocData.optionsCotisation : [];

      const usersRef = collection(db, 'users');
      const usersQuery = query(usersRef, where('groupId', '==', groupId));
      const usersSnap = await getDocs(usersQuery);

      for (const uDoc of usersSnap.docs) {
        const uData = uDoc.data();
        if (isMemberArchived(uData)) continue;

        const hasHelloAssoTrace = Boolean(
          uData.modePaiement === 'helloasso' ||
          uData.modeReglement === 'helloasso' ||
          uData.cotisation?.modeReglement === 'helloasso' ||
          uData.helloAssoLastPayment
        );
        if (!hasHelloAssoTrace) continue;

        const rawFormule = normalizeStr(
          uData.helloAssoLastPayment?.formule ||
          uData.cotisation?.formule ||
          uData.formule ||
          ''
        );
        const currentOptions = Array.isArray(uData.selectedOptions) ? uData.selectedOptions : [];
        const rawOptionKeys = [...currentOptions];

        // Correspondance dynamique avec les options configurées de l'association uniquement
        configuredOptions.forEach((opt) => {
          const optNom = normalizeStr(opt?.nom || opt?.label || '');
          const optId = opt?.id || opt?.nom;
          if (optId && optNom && rawFormule.includes(optNom)) {
            rawOptionKeys.push(optId);
          }
        });

        const resolvedOptions = deduplicateMemberOptions(rawOptionKeys, configuredOptions);
        const newOptionsArray = resolvedOptions.map((o) => o.id);

        const is3x = Boolean(
          rawFormule.includes('3x') ||
          rawFormule.includes('3 fois') ||
          uData.helloAssoLastPayment?.isInstallment === true ||
          uData.cotisation?.echelonne === true ||
          uData.echelonne === true
        );

        const configuredTotalDue = computeMemberDueEuros({
          hasBaseAdhesion: uData.adhesionBase !== false,
          baseAdhesionAmount: baseAdhesion,
          activeOptions: resolvedOptions
        });
        const paidAmount = Number(uData.helloAssoLastPayment?.amount) || Number(uData.derniereCotisationMontant) || configuredTotalDue;

        const updates = {
          adhesionBase: uData.adhesionBase !== false,
          modePaiement: 'helloasso',
          modeReglement: 'helloasso',
          paymentStatus: is3x ? 'en_cours' : 'paid',
          cotisationAjour: true,
          selectedOptions: newOptionsArray,
          echelonne: is3x,
          echeance: is3x ? 3 : 1,
          derniereCotisationMontant: paidAmount,
          cotisation: {
            ...(uData.cotisation || {}),
            options: newOptionsArray,
            aJour: true,
            statut: is3x ? 'en_cours' : 'a_jour',
            montantTotal: paidAmount,
            modeReglement: 'helloasso',
            echelonne: is3x,
            echeance: is3x ? 3 : 1,
            derniereSynchro: nowIso
          }
        };

        await updateDoc(uDoc.ref, updates);
        syncedMembersCount++;
      }
    } catch (usersErr) {
      console.warn("syncHelloAssoPayments - Erreur rétro-synchronisation profils membres :", usersErr);
    }

    return {
      success: true,
      syncedMembersCount,
      syncedTxCount,
      results
    };
  } catch (err) {
    console.error("syncHelloAssoPayments - Erreur générale de synchronisation :", err);
    return {
      success: false,
      syncedMembersCount,
      syncedTxCount,
      error: err.message || err
    };
  }
}

/**
 * Assainit et purge l'intégralité des écritures HelloAsso corrompues ou dupliquées
 * de l'association ciblée, puis reconstruit proprement une écriture unitaire par paiement réel.
 *
 * @param {Object} dbInstance Instance Firestore
 * @param {string} groupId Identifiant du groupe / association
 * @returns {Promise<{ success: boolean, deletedCount: number, rebuiltCount: number, details: Array }>}
 */
export async function purgeAndRebuildHelloAssoTransactions(dbInstance, groupId) {
  const cleanGroupId = String(groupId || '').trim();
  if (!dbInstance || !cleanGroupId) {
    return { success: false, deletedCount: 0, rebuiltCount: 0, error: "Instance Firestore ou groupId manquant." };
  }

  const txRef = collection(dbInstance, 'transactions');

  // 1. PURGE ISOLÉE MULTI-TENANT : Requête strictement filtrée par groupId
  const txSnap = await getDocs(query(txRef, where('groupId', '==', cleanGroupId)));

  const txToDelete = [];
  const targetGroupId = cleanGroupId.toLowerCase();

  txSnap.forEach((docSnap) => {
    const data = docSnap.data() || {};
    const docGroupId = (data.groupId || '').toLowerCase().trim();

    // Vérifier si la transaction appartient au groupe ciblé (ou transaction sans groupId explicite)
    if (targetGroupId && docGroupId && docGroupId !== targetGroupId) {
      return;
    }

    const libelle = (typeof data.libelle === 'string' ? data.libelle.trim() : '');
    const source = (typeof data.source === 'string' ? data.source.trim().toLowerCase() : '');
    const type = (typeof data.type === 'string' ? data.type.trim().toLowerCase() : '');
    const docId = docSnap.id;

    // RÈGLE 1 : PRÉSERVER ABSOLUMENT toutes les dépenses et écritures manuelles du groupe
    // (frais bancaires, achats matériel, salaires Guso, remboursements de frais membres, etc.)
    const isManualOrExpense = source === 'manuel' || type === 'depense';
    const isExplicitHelloAsso = source === 'helloasso' || /^paiement\s+helloasso/i.test(libelle);

    if (isManualOrExpense && !isExplicitHelloAsso) {
      return; // STRICTEMENT PRÉSERVÉ
    }

    // RÈGLE 2 : SUPPRIMER DÉFINITIVEMENT tous les documents dont le libelle commence par "Paiement HelloAsso"
    // ou dont le champ source === 'helloasso' (ou 'HelloAsso'), ou id commençant par helloasso_ / ha_pay_ / ha_
    const isHelloAssoTx =
      /^paiement\s+helloasso/i.test(libelle) ||
      source === 'helloasso' ||
      docId.startsWith('helloasso_') ||
      docId.startsWith('ha_pay_') ||
      docId.startsWith('ha_') ||
      Boolean(data.helloAssoOrderId) ||
      Boolean(data.helloAssoPaymentId) ||
      (typeof data.justificatif === 'string' && data.justificatif.toLowerCase().includes('helloasso'));

    if (isHelloAssoTx) {
      txToDelete.push(docId);
    }
  });

  // Suppression immédiate et chirurgicale
  let deletedCount = 0;
  for (const txId of txToDelete) {
    try {
      await deleteDoc(doc(txRef, txId));
      deletedCount++;
    } catch (delErr) {
      console.warn("purgeAndRebuildHelloAssoTransactions - Erreur suppression écriture :", txId, delErr);
    }
  }

  // 2. RÉ-IMPORTATION DÉTERMINISTE (IDEMPOTENCE ABSOLUE)
  // Règle d'or : Utiliser l'identifiant du paiement HelloAsso comme ID : ha_pay_${payment.id}
  // Ne JAMAIS faire de .add() !
  // Gestion 3x : N'importer que les paiements bancaires réellement encaissés (Authorized / Processed).
  // Ne pas créer de ligne pour la commande globale si les mensualités sont importées séparément.
  const legitimatePayments = new Map();

  // A. Collecte depuis helloasso_logs
  try {
    const logsRef = collection(dbInstance, 'associations', groupId, 'helloasso_logs');
    const logsSnap = await getDocs(logsRef);
    logsSnap.forEach((docSnap) => {
      const log = docSnap.data();
      const payload = log.rawPayload ? (typeof log.rawPayload === 'string' ? JSON.parse(log.rawPayload) : log.rawPayload) : log;
      const data = payload.data || payload;
      const orderId = (data.order && data.order.id) || (data.eventType === 'Order' ? data.id : null) || data.orderId || log.helloAssoOrderId;
      const items = Array.isArray(data.items) ? data.items : (Array.isArray(data.order?.items) ? data.order.items : (Array.isArray(log.items) ? log.items : []));
      const optionsAnalysis = detectHelloAssoOptions(items, data);

      const childPayments = (Array.isArray(data.payments) && data.payments.length > 0) ? data.payments : null;

      if (childPayments) {
        // Règlements en plusieurs fois (3x) ou paiements échelonnés
        for (const p of childPayments) {
          const pState = (p.state || '').toLowerCase();
          if (pState && pState !== 'authorized' && pState !== 'processed') {
            continue; // N'importer que les paiements réellement encaissés
          }

          const pId = String(p.id).trim();
          if (!pId) continue;

          const pPayer = p.payer || data.payer || data.order?.payer || {};
          const pPayerName = formatNormalizedPayerName({
            firstName: pPayer.firstName || log.payerFirstName,
            lastName: pPayer.lastName || log.payerLastName,
            fullName: `${pPayer.firstName || ''} ${pPayer.lastName || ''}`.trim() || log.payerName
          });

          const pAmountEuros = centsToEuros(p.amount);
          if (pAmountEuros <= 0) continue;

          const pDate = p.date || data.date || data.order?.date || log.paymentDate || new Date().toISOString();
          const pTxDocId = `ha_pay_${pId}`;

          legitimatePayments.set(pTxDocId, {
            paymentId: pId,
            orderId: orderId ? String(orderId) : null,
            amountEuros: pAmountEuros,
            payerName: pPayerName,
            paymentDate: pDate,
            hasDanse: optionsAnalysis.pratiqueDanse,
            hasPercussion: optionsAnalysis.pratiquePercussion,
            adhesionBase: optionsAnalysis.adhesionBase,
            montantDons: 0,
            formule: optionsAnalysis.formulePrincipale
          });
        }
        // Règle absolue : On n'importe PAS la commande globale Order quand les sous-paiements existent !
      } else {
        // Paiement unique
        const pId = String((data.payment && data.payment.id) || (data.eventType === 'Payment' ? data.id : null) || data.id || orderId || docSnap.id).trim();
        if (!pId) return;

        const pState = (data.state || '').toLowerCase();
        if (pState && pState !== 'authorized' && pState !== 'processed') {
          return;
        }

        const pPayer = data.payer || (data.order && data.order.payer) || {};
        const pPayerName = formatNormalizedPayerName({
          firstName: pPayer.firstName || log.payerFirstName,
          lastName: pPayer.lastName || log.payerLastName,
          fullName: `${pPayer.firstName || ''} ${pPayer.lastName || ''}`.trim() || log.payerName
        });

        const rawCents = data.amount !== undefined ? data.amount : data.order?.amount;
        const amountEuros = resolveHelloAssoAmountEuros({
          amountCents: rawCents,
          amountEur: rawCents === undefined ? log.amountEuros : undefined
        });
        if (amountEuros <= 0) return;

        const pDate = data.date || data.order?.date || log.paymentDate || new Date().toISOString();
        const pTxDocId = `ha_pay_${pId}`;

        if (!legitimatePayments.has(pTxDocId) || legitimatePayments.get(pTxDocId).amountEuros < amountEuros) {
          legitimatePayments.set(pTxDocId, {
            paymentId: pId,
            orderId: orderId ? String(orderId) : null,
            amountEuros,
            payerName: pPayerName,
            paymentDate: pDate,
            hasDanse: optionsAnalysis.pratiqueDanse,
            hasPercussion: optionsAnalysis.pratiquePercussion,
            adhesionBase: optionsAnalysis.adhesionBase,
            montantDons: optionsAnalysis.montantDons || 0,
            formule: optionsAnalysis.formulePrincipale
          });
        }
      }
    });
  } catch (logsErr) {
    console.warn("purgeAndRebuildHelloAssoTransactions - Avertissement lecture logs :", logsErr);
  }

  // B. Collecte et réconciliation générique avec les adhérents HelloAsso de l'association
  try {
    const assocSnap = await getDoc(doc(dbInstance, 'associations', cleanGroupId));
    const assocData = assocSnap.exists() ? (assocSnap.data() || {}) : {};
    const baseAdhesion = resolveBaseAdhesionAmount(
      assocData.montantAdhesion !== undefined ? assocData.montantAdhesion : assocData.montantCotisation
    );
    const configuredOptions = Array.isArray(assocData.optionsCotisation) ? assocData.optionsCotisation : [];

    const usersRef = collection(dbInstance, 'users');
    const usersSnap = await getDocs(query(usersRef, where('groupId', '==', cleanGroupId)));

    for (const uDoc of usersSnap.docs) {
      const uData = uDoc.data();
      if (isMemberArchived(uData)) continue;

      const hasHA = Boolean(
        uData.modePaiement === 'helloasso' ||
        uData.modeReglement === 'helloasso' ||
        uData.cotisation?.modeReglement === 'helloasso' ||
        uData.helloAssoLastPayment
      );
      if (!hasHA) continue;

      const memberPaymentId = uData.helloAssoLastPayment?.paymentId || uData.helloAssoLastPayment?.orderId || `member_${uDoc.id}`;
      const txDocKey = `ha_pay_${memberPaymentId}`;
      if (legitimatePayments.has(txDocKey)) continue;

      const txDate = uData.helloAssoLastPayment?.date || uData.cotisation?.derniereSynchro || new Date().toISOString();
      const memberNormalizedName = formatNormalizedPayerName({
        firstName: uData.prenom,
        lastName: uData.nom,
        fullName: uData.displayName
      });

      const resolvedOptions = deduplicateMemberOptions(uData.selectedOptions || uData.cotisation?.options || [], configuredOptions);
      const fallbackAmount = computeMemberDueEuros({
        hasBaseAdhesion: uData.adhesionBase !== false,
        baseAdhesionAmount: baseAdhesion,
        activeOptions: resolvedOptions
      });
      const amt = Number(uData.helloAssoLastPayment?.amount) || Number(uData.derniereCotisationMontant) || Number(uData.cotisation?.montantTotal) || fallbackAmount;
      if (amt <= 0) continue;

      legitimatePayments.set(txDocKey, {
        paymentId: memberPaymentId,
        orderId: uData.helloAssoLastPayment?.orderId || memberPaymentId,
        payerName: memberNormalizedName,
        memberId: uDoc.id,
        amountEuros: amt,
        paymentDate: txDate,
        hasDanse: Boolean(uData.pratiqueDanse),
        hasPercussion: Boolean(uData.pratiquePercussion),
        adhesionBase: uData.adhesionBase !== false,
        montantDons: Number(uData.cotisation?.donMontant) || 0,
        formule: uData.helloAssoLastPayment?.formule || uData.cotisation?.formule || 'Adhésion'
      });
    }
  } catch (usersErr) {
    console.warn("purgeAndRebuildHelloAssoTransactions - Avertissement lecture users :", usersErr);
  }

  // 3. ENREGISTREMENT DÉTERMINISTE DANS FIRESTORE
  // Chaque écriture est injectée avec son identifiant déterministe ha_pay_${paymentId} (aucun .add())
  let rebuiltCount = 0;
  const rebuiltDetails = [];

  for (const [_docKey, paymentData] of legitimatePayments.entries()) {
    const res = await recordHelloAssoTransaction(dbInstance, groupId, {
      paymentId: paymentData.paymentId,
      orderId: paymentData.orderId,
      amountEuros: paymentData.amountEuros,
      paymentDate: paymentData.paymentDate,
      payerName: paymentData.payerName,
      memberId: paymentData.memberId || null,
      montantDons: paymentData.montantDons || 0,
      hasPercussion: paymentData.hasPercussion,
      hasDanse: paymentData.hasDanse,
      adhesionBase: paymentData.adhesionBase
    });

    if (res.created) {
      rebuiltCount++;
      rebuiltDetails.push({
        paymentId: paymentData.paymentId,
        payerName: paymentData.payerName,
        amount: paymentData.amountEuros,
        transactionId: res.transactionId
      });
    }
  }

  return {
    success: true,
    deletedCount,
    rebuiltCount,
    details: rebuiltDetails
  };
}

