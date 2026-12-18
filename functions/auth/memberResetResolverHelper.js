/**
 * Utilitaires de résolution robuste des membres (`users` / `pending_payments`)
 * et de provisionnement Firebase Auth à la volée pour le flux « Mot de passe oublié ».
 */

const { findPendingPaymentForUser, normalizeTenantId } = require("../helpers/helloAssoSecurityHelper");

/**
 * Indique si une fiche membre Firestore est archivée et doit être exclue du flux actif.
 *
 * @param {Object|null|undefined} data Données du document `users/{id}`
 * @returns {boolean} true si le profil est archivé
 */
function isArchivedMemberProfile(data) {
  if (!data || typeof data !== "object") return false;
  const statutActuel = String(data.statutActuel || "").trim().toLowerCase();
  const status = String(data.status || "").trim().toLowerCase();
  return (
    data.isArchived === true ||
    data.archived === true ||
    statutActuel === "archived" ||
    status === "archived"
  );
}

/**
 * Construit les variantes de casse d'un identifiant de groupe pour le repli Firestore.
 *
 * @param {string} requestedGroupId Identifiant de groupe transmis par le client
 * @returns {string[]} Variantes uniques non vides
 */
function buildGroupIdLookupVariants(requestedGroupId) {
  const raw = String(requestedGroupId || "").trim();
  if (!raw) return [];
  const lower = raw.toLowerCase();
  const capitalized = lower.charAt(0).toUpperCase() + lower.slice(1);
  return Array.from(new Set([raw, lower, capitalized])).filter(Boolean);
}

/**
 * Recherche dans un snapshot de membres d'un groupe la première fiche active
 * correspondant à `cleanEmail` (insensible à la casse et aux espaces) et normalise
 * le champ `email` dans Firestore si nécessaire.
 */
async function matchAndNormalizeEmailInDocs(docs, cleanEmail) {
  const matchedDoc = (docs || []).find((docSnap) => {
    const data = docSnap.data() || {};
    if (isArchivedMemberProfile(data)) return false;
    return String(data.email || "").trim().toLowerCase() === cleanEmail;
  });
  if (!matchedDoc) return null;

  const matchedData = matchedDoc.data() || {};
  if (matchedData.email !== cleanEmail && matchedDoc.ref && typeof matchedDoc.ref.update === "function") {
    await matchedDoc.ref.update({ email: cleanEmail }).catch((err) => {
      console.warn("findActiveUserDocForReset - Normalisation email ignorée :", err?.message);
    });
  }
  return { id: matchedDoc.id, data: { ...matchedData, email: cleanEmail } };
}

/**
 * Résout l'identifiant canonique exact dans `associations` lorsque `requestedGroupId`
 * diffère par la casse interne (ex. `baquesol` -> `BaqueSol`).
 */
async function findCanonicalAssociationDocId(db, cleanGroup, alreadyTried) {
  const assocCol = db.collection("associations");
  if (!assocCol || typeof assocCol.get !== "function") return null;
  const reader = typeof assocCol.select === "function" ? assocCol.select() : assocCol;
  const snap = await reader.get();
  const match = (snap?.docs || []).find((d) => normalizeTenantId(d.id) === cleanGroup);
  return match && !alreadyTried.has(match.id) ? match.id : null;
}

/**
 * Recherche la fiche membre active dans `users` (exclut les profils archivés).
 * Si `where("email", "==", cleanEmail)` ne trouve rien mais qu'un `requestedGroupId`
 * est fourni, effectue un repli insensible à la casse et aux espaces sur les membres
 * actifs du groupe et normalise le champ `email` trouvé dans Firestore.
 *
 * @param {FirebaseFirestore.Firestore} db Instance Firestore Admin
 * @param {Object} params Contexte de recherche
 * @returns {Promise<{id: string, data: Object}|null>} Fiche active ou null
 */
async function findActiveUserDocForReset(db, { authUser, cleanEmail, requestedGroupId }) {
  const cleanGroup = normalizeTenantId(requestedGroupId);

  if (authUser?.uid) {
    const uidSnap = await db.collection("users").doc(authUser.uid).get();
    if (uidSnap.exists) {
      const uidData = uidSnap.data() || {};
      if (!isArchivedMemberProfile(uidData)) {
        return { id: authUser.uid, data: uidData };
      }
    }
  }

  const byEmailSnap = await db.collection("users").where("email", "==", cleanEmail).get();
  const activeEmailDocs = (byEmailSnap?.docs || []).filter((docSnap) => !isArchivedMemberProfile(docSnap.data()));
  if (activeEmailDocs.length > 0) {
    const preferred =
      (cleanGroup && activeEmailDocs.find((d) => normalizeTenantId(d.data()?.groupId) === cleanGroup)) ||
      activeEmailDocs[0];
    return { id: preferred.id, data: preferred.data() || {} };
  }

  // Repli insensible à la casse et aux espaces sur les membres actifs du groupe demandé
  const groupVariants = buildGroupIdLookupVariants(requestedGroupId);
  const triedVariants = new Set();
  for (const variant of groupVariants) {
    triedVariants.add(variant);
    const groupSnap = await db.collection("users").where("groupId", "==", variant).get();
    const matched = await matchAndNormalizeEmailInDocs(groupSnap?.docs, cleanEmail);
    if (matched) return matched;
  }

  if (cleanGroup) {
    const canonicalId = await findCanonicalAssociationDocId(db, cleanGroup, triedVariants);
    if (canonicalId) {
      const canonicalSnap = await db.collection("users").where("groupId", "==", canonicalId).get();
      const matched = await matchAndNormalizeEmailInDocs(canonicalSnap?.docs, cleanEmail);
      if (matched) return matched;
    }
  }

  return null;
}

/**
 * Résout le contexte complet d'un membre (`users` actif + `pending_payments` non réconcilié
 * + nom d'association) pour la réinitialisation de mot de passe via Brevo.
 *
 * @param {FirebaseFirestore.Firestore} db Instance Firestore Admin
 * @param {Object} params Contexte de requête
 * @returns {Promise<Object>} Contexte membre résolu
 */
async function resolveMemberContextForReset(db, { authUser, cleanEmail, requestedGroupId }) {
  const activeUserDoc = await findActiveUserDocForReset(db, {
    authUser,
    cleanEmail,
    requestedGroupId
  });
  const userDocId = activeUserDoc?.id || null;
  const userDocData = activeUserDoc?.data || null;

  const lookupGroupId = String(userDocData?.groupId || requestedGroupId || "").trim();
  const pendingMatch = await findPendingPaymentForUser(db, {
    groupId: lookupGroupId,
    email: cleanEmail,
    ignoreReconciled: true,
    allowAnyGroupFallback: true
  });
  const pendingData = pendingMatch?.data || null;

  const resolvedGroupId = String(
    userDocData?.groupId || pendingData?.groupId || requestedGroupId || ""
  ).trim();

  let associationName = "";
  if (resolvedGroupId) {
    const assocSnap = await db.collection("associations").doc(resolvedGroupId).get();
    if (assocSnap.exists) {
      const aData = assocSnap.data() || {};
      associationName = aData.nom || aData.name || "";
    }
  }

  return { userDocId, userDocData, pendingData, resolvedGroupId, associationName };
}

/**
 * Provisionne à la volée un compte Firebase Auth pour un membre reconnu (fiche active ou
 * paiement HelloAsso en attente) sans compte Auth, avec gestion de `auth/email-already-exists`.
 *
 * @param {import("firebase-admin/auth").Auth} authAdmin Instance Firebase Auth Admin
 * @param {Object} params Données membre pour création Auth
 * @returns {Promise<{user: Object|null, created: boolean}>} Compte Auth prêt à recevoir le lien reset
 */
async function provisionAuthAccountForReset(authAdmin, { cleanEmail, userDocData, pendingData }) {
  const fromUser = `${userDocData?.prenom || ""} ${userDocData?.nom || ""}`.trim();
  const fromPending = `${pendingData?.payerFirstName || ""} ${pendingData?.payerLastName || ""}`.trim();
  const displayName = fromUser || fromPending || undefined;

  try {
    const createdUser = await authAdmin.createUser({
      email: cleanEmail,
      emailVerified: true,
      ...(displayName ? { displayName } : {})
    });
    return { user: createdUser, created: true };
  } catch (err) {
    if (err?.code === "auth/email-already-exists") {
      const existingUser = await authAdmin.getUserByEmail(cleanEmail);
      if (existingUser?.disabled) {
        return { user: null, created: false };
      }
      return { user: existingUser, created: false };
    }
    throw err;
  }
}

module.exports = {
  isArchivedMemberProfile,
  findActiveUserDocForReset,
  resolveMemberContextForReset,
  provisionAuthAccountForReset
};
