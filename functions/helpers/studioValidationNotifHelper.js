/**
 * Utilitaires serveur de formatage HTML et d'expédition des notifications
 * (Cloche `in_app_notifications` + Push `notifications_queue`) pour la validation Studio Social.
 */

const { FieldValue } = require("firebase-admin/firestore");
const { escapeHtml } = require("./associationEmailGuardHelper");

/** Formate le nom complet d'un membre à partir de son profil Firestore. */
function formatMemberName(userData = {}, fallback = "Membre") {
  const full = `${userData.prenom || ""} ${userData.nom || ""}`.trim();
  return full || userData.displayName || fallback;
}

/** Construit le message HTML échappé d'une soumission Studio Social dans le fil Porte-Voix. */
function buildValidationMessageHtml({ texte = "", mediaUrls = [], visualUrl = "", isUpdate = false }) {
  const heading = isUpdate
    ? "Mise à jour de la proposition après retouche"
    : "Proposition de publication réseaux sociaux";
  let html = `<p><strong>${heading}</strong>`;
  if (mediaUrls.length > 1) {
    html += ` <em>(${mediaUrls.length} photos)</em></p><div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;">`;
    mediaUrls.forEach((url, idx) => {
      const safeUrl = escapeHtml(url);
      html += `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer"><img src="${safeUrl}" alt="Photo ${idx + 1}" style="width:120px;height:120px;object-fit:cover;border-radius:6px;border:2px solid #181716;" /></a>`;
    });
    html += "</div>";
  } else if (visualUrl) {
    const safeVis = escapeHtml(visualUrl);
    html += `</p><p><img src="${safeVis}" alt="Visuel proposition" style="max-width:100%;max-height:400px;object-fit:contain;border-radius:6px;border:2px solid #181716;" /></p>`;
  } else {
    html += "</p>";
  }
  html += `<p><strong>Texte &amp; Hashtags proposés :</strong></p><pre style="white-space:pre-wrap;font-family:inherit;background:#fbf9f4;color:#181716;padding:8px;border:1px solid #ccc;border-radius:4px;">${escapeHtml(texte)}</pre>`;
  return html;
}

/** Envoie les notifications Cloche (`in_app_notifications`) et Push (`notifications_queue`). */
async function sendStudioValidationNotifications({
  db,
  groupId,
  recipientIds = [],
  title,
  body,
  type = "studio_validation",
  threadId,
  icon = "📣"
}) {
  const uniqueIds = Array.from(new Set(recipientIds.filter(Boolean)));
  if (uniqueIds.length === 0) return [];
  const nowIso = new Date().toISOString();
  const targetUrl = `/app/forum?threadId=${threadId}`;

  await Promise.allSettled(uniqueIds.flatMap((uid) => [
    db.collection("users").doc(uid).collection("in_app_notifications").add({
      groupId,
      type,
      titre: title,
      title,
      message: body,
      targetUrl,
      link: targetUrl,
      threadId,
      icon,
      read: false,
      isRead: false,
      dateCreation: nowIso,
      createdAt: FieldValue.serverTimestamp()
    }),
    db.collection("notifications_queue").add({
      groupId,
      recipientId: uid,
      userId: uid,
      title,
      body,
      url: targetUrl,
      type,
      threadId,
      createdAt: nowIso
    })
  ]));
  return uniqueIds;
}

module.exports = {
  formatMemberName,
  buildValidationMessageHtml,
  sendStudioValidationNotifications
};
