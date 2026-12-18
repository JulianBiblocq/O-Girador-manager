/**
 * Module de sécurité, conversion monétaire exacte et scoping multi-tenant pending_payments HelloAsso.
 * Utilisé côté serveur dans les Cloud Functions Firebase (Admin v14 modulaire).
 */

const crypto = require('crypto');
const {
  normalizeComparableText,
  isMemberArchivedServer,
  matchActiveMemberByNameWithoutAmbiguity
} = require('./helloAssoReconciliationHelper');

/**
 * Normalise un identifiant d'association (groupId) pour le scoping multi-tenant.
 *
 * @param {string} groupId Identifiant brut de l'association
 * @returns {string} Identifiant canonique en minuscules
 */
function normalizeTenantId(groupId) {
  return String(groupId || '').trim().toLowerCase();
}

/**
 * Convertit un montant brut HelloAsso v5 (toujours exprimé en centimes entiers) en euros exacts.
 * Aucune heuristique hasardeuse (> 1000) : 1000 centimes = 10.00 €, 500 centimes = 5.00 €.
 *
 * @param {number|Object|null|undefined} rawCents Montant en centimes ou objet { total, amount }
 * @returns {number} Montant exact en euros arrondi au centime
 */
function centsToEuros(rawCents) {
  let numericCents = 0;
  if (typeof rawCents === 'number') {
    numericCents = rawCents;
  } else if (rawCents && typeof rawCents === 'object') {
    const candidate = rawCents.total !== undefined ? rawCents.total : rawCents.amount;
    numericCents = Number(candidate);
  } else if (typeof rawCents === 'string' && rawCents.trim() !== '') {
    numericCents = Number(rawCents);
  }

  if (!Number.isFinite(numericCents) || numericCents <= 0) {
    return 0;
  }
  return Math.round(numericCents) / 100;
}

/**
 * Résout un montant en euros en distinguant explicitement centimes HelloAsso vs euros déjà convertis.
 *
 * @param {Object} params Paramètres typés
 * @returns {number} Montant exact en euros
 */
function resolveHelloAssoAmountEuros({ amountCents, amountEur } = {}) {
  if (amountEur !== undefined && amountEur !== null && Number.isFinite(Number(amountEur))) {
    const parsedEur = Number(amountEur);
    return parsedEur > 0 ? Math.round(parsedEur * 100) / 100 : 0;
  }
  return centsToEuros(amountCents);
}

/**
 * Compare deux secrets textuels en temps constant pour prévenir les attaques temporelles.
 *
 * @param {string} expected Valeur attendue
 * @param {string} received Valeur reçue
 * @returns {boolean} true si strictement identiques
 */
function safeEqualString(expected, received) {
  if (typeof expected !== 'string' || typeof received !== 'string') return false;
  const bufA = Buffer.from(expected, 'utf8');
  const bufB = Buffer.from(received, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Vérifie la signature cryptographique du webhook HelloAsso pour une association donnée.
 * - Erreur technique de lecture Firestore => rejet HTTP 500 (jamais de poursuite silencieuse).
 * - Clé configurée mais en-tête absent => rejet HTTP 401.
 * - Signature invalide (directe et HMAC-SHA256) => rejet HTTP 403.
 *
 * @param {Object} params Dépendances et requête entrante
 * @returns {Promise<{ ok: boolean, status?: number, error?: string }>} Résultat de validation
 */
async function verifyHelloAssoWebhookSignature({ db, groupId, headers = {}, rawBody = null, body = {} }) {
  let credsDoc;
  try {
    credsDoc = await db
      .collection('associations').doc(groupId)
      .collection('private_settings').doc('credentials')
      .get();
  } catch (credErr) {
    console.error('helloAssoWebhook - Erreur technique de lecture des credentials :', credErr.message);
    return {
      ok: false,
      status: 500,
      error: 'Erreur technique lors de la vérification des identifiants HelloAsso.'
    };
  }

  if (!credsDoc || !credsDoc.exists) return { ok: true };

  const storedKey = String(credsDoc.data()?.helloAssoSignatureKey || '').trim();
  if (!storedKey) return { ok: true };

  const receivedKey = String(
    headers['x-ha-signature'] ||
    headers['x-helloasso-signature'] ||
    headers['x-helloasso-key'] ||
    ''
  ).trim();

  if (!receivedKey) {
    console.warn('helloAssoWebhook - Signature absente alors qu une clé est configurée pour', groupId);
    return { ok: false, status: 401, error: 'Signature de notification HelloAsso absente.' };
  }

  const isDirectMatch = safeEqualString(storedKey, receivedKey);
  let isHmacMatch = false;
  try {
    const payloadBuffer = Buffer.isBuffer(rawBody) ? rawBody : (rawBody || JSON.stringify(body || {}));
    const computedHash = crypto.createHmac('sha256', storedKey).update(payloadBuffer).digest('hex');
    isHmacMatch = safeEqualString(computedHash.toLowerCase(), receivedKey.toLowerCase());
  } catch (hmacErr) {
    console.warn('helloAssoWebhook - Erreur calcul HMAC :', hmacErr.message);
  }

  if (!isDirectMatch && !isHmacMatch) {
    console.warn('helloAssoWebhook - Signature invalide pour le groupe', groupId);
    return { ok: false, status: 403, error: 'Signature de notification invalide.' };
  }

  return { ok: true };
}

/**
 * Construit l'identifiant scopé multi-tenant pour le sas pending_payments : `${groupId}__${email}`.
 *
 * @param {string} groupId Identifiant de l'association
 * @param {string} email Adresse e-mail du payeur
 * @returns {string|null} Clé documentaire sécurisée
 */
function buildPendingPaymentDocId(groupId, email) {
  const cleanGroup = normalizeTenantId(groupId);
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanGroup || !cleanEmail) return null;
  return `${cleanGroup}__${cleanEmail}`;
}

/**
 * Recherche un paiement en attente dans pending_payments avec concordance multi-tenant :
 * 1. Clé scopée `${groupId}__${email}` (si `groupId` fourni)
 * 2. Clé legacy `${email}`
 * 3. Repli requête `where('payerEmail', '==', email)` (en ignorant `reconciled === true`)
 *    lorsque `groupId` est absent ou que les lectures directes sont infructueuses.
 *
 * @param {Object} db Instance Firestore Admin
 * @param {Object} params Identifiants utilisateur et options de résolution
 * @returns {Promise<{ ref: Object, snap: Object, data: Object }|null>} Document concordant ou null
 */
async function findPendingPaymentForUser(db, {
  groupId,
  email,
  ignoreReconciled = false,
  allowAnyGroupFallback = false
}) {
  const cleanGroup = normalizeTenantId(groupId);
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return null;

  const isGroupCompatible = (pendingData) => {
    const pendingGroup = normalizeTenantId(pendingData?.groupId);
    if (!pendingGroup) return true;
    return Boolean(cleanGroup) && pendingGroup === cleanGroup;
  };

  const isEligible = (pendingData, requireGroupMatch) => {
    if (!pendingData || typeof pendingData !== 'object') return false;
    if (ignoreReconciled && pendingData.reconciled === true) return false;
    if (requireGroupMatch && !isGroupCompatible(pendingData)) return false;
    return true;
  };

  const col = db.collection('pending_payments');

  if (cleanGroup) {
    const scopedRef = col.doc(buildPendingPaymentDocId(cleanGroup, cleanEmail));
    const scopedSnap = await scopedRef.get();
    const scopedData = scopedSnap.exists ? (scopedSnap.data() || {}) : null;
    if (scopedData && isEligible(scopedData, true)) {
      return { ref: scopedRef, snap: scopedSnap, data: scopedData };
    }
  }

  const legacyRef = col.doc(cleanEmail);
  const legacySnap = await legacyRef.get();
  const legacyData = legacySnap.exists ? (legacySnap.data() || {}) : null;
  if (legacyData && isEligible(legacyData, true)) {
    return { ref: legacyRef, snap: legacySnap, data: legacyData };
  }

  // Repli par requête `where('payerEmail', '==', cleanEmail)` (ignore systématiquement reconciled === true)
  if (typeof col.where === 'function') {
    const querySnap = await col.where('payerEmail', '==', cleanEmail).get();
    const activeDocs = (querySnap?.docs || []).filter((docSnap) => {
      const data = docSnap.data() || {};
      return data.reconciled !== true;
    });

    if (activeDocs.length > 0) {
      if (cleanGroup) {
        const sameGroupDoc = activeDocs.find((docSnap) => isGroupCompatible(docSnap.data() || {}));
        if (sameGroupDoc) {
          return { ref: sameGroupDoc.ref, snap: sameGroupDoc, data: sameGroupDoc.data() || {} };
        }
      }
      if (!cleanGroup || allowAnyGroupFallback) {
        const preferredDoc =
          activeDocs.find((docSnap) => docSnap.data()?.manualReconciliationRequired !== true) ||
          activeDocs[0];
        return { ref: preferredDoc.ref, snap: preferredDoc, data: preferredDoc.data() || {} };
      }
    }
  }

  return null;
}

module.exports = {
  normalizeComparableText,
  normalizeTenantId,
  centsToEuros,
  resolveHelloAssoAmountEuros,
  verifyHelloAssoWebhookSignature,
  buildPendingPaymentDocId,
  findPendingPaymentForUser,
  isMemberArchivedServer,
  matchActiveMemberByNameWithoutAmbiguity
};
