/**
 * Actions Répertoire & Programmation Pôle `mestre` pour `manageMestriaPedagogy` (Lot 7.2).
 * Couvre : CRUD `associations/{groupId}/repertoire` et programmation atomique sur `events/{eventId}`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const {
  canAccessMestrePole,
  loadTargetAssociation,
  assertSameGroupDoc
} = require("./mestriaPedagogyPolicyHelper");

/** Vérifie l'autorisation stricte Pôle `mestre` pour le `groupId` cible. */
async function requireMestreScope({ db, payload, callerData, tabId }) {
  const ctx = await loadTargetAssociation(db, payload?.groupId, callerData);
  const allowed = canAccessMestrePole({
    callerData,
    assocData: ctx.assocData,
    targetGroupId: ctx.targetGroupId,
    tabId
  });
  if (!allowed) {
    throw new HttpsError("permission-denied", "Droits Mestria requis pour cette opération.");
  }
  return ctx;
}

/** Crée ou met à jour un morceau dans `associations/{groupId}/repertoire`. */
async function executeSaveRepertoirePiece({ db, payload, callerData }) {
  const { assocId, targetGroupId } = await requireMestreScope({
    db,
    payload,
    callerData,
    tabId: "mestre-repertoire"
  });
  const pieceData = payload?.pieceData && typeof payload.pieceData === "object"
    ? { ...payload.pieceData }
    : null;
  if (!pieceData) {
    throw new HttpsError("invalid-argument", "Données du morceau manquantes.");
  }
  const nowIso = new Date().toISOString();
  const pieceId = String(payload?.pieceId || "").trim();
  const sanitized = { ...pieceData, groupId: targetGroupId, updatedAt: nowIso };
  const repCol = db.collection("associations").doc(assocId).collection("repertoire");

  if (pieceId) {
    const ref = repCol.doc(pieceId);
    const existing = await ref.get();
    if (!existing.exists) {
      throw new HttpsError("not-found", "Morceau du répertoire introuvable.");
    }
    await ref.update(sanitized);
    return { ok: true, id: pieceId, updatedAt: nowIso };
  }

  sanitized.createdAt = sanitized.createdAt || nowIso;
  const newRef = repCol.doc();
  await newRef.set(sanitized);
  return { ok: true, id: newRef.id, createdAt: sanitized.createdAt };
}

/** Met à jour le statut de saison (`statutSaison`) ou la maturité (`etatValidation`) d'un morceau. */
async function executeUpdateRepertoireStatus({ db, payload, callerData }) {
  const { assocId } = await requireMestreScope({ db, payload, callerData, tabId: "mestre-repertoire" });
  const pieceId = String(payload?.pieceId || "").trim();
  if (!pieceId) {
    throw new HttpsError("invalid-argument", "Identifiant du morceau manquant.");
  }

  const updates = { updatedAt: new Date().toISOString() };
  if (payload?.statutSaison !== undefined) updates.statutSaison = String(payload.statutSaison).trim();
  if (payload?.etatValidation !== undefined) updates.etatValidation = String(payload.etatValidation).trim();

  const ref = db.collection("associations").doc(assocId).collection("repertoire").doc(pieceId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Morceau introuvable.");
  }
  await ref.update(updates);
  return { ok: true, id: pieceId, updates };
}

/** Supprime un morceau dans `associations/{groupId}/repertoire`. */
async function executeDeleteRepertoirePiece({ db, payload, callerData }) {
  const { assocId } = await requireMestreScope({ db, payload, callerData, tabId: "mestre-repertoire" });
  const pieceId = String(payload?.pieceId || "").trim();
  if (!pieceId) {
    throw new HttpsError("invalid-argument", "Identifiant du morceau manquant.");
  }
  await db.collection("associations").doc(assocId).collection("repertoire").doc(pieceId).delete();
  return { ok: true, deletedId: pieceId };
}

/** Programme atomiquement un morceau dans `events/{eventId}.setlist` (même `groupId`). */
async function executeProgramPieceInEvent({ db, payload, callerData, isSystemAdmin }) {
  const { targetGroupId } = await requireMestreScope({ db, payload, callerData, tabId: "mestre-repertoire" });
  const eventId = String(payload?.eventId || "").trim();
  if (!eventId || !Array.isArray(payload?.nextSetlist)) {
    throw new HttpsError("invalid-argument", "Paramètres de programmation incomplets (eventId / nextSetlist).");
  }
  const eventRef = db.collection("events").doc(eventId);
  const eventSnap = await eventRef.get();
  if (!eventSnap.exists) {
    throw new HttpsError("not-found", "Événement cible introuvable.");
  }
  assertSameGroupDoc(eventSnap.data(), targetGroupId, isSystemAdmin, "événement");

  const updates = { setlist: payload.nextSetlist, updatedAt: new Date().toISOString() };
  if (payload?.dancadorChoreoId) {
    updates.dancadorChoreoIds = FieldValue.arrayUnion(String(payload.dancadorChoreoId));
  }
  await eventRef.update(updates);
  return { ok: true, eventId, count: payload.nextSetlist.length };
}

module.exports = {
  requireMestreScope,
  executeSaveRepertoirePiece,
  executeUpdateRepertoireStatus,
  executeDeleteRepertoirePiece,
  executeProgramPieceInEvent
};
