/**
 * Actions serveur RBAC pour le Mégaphone (`announcements`) dans `manageCommsStudioVitrine` :
 * - `create_announcement` (assainissement + publication + notifications batchées)
 * - `update_announcement` (édition / épinglage dans le même `groupId`)
 * - `delete_announcement` (suppression contrôlée dans le même `groupId`)
 */

const { HttpsError } = require("firebase-functions/v2/https");
const {
  hasActiveCommsGroupContext,
  loadTargetAssociation,
  assertSameGroupDoc
} = require("./commsStudioVitrinePolicyHelper");
const { canCallerPublishAnnouncements } = require("./commsAnnouncementPolicyHelper");
const {
  resolveScopedRecipientIds,
  dispatchAnnouncementNotifications
} = require("./commsAnnouncementNotifHelper");

/** Normalise un tableau de chaînes non vides et dédoublonnées. */
function normalizeStringList(rawList) {
  if (!Array.isArray(rawList)) return [];
  return Array.from(
    new Set(rawList.map((item) => String(item || "").trim()).filter(Boolean))
  );
}

/** Crée une annonce Mégaphone et distribue ses notifications côté serveur. */
async function executeCreateAnnouncement({ db, payload, callerData, callerUid }) {
  const { targetGroupId, assocId, assocData } = await loadTargetAssociation(
    db,
    payload.groupId,
    callerData
  );
  if (!canCallerPublishAnnouncements({ callerData, assocData, targetGroupId })) {
    throw new HttpsError("permission-denied", "Droits de publication Mégaphone requis.");
  }

  const raw = payload.announcementData && typeof payload.announcementData === "object"
    ? payload.announcementData
    : payload;
  const titre = String(raw.titre || "").trim();
  const message = String(raw.message || "").trim();
  if (!titre || !message) {
    throw new HttpsError("invalid-argument", "Titre et message de l'annonce requis.");
  }

  const targetUserIds = normalizeStringList(raw.targetUserIds);
  const cleanCibles = normalizeStringList(raw.cibles);
  const cibles = cleanCibles.length > 0 || targetUserIds.length > 0 ? cleanCibles : ["Tous"];
  const publishToDashboard = raw.publishToDashboard !== false && raw.publishOnApp !== false;
  const nowIso = new Date().toISOString();
  const fallbackName = `${callerData.prenom || ""} ${callerData.nom || ""}`.trim() || "Association";

  const cleanDoc = {
    groupId: assocId,
    auteurId: callerUid,
    auteurNom: String(raw.auteurNom || fallbackName).trim() || "Association",
    titre,
    message,
    actionText: String(raw.actionText || "").trim(),
    actionLink: String(raw.actionLink || "").trim(),
    cibles,
    targetUserIds,
    publishOnApp: publishToDashboard,
    sendViaEmail: Boolean(raw.sendViaEmail),
    sendPushNotification: Boolean(raw.sendPushNotification),
    clientNotified: true,
    dateCreation: nowIso
  };

  let createdId = null;
  if (publishToDashboard) {
    const created = await db.collection("announcements").add(cleanDoc);
    createdId = created.id;
  }

  let notifiedCount = 0;
  if (cleanDoc.sendPushNotification) {
    const recipients = await resolveScopedRecipientIds(
      db,
      assocId,
      cleanDoc,
      payload.recipientIds,
      callerUid
    );
    notifiedCount = await dispatchAnnouncementNotifications(db, assocId, cleanDoc, recipients, nowIso);
  }

  return {
    ok: true,
    id: createdId,
    groupId: assocId,
    notifiedCount
  };
}

/** Met à jour une annonce Mégaphone du même `groupId` (édition / épinglage). */
async function executeUpdateAnnouncement({ db, payload, callerData, isSystemAdmin }) {
  const { targetGroupId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  if (!canCallerPublishAnnouncements({ callerData, assocData, targetGroupId })) {
    throw new HttpsError("permission-denied", "Droits de modification Mégaphone requis.");
  }

  const annId = String(payload.announcementId || "").trim();
  if (!annId) {
    throw new HttpsError("invalid-argument", "Identifiant d'annonce manquant.");
  }
  const ref = db.collection("announcements").doc(annId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Annonce introuvable.");
  }
  assertSameGroupDoc(snap.data(), targetGroupId, isSystemAdmin, "annonce");

  const src = payload.updates && typeof payload.updates === "object" ? payload.updates : {};
  const patch = { updatedAt: new Date().toISOString() };
  if (src.titre !== undefined) patch.titre = String(src.titre || "").trim();
  if (src.message !== undefined) patch.message = String(src.message || "").trim();
  if (src.actionText !== undefined) patch.actionText = String(src.actionText || "").trim();
  if (src.actionLink !== undefined) patch.actionLink = String(src.actionLink || "").trim();
  if (Array.isArray(src.cibles)) patch.cibles = normalizeStringList(src.cibles);
  if (Array.isArray(src.targetUserIds)) patch.targetUserIds = normalizeStringList(src.targetUserIds);
  if (src.pinned !== undefined) patch.pinned = Boolean(src.pinned);

  await ref.update(patch);
  return { ok: true, id: annId };
}

/** Supprime une annonce Mégaphone du même `groupId` (droit Mégaphone ou auteur actif). */
async function executeDeleteAnnouncement({ db, payload, callerData, callerUid, isSystemAdmin }) {
  const { targetGroupId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  const annId = String(payload.announcementId || "").trim();
  if (!annId) {
    throw new HttpsError("invalid-argument", "Identifiant d'annonce manquant.");
  }

  const ref = db.collection("announcements").doc(annId);
  const snap = await ref.get();
  if (!snap.exists) {
    return { ok: true, deletedId: annId };
  }
  const existing = snap.data() || {};
  assertSameGroupDoc(existing, targetGroupId, isSystemAdmin, "annonce");

  const isAuthorInGroup = hasActiveCommsGroupContext(callerData, targetGroupId) &&
    existing.auteurId === callerUid;
  if (!isAuthorInGroup && !canCallerPublishAnnouncements({ callerData, assocData, targetGroupId })) {
    throw new HttpsError("permission-denied", "Droits de suppression Mégaphone requis.");
  }

  await ref.delete();
  return { ok: true, deletedId: annId };
}

module.exports = {
  canCallerPublishAnnouncements,
  executeCreateAnnouncement,
  executeUpdateAnnouncement,
  executeDeleteAnnouncement
};
