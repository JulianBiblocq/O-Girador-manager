/**
 * Actions Élève / Membre actif (hors sas d'onboarding) pour `manageMestriaPedagogy` (Lot 7.2).
 * Restreintes strictement au `groupId` de l'adhérent actif et à son propre `callerUid`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { normalizeGroupId } = require("./logisticsLutheriePolicyHelper");
const {
  hasActivePedagogyGroupContext,
  loadTargetAssociation
} = require("./mestriaPedagogyPolicyHelper");

/** Vérifie que l'adhérent est actif (hors sas) et agit uniquement dans son propre `groupId`. */
async function requireActiveMemberScope({ db, payload, callerData }) {
  const ctx = await loadTargetAssociation(db, payload?.groupId, callerData);
  if (!hasActivePedagogyGroupContext(callerData, ctx.targetGroupId)) {
    throw new HttpsError(
      "permission-denied",
      "Action réservée aux membres actifs validés de cette association."
    );
  }
  return ctx;
}

/**
 * Enregistre une demande élève « Demander à réviser » sur son propre parcours
 * et dépose optionnellement un signalement dans `associations/{groupId}/blocNotes`
 * (collection verrouillée en écriture directe côté client par `firestore.rules`).
 */
async function executeMemberRequestRevision({ db, payload, callerData, callerUid }) {
  const { assocId, targetGroupId } = await requireActiveMemberScope({ db, payload, callerData });
  const pieceId = String(payload?.pieceId || "").trim();
  if (!pieceId) {
    throw new HttpsError("invalid-argument", "Identifiant du morceau (pieceId) requis.");
  }
  const requested = payload?.requested !== false;
  const parcoursRef = db.collection("users").doc(callerUid).collection("parcours").doc(targetGroupId);
  await parcoursRef.set({ revisionsDemandees: { [pieceId]: requested } }, { merge: true });

  if (requested && payload?.notifyNotepad === true) {
    const cleanTitle = String(payload?.pieceTitle || pieceId).trim();
    const authorName = String(
      callerData?.prenom || callerData?.displayName || callerData?.nom || "Membre"
    ).trim();
    const noteId = `rev_${callerUid}_${pieceId}`.replace(/[^a-zA-Z0-9_-]/g, "_");
    await db.collection("associations").doc(assocId).collection("blocNotes").doc(noteId).set({
      id: noteId,
      pieceId,
      itemId: pieceId,
      rawTitle: cleanTitle,
      titre: `🙋 Demande de révision : ${cleanTitle}`,
      contenu: `Révision demandée par ${authorName}.`,
      requestedByUid: callerUid,
      createdBy: authorName,
      groupId: targetGroupId,
      createdAt: new Date().toISOString()
    }, { merge: true });
  }

  return { ok: true, pieceId, requested, userId: callerUid };
}

/** Enregistre le confort, stade vocal ou résultat de quiz sur le parcours personnel de `callerUid`. */
async function executeMemberSaveParcours({ db, payload, callerData, callerUid }) {
  const { targetGroupId } = await requireActiveMemberScope({ db, payload, callerData });
  const parcoursRef = db.collection("users").doc(callerUid).collection("parcours").doc(targetGroupId);
  const parcoursPatch = {};

  if (payload?.evaluations && typeof payload.evaluations === "object") {
    parcoursPatch.evaluations = payload.evaluations;
  }
  if (payload?.piecesProgress && typeof payload.piecesProgress === "object") {
    parcoursPatch.piecesProgress = payload.piecesProgress;
  }
  if (Object.keys(parcoursPatch).length > 0) {
    await parcoursRef.set(parcoursPatch, { merge: true });
  }

  if (Array.isArray(payload?.quizHistoryEntries) && payload.quizHistoryEntries.length > 0) {
    await db.collection("users").doc(callerUid).set(
      { quizHistory: FieldValue.arrayUnion(...payload.quizHistoryEntries) },
      { merge: true }
    );
  }

  if (payload?.spacedRepetitionPatch && typeof payload.spacedRepetitionPatch === "object") {
    await db.collection("users").doc(callerUid).collection("spaced_repetition").doc(targetGroupId)
      .set(payload.spacedRepetitionPatch, { merge: true });
  }

  return { ok: true, userId: callerUid, groupId: targetGroupId };
}

/** Enregistre un palier d'aisance personnel (`stagesCompleted`, `reflexes`, `conducteurs`) pour `callerUid`. */
async function executeMemberSaveAisance({ db, payload, callerData, callerUid }) {
  const { targetGroupId } = await requireActiveMemberScope({ db, payload, callerData });
  const docId = String(payload?.aisanceDocId || payload?.trainingId || "").trim();
  const dataPatch = payload?.dataPatch && typeof payload.dataPatch === "object" ? payload.dataPatch : null;
  if (!docId || !dataPatch) {
    throw new HttpsError("invalid-argument", "aisanceDocId et dataPatch requis.");
  }
  const safePatch = {
    ...dataPatch,
    groupId: normalizeGroupId(targetGroupId),
    lastUpdated: Date.now()
  };
  await db.collection("users").doc(callerUid).collection("aisance").doc(docId).set(safePatch, { merge: true });
  return { ok: true, userId: callerUid, aisanceDocId: docId };
}

module.exports = {
  executeMemberRequestRevision,
  executeMemberSaveParcours,
  executeMemberSaveAisance
};
