/**
 * Réconciliation atomique côté serveur d'une fiche membre pré-créée manuellement
 * par le Bureau avec le compte Firebase Auth de l'adhérent lors de sa connexion.
 * Utilise exclusivement la syntaxe modulaire Firebase Admin v14.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

function normalizeGroupKey(value) {
  return String(value || "").trim().toLowerCase();
}

function isArchivedMemberData(data) {
  if (!data || typeof data !== "object") return false;
  const statut = String(data.statutActuel || "").trim().toLowerCase();
  const status = String(data.status || "").trim().toLowerCase();
  return data.isArchived === true || statut === "archived" || status === "archived";
}

/**
 * Sélectionne la meilleure fiche manuelle éligible à la réconciliation multi-tenant.
 */
function selectManualMemberCandidate(candidates, { uid, requestedGroupId = "", hasAuthAccountByDocId = new Map() } = {}) {
  const reqGroup = normalizeGroupKey(requestedGroupId);
  const eligible = (Array.isArray(candidates) ? candidates : []).filter((entry) => {
    const data = entry?.data || {};
    if (!entry?.id || entry.id === uid || !normalizeGroupKey(data.groupId)) return false;
    return data.isManualEntry === true || hasAuthAccountByDocId.get(entry.id) !== true;
  });
  if (eligible.length === 0) return null;

  const scoreOf = (item) => {
    const archived = isArchivedMemberData(item.data);
    const matchesGroup = Boolean(reqGroup && normalizeGroupKey(item.data?.groupId) === reqGroup);
    return (archived ? 0 : 10) + (matchesGroup ? 5 : 0) + (item.data?.isManualEntry === true ? 1 : 0);
  };
  eligible.sort((a, b) => scoreOf(b) - scoreOf(a));
  return eligible[0];
}

/**
 * Construit le document profil unifié en préservant les données métier (cotisation,
 * badges, instruments/pupitre, groupe) et les identifiants du compte Auth connecté.
 */
function buildReconciledProfilePayload({ oldDocId, oldData, uid, cleanEmail, serverTimestampValue }) {
  const archived = isArchivedMemberData(oldData);
  const payload = {
    ...(oldData || {}),
    uid,
    id: uid,
    email: cleanEmail,
    isNew: false,
    onboardingCompleted: true,
    isManualEntry: false,
    statutActuel: archived ? (oldData.statutActuel || "archived") : "active",
    status: archived ? (oldData.status || "archived") : "active",
    reconciledFromDocId: oldDocId,
    reconciledAt: serverTimestampValue
  };
  delete payload.fcmTokens;
  return payload;
}

/**
 * Cœur testable de la réconciliation atomique (vérification idempotente, résolution Auth
 * anti-collision et migration transactionnelle avec suppression du doublon manuel).
 */
async function reconcileManualMemberCore({ db, authAdmin, uid, cleanEmail, requestedGroupId = "" }) {
  const targetRef = db.collection("users").doc(uid);
  const initialTargetSnap = await targetRef.get();
  if (initialTargetSnap.exists && initialTargetSnap.data()?.onboardingCompleted === true) {
    return { reconciled: false, alreadyExists: true };
  }

  const emailQuerySnap = await db.collection("users").where("email", "==", cleanEmail).get();
  if (emailQuerySnap.empty) return { reconciled: false, alreadyExists: false };

  const candidates = emailQuerySnap.docs
    .filter((docSnap) => docSnap.id !== uid)
    .map((docSnap) => ({ id: docSnap.id, data: docSnap.data() || {} }));

  const hasAuthAccountByDocId = new Map();
  for (const candidate of candidates) {
    if (candidate.data.isManualEntry === true) {
      hasAuthAccountByDocId.set(candidate.id, false);
      continue;
    }
    try {
      await authAdmin.getUser(candidate.id);
      hasAuthAccountByDocId.set(candidate.id, true);
    } catch (err) {
      hasAuthAccountByDocId.set(candidate.id, err?.code !== "auth/user-not-found");
    }
  }

  const selected = selectManualMemberCandidate(candidates, { uid, requestedGroupId, hasAuthAccountByDocId });
  if (!selected) return { reconciled: false, alreadyExists: false };

  const sourceRef = db.collection("users").doc(selected.id);
  const nowIso = new Date().toISOString();

  return db.runTransaction(async (tx) => {
    const [freshTargetSnap, freshSourceSnap] = await Promise.all([tx.get(targetRef), tx.get(sourceRef)]);
    if (freshTargetSnap.exists && freshTargetSnap.data()?.onboardingCompleted === true) {
      return { reconciled: false, alreadyExists: true };
    }
    if (!freshSourceSnap.exists) return { reconciled: false, alreadyExists: false };

    const writePayload = buildReconciledProfilePayload({
      oldDocId: selected.id,
      oldData: freshSourceSnap.data() || {},
      uid,
      cleanEmail,
      serverTimestampValue: FieldValue.serverTimestamp()
    });
    tx.set(targetRef, writePayload, { merge: true });
    tx.delete(sourceRef);
    return { reconciled: true, alreadyExists: false, reconciledFromDocId: selected.id, profile: { ...writePayload, reconciledAt: nowIso } };
  });
}

function createReconcileManualMemberOnLogin() {
  return onCall({ cors: true }, async (request) => {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Authentification requise pour réconcilier un profil.");

    const authAdmin = getAuth();
    const rawEmail = request.auth?.token?.email || (await authAdmin.getUser(uid))?.email || "";
    const cleanEmail = String(rawEmail).trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      throw new HttpsError("failed-precondition", "Aucune adresse e-mail valide n'est associée à ce compte.");
    }

    return reconcileManualMemberCore({
      db: getFirestore(),
      authAdmin,
      uid,
      cleanEmail,
      requestedGroupId: String(request.data?.requestedGroupId || "").trim()
    });
  });
}

module.exports = {
  normalizeGroupKey,
  isArchivedMemberData,
  selectManualMemberCandidate,
  buildReconciledProfilePayload,
  reconcileManualMemberCore,
  createReconcileManualMemberOnLogin
};
