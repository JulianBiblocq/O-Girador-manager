/**
 * Actions Gestionnaire Pôle `pedagogie` (ou `mestre`) pour `manageMestriaPedagogy` (Lot 7.2).
 * Couvre : configuration Quiz & Leurres (`associations/{groupId}`), CRUD `mestre_signals` étanche par `groupId`
 * et CRUD `blocNotes` pédagogique + transfert vers une répétition du même `groupId`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const {
  canAccessPedagogyOrMestre,
  loadTargetAssociation,
  assertSameGroupDoc
} = require("./mestriaPedagogyPolicyHelper");

/** Vérifie l'autorisation Pôle `pedagogie` (ou `mestre`) pour le `groupId` cible. */
async function requirePedagogyScope({ db, payload, callerData, tabId }) {
  const ctx = await loadTargetAssociation(db, payload?.groupId, callerData);
  const allowed = canAccessPedagogyOrMestre({
    callerData,
    assocData: ctx.assocData,
    targetGroupId: ctx.targetGroupId,
    tabId
  });
  if (!allowed) {
    throw new HttpsError("permission-denied", "Droits Pédagogie ou Mestria requis.");
  }
  return ctx;
}

/** Sauvegarde les réglages Quiz (`enabledModules` cartes, `quizConfig`, `qcmGlobalConfig`, `quizDistractors`). */
async function executeSaveQuizSettings({ db, payload, callerData }) {
  const { assocId } = await requirePedagogyScope({ db, payload, callerData, tabId: "mestre-pedagogy-qcm" });
  const updates = {};
  if (payload?.enabledModules && typeof payload.enabledModules === "object") {
    updates.enabledModules = payload.enabledModules;
  }
  if (payload?.quizConfig && typeof payload.quizConfig === "object") {
    updates.quizConfig = {
      difficulty: String(payload.quizConfig.difficulty || "medium"),
      questionCount: Number(payload.quizConfig.questionCount) || 10
    };
  }
  if (payload?.qcmGlobalConfig && typeof payload.qcmGlobalConfig === "object") {
    updates.qcmGlobalConfig = payload.qcmGlobalConfig;
  }
  if (payload?.quizDistractors && typeof payload.quizDistractors === "object") {
    updates.quizDistractors = payload.quizDistractors;
  }
  if (Object.keys(updates).length === 0) {
    throw new HttpsError("invalid-argument", "Aucun réglage quiz à enregistrer.");
  }
  await db.collection("associations").doc(assocId).update(updates);
  return { ok: true, assocId, updatedKeys: Object.keys(updates) };
}

/** Crée ou met à jour un signal dans `mestre_signals` en forçant `groupId` et vérifiant l'appartenance. */
async function executeSaveMestreSignal({ db, payload, callerData, callerUid, isSystemAdmin }) {
  const { targetGroupId } = await requirePedagogyScope({ db, payload, callerData, tabId: "mestre-pedagogy-qcm" });
  const signalData = payload?.signalData && typeof payload.signalData === "object" ? payload.signalData : null;
  const name = String(signalData?.name || "").trim();
  if (!name) {
    throw new HttpsError("invalid-argument", "Nom du signal obligatoire.");
  }

  const nowIso = new Date().toISOString();
  const cleanSignal = {
    name,
    description: String(signalData.description || "").trim(),
    type: String(signalData.type || "visuel").trim(),
    imageUrl: String(signalData.imageUrl || "").trim(),
    groupId: targetGroupId,
    updatedAt: nowIso
  };
  const signalId = String(payload?.signalId || "").trim();

  if (signalId) {
    const ref = db.collection("mestre_signals").doc(signalId);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError("not-found", "Signal introuvable.");
    assertSameGroupDoc(snap.data(), targetGroupId, isSystemAdmin, "signal");
    await ref.update(cleanSignal);
    return { ok: true, id: signalId, signal: { id: signalId, ...cleanSignal } };
  }

  cleanSignal.createdAt = nowIso;
  cleanSignal.mestreId = callerUid;
  const newRef = db.collection("mestre_signals").doc();
  await newRef.set(cleanSignal);
  return { ok: true, id: newRef.id, signal: { id: newRef.id, ...cleanSignal } };
}

/** Supprime un signal `mestre_signals` après vérification stricte de son `groupId`. */
async function executeDeleteMestreSignal({ db, payload, callerData, isSystemAdmin }) {
  const { targetGroupId } = await requirePedagogyScope({ db, payload, callerData, tabId: "mestre-pedagogy-qcm" });
  const signalId = String(payload?.signalId || "").trim();
  if (!signalId) throw new HttpsError("invalid-argument", "Identifiant du signal manquant.");
  const ref = db.collection("mestre_signals").doc(signalId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError("not-found", "Signal introuvable.");
  assertSameGroupDoc(snap.data(), targetGroupId, isSystemAdmin, "signal");
  await ref.delete();
  return { ok: true, deletedId: signalId };
}

/** Gère le `blocNotes` pédagogique (création, suppression, ou transfert vers la setlist d'une répétition). */
async function executeManageBlocNotes({ db, action, payload, callerData, isSystemAdmin }) {
  const { assocId, targetGroupId } = await requirePedagogyScope({
    db,
    payload,
    callerData,
    tabId: "mestre-pedagogy-dashboard"
  });
  const notesCol = db.collection("associations").doc(assocId).collection("blocNotes");

  if (action === "create_pedagogy_note") {
    const note = payload?.note && typeof payload.note === "object" ? { ...payload.note } : null;
    if (!note || !String(note.titre || "").trim()) {
      throw new HttpsError("invalid-argument", "Contenu de note pédagogique invalide.");
    }
    const noteId = String(note.id || `note_${Date.now()}`).trim();
    const record = { ...note, id: noteId, createdAt: note.createdAt || new Date().toISOString() };
    await notesCol.doc(noteId).set(record);
    return { ok: true, id: noteId, note: record };
  }

  if (action === "delete_pedagogy_note") {
    const noteId = String(payload?.noteId || "").trim();
    if (!noteId) throw new HttpsError("invalid-argument", "Identifiant de note manquant.");
    await notesCol.doc(noteId).delete();
    return { ok: true, deletedId: noteId };
  }

  if (action === "push_notes_to_rehearsal") {
    const eventId = String(payload?.eventId || "").trim();
    const items = Array.isArray(payload?.items) ? payload.items : [];
    const noteIds = Array.isArray(payload?.noteIds) ? payload.noteIds : [];
    if (!eventId || items.length === 0) {
      throw new HttpsError("invalid-argument", "Événement ou éléments de setlist manquants.");
    }
    const eventRef = db.collection("events").doc(eventId);
    const eventSnap = await eventRef.get();
    if (!eventSnap.exists) throw new HttpsError("not-found", "Répétition introuvable.");
    assertSameGroupDoc(eventSnap.data(), targetGroupId, isSystemAdmin, "événement");
    await eventRef.update({ setlist: FieldValue.arrayUnion(...items) });
    for (const nId of noteIds) {
      if (String(nId || "").trim()) await notesCol.doc(String(nId).trim()).delete();
    }
    return { ok: true, eventId, addedCount: items.length, deletedNotes: noteIds.length };
  }

  throw new HttpsError("invalid-argument", `Action blocNotes inconnue : ${action}`);
}

module.exports = {
  requirePedagogyScope,
  executeSaveQuizSettings,
  executeSaveMestreSignal,
  executeDeleteMestreSignal,
  executeManageBlocNotes
};
