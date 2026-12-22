/**
 * Résolution multi-tenant des destinataires et distribution atomique par `WriteBatch` (`<= 450` ops)
 * des notifications Cloche (`users/{uid}/in_app_notifications`) et Push (`notifications_queue`)
 * pour les annonces du Mégaphone.
 */

const { FieldValue } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const { normalizeGroupId } = require("./logisticsLutheriePolicyHelper");

const BATCH_LIMIT = 450;

/** Construit les variantes de casse d'un `groupId` pour requêter la collection `users`. */
function buildGroupVariants(groupId) {
  const raw = String(groupId || "").trim();
  const lower = raw.toLowerCase();
  const cap = lower ? lower.charAt(0).toUpperCase() + lower.slice(1) : "";
  return Array.from(new Set([raw, lower, cap])).filter(Boolean);
}

/** Normalise l'URL cible vers l'espace membre `/app` (schéma `pushQueueService.js`). */
function resolveNotificationTargetUrl(rawActionLink) {
  const rawLink = String(rawActionLink || "").trim() || "/app";
  if (rawLink.startsWith("http") || rawLink.startsWith("/app")) {
    return rawLink;
  }
  return rawLink.startsWith("/") ? `/app${rawLink}` : `/app/${rawLink}`;
}

/** Résout les UIDs destinataires actifs du même `groupId` (dédoublonnés, hors auteur). */
async function resolveScopedRecipientIds(db, assocId, announcement, rawRecipientIds, callerUid) {
  const normGroup = normalizeGroupId(assocId);
  const snap = await db.collection("users")
    .where("groupId", "in", buildGroupVariants(assocId))
    .get();

  const activeMembers = [];
  snap.forEach((docSnap) => {
    const data = docSnap.data() || {};
    if (docSnap.id === callerUid || !isActiveMemberRecord(data) || data.isDependent === true) {
      return;
    }
    if (normalizeGroupId(data.groupId) !== normGroup) {
      return;
    }
    activeMembers.push({ id: docSnap.id, data });
  });

  if (Array.isArray(rawRecipientIds) && rawRecipientIds.length > 0) {
    const requested = new Set(
      rawRecipientIds.map((id) => String(id || "").trim()).filter(Boolean)
    );
    return activeMembers.filter((m) => requested.has(m.id)).map((m) => m.id);
  }

  const targetIds = new Set(announcement.targetUserIds || []);
  const cibles = announcement.cibles || [];
  const cibleTous = cibles.includes("Tous") || (cibles.length === 0 && targetIds.size === 0);

  return activeMembers
    .filter(({ id, data }) => {
      if (cibleTous || targetIds.has(id)) return true;
      const memberTags = Array.isArray(data.tags) ? data.tags : [];
      const memberRole = String(data.role || "").toLowerCase();
      const isAdmin = memberRole === "mestre" || memberRole === "super-admin" || data.isSystemAdmin === true;
      return cibles.some((c) => (c === "role:admin" ? isAdmin : memberTags.includes(c)));
    })
    .map((m) => m.id);
}

/** Écrit les notifications Cloche et l'entrée `notifications_queue` par `WriteBatch` (`<= 450` ops/lot). */
async function dispatchAnnouncementNotifications(db, assocId, announcement, recipientIds, nowIso) {
  if (!Array.isArray(recipientIds) || recipientIds.length === 0) return 0;

  const resolvedUrl = resolveNotificationTargetUrl(announcement.actionLink);
  const operations = recipientIds.map((uid) => ({
    ref: db.collection("users").doc(uid).collection("in_app_notifications").doc(),
    data: {
      groupId: assocId,
      type: "system",
      titre: announcement.titre,
      title: announcement.titre,
      message: announcement.message,
      body: announcement.message,
      targetUrl: resolvedUrl,
      link: resolvedUrl,
      icon: "🔔",
      read: false,
      isRead: false,
      dateCreation: nowIso,
      createdAt: FieldValue.serverTimestamp()
    }
  }));

  operations.push({
    ref: db.collection("notifications_queue").doc(),
    data: {
      groupId: assocId,
      recipientId: recipientIds.length === 1 ? recipientIds[0] : null,
      userId: recipientIds.length === 1 ? recipientIds[0] : null,
      cibles: [],
      targetUserIds: recipientIds,
      title: announcement.titre,
      body: announcement.message,
      url: resolvedUrl,
      type: "system",
      createdAt: nowIso
    }
  });

  for (let i = 0; i < operations.length; i += BATCH_LIMIT) {
    const batch = db.batch();
    const chunk = operations.slice(i, i + BATCH_LIMIT);
    chunk.forEach(({ ref, data }) => batch.set(ref, data));
    await batch.commit();
  }
  return recipientIds.length;
}

module.exports = {
  BATCH_LIMIT,
  resolveScopedRecipientIds,
  dispatchAnnouncementNotifications
};
