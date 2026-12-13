/**
 * Rapprochement nominal HelloAsso côté serveur (Priorité 3) avec protection contre les homonymes
 * et exclusion stricte des adhérents archivés ou suspendus.
 */

/**
 * Normalise une chaîne (minuscules, sans accents, trimée) pour comparaisons tolérantes.
 *
 * @param {string} str Chaîne brute
 * @returns {string} Chaîne normalisée
 */
function normalizeComparableText(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Détermine si un compte membre est archivé ou inactif (côté serveur).
 *
 * @param {Object} userData Données du document /users/{uid}
 * @returns {boolean} true si archivé ou inactif
 */
function isMemberArchivedServer(userData) {
  if (!userData) return false;
  return Boolean(
    userData.isArchived === true ||
    userData.archived === true ||
    userData.statut === 'archive' ||
    userData.status === 'archived' ||
    userData.statutActuel === 'archived' ||
    userData.statut === 'suspendu' ||
    userData.statutActuel === 'inactive' ||
    userData.status === 'inactive'
  );
}

/**
 * Rapprochement par nom/prénom (Priorité 3) protégé contre les homonymes et membres archivés.
 * Si strictement plus d'un membre actif correspond dans le même groupId, renvoie `ambiguous: true`
 * afin de placer le paiement en rapprochement manuel (`pending_payments`) sans créditer au hasard.
 *
 * @param {Array<Object>} userDocs Liste de snapshots Firestore de l'association
 * @param {Object} payer Identité du payeur
 * @returns {{ matchedDoc: Object|null, ambiguous: boolean, homonymsCount: number }} Résultat du matching
 */
function matchActiveMemberByNameWithoutAmbiguity(userDocs, { payerFirstName = '', payerLastName = '' }) {
  const cleanFirst = normalizeComparableText(payerFirstName);
  const cleanLast = normalizeComparableText(payerLastName);
  const cleanFull = `${cleanFirst} ${cleanLast}`.trim();
  if (!cleanFull) {
    return { matchedDoc: null, ambiguous: false, homonymsCount: 0 };
  }

  const exactMatches = [];
  const partialMatches = [];

  for (const uDoc of userDocs || []) {
    const uData = typeof uDoc.data === 'function' ? uDoc.data() : uDoc;
    if (isMemberArchivedServer(uData)) continue;

    const uFirst = normalizeComparableText(uData.prenom);
    const uLast = normalizeComparableText(uData.nom);
    const uFull = normalizeComparableText(uData.displayName || `${uData.prenom || ''} ${uData.nom || ''}`);

    const isExactPair = Boolean(cleanFirst && cleanLast && uFirst === cleanFirst && uLast === cleanLast);
    const isExactFull = Boolean(cleanFull && (uFull === cleanFull || `${uFirst} ${uLast}`.trim() === cleanFull));
    if (isExactPair || isExactFull) {
      exactMatches.push(uDoc);
      continue;
    }

    const isPartialFirst = Boolean(
      cleanLast && uLast === cleanLast && cleanFirst && uFirst &&
      (uFirst.includes(cleanFirst) || cleanFirst.includes(uFirst))
    );
    if (isPartialFirst) {
      partialMatches.push(uDoc);
    }
  }

  if (exactMatches.length === 1) {
    return { matchedDoc: exactMatches[0], ambiguous: false, homonymsCount: 1 };
  }
  if (exactMatches.length > 1) {
    return { matchedDoc: null, ambiguous: true, homonymsCount: exactMatches.length };
  }
  if (partialMatches.length === 1) {
    return { matchedDoc: partialMatches[0], ambiguous: false, homonymsCount: 1 };
  }
  if (partialMatches.length > 1) {
    return { matchedDoc: null, ambiguous: true, homonymsCount: partialMatches.length };
  }
  return { matchedDoc: null, ambiguous: false, homonymsCount: 0 };
}

module.exports = {
  normalizeComparableText,
  isMemberArchivedServer,
  matchActiveMemberByNameWithoutAmbiguity
};
