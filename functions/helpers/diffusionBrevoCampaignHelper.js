/**
 * Orchestrateur Cloud Function `manageDiffusionBrevoCampaign` :
 * - RBAC Diffusion multi-tenant strict + clé API `xkeysib-` propre à l'association ;
 * - `list_templates` : liste les templates actifs et les expéditeurs vérifiés Brevo (tolérant 403) ;
 * - `create_draft` : crée strictement un brouillon de campagne (`status: "draft"`, sans `scheduledAt`) ;
 * - `create_scheduled` : programme une campagne datée (`confirmSchedule: true`, `scheduledAt` futur >= 15 min) ;
 * - `get_campaign_statuses` : interroge le statut de <= 30 campagnes Brevo (concurrence <= 5).
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { authorizeGroupEmailSender } = require("./associationEmailGuardHelper");
const { getAssociationOwnBrevoCredentials } = require("./newsletterBrevoSyncHelper");
const { parsePositiveListId } = require("./diffusionBrevoApiHelper");
const { DEFAULT_SENDER_EMAIL } = require("../emails/associationEmailIdentityHelper");
const {
  validateFutureScheduledAt,
  buildBrevoCampaignPayload,
  fetchBrevoCampaignStatuses
} = require("./diffusionBrevoScheduleHelper");
const { normalizeDiffusionAutomationSettings } = require("../diffusion/diffusionFollowUpCalc");
const { syncAssociationDiffusionBrevo } = require("../diffusion/diffusionBrevoReportSync");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function listBrevoTemplatesAndSenders(apiKey, fetchFn) {
  const headers = { accept: "application/json", "api-key": apiKey };
  const tplRes = await fetchFn("https://api.brevo.com/v3/smtp/templates?templateStatus=true&limit=50", { method: "GET", headers });
  const tplData = await tplRes.json().catch(() => ({}));
  if (!tplRes.ok) {
    throw new HttpsError("failed-precondition", tplData?.message || `Impossible de récupérer les templates Brevo (HTTP ${tplRes.status}).`);
  }
  const templates = (Array.isArray(tplData?.templates) ? tplData.templates : []).map((tpl) => ({
    id: tpl.id,
    name: String(tpl.name || `#${tpl.id}`),
    subject: String(tpl.subject || ""),
    isActive: Boolean(tpl.isActive)
  }));

  let senders = [];
  let sendersRestricted = false;
  try {
    const sendersRes = await fetchFn("https://api.brevo.com/v3/senders", { method: "GET", headers });
    if (sendersRes.status === 403) {
      sendersRestricted = true;
    } else if (sendersRes.ok) {
      const sendersData = await sendersRes.json().catch(() => ({}));
      senders = (Array.isArray(sendersData?.senders) ? sendersData.senders : []).map((s) => ({
        id: s.id,
        name: String(s.name || ""),
        email: String(s.email || ""),
        active: Boolean(s.active)
      }));
    }
  } catch {
    sendersRestricted = true;
  }
  return { ok: true, templates, senders, sendersRestricted };
}

function resolveCampaignSender({ data = {}, assocData = {}, assocName = "" }) {
  const deliveryMode = String(assocData.emailDeliveryMode || "ogirador").trim().toLowerCase();
  const senderName = String(data.senderName || assocData.emailSenderName || assocName || "").trim();
  const fallbackReplyTo = String(assocData.emailReplyTo || assocData.email || "").trim();
  const replyTo = String(data.replyToEmail || fallbackReplyTo || DEFAULT_SENDER_EMAIL).trim();
  const requestedSender = String(data.senderEmail || "").trim();
  const defaultSender = deliveryMode === "custom" && EMAIL_RE.test(fallbackReplyTo)
    ? fallbackReplyTo
    : DEFAULT_SENDER_EMAIL;
  const senderEmail = EMAIL_RE.test(requestedSender) ? requestedSender : defaultSender;
  return { senderName, senderEmail, replyTo };
}

/** Exécute `list_templates`, `create_draft`, `create_scheduled` ou `get_campaign_statuses`. */
async function executeDiffusionBrevoCampaignAction({
  db,
  uid,
  data = {},
  fetchFn = fetch,
  nowMs = Date.now()
}) {
  const groupId = String(data?.groupId || "").trim();
  const action = String(data?.action || "").trim().toLowerCase();
  if (!groupId) throw new HttpsError("invalid-argument", "Le paramètre groupId est requis.");

  const authz = await authorizeGroupEmailSender({ db, uid, groupId, allowedPoles: ["diffusion"] });
  if (!authz.ok) throw new HttpsError("permission-denied", authz.error || "Droits du Pôle Diffusion requis.");

  if (action === "save_automation_settings") {
    const cleanSettings = normalizeDiffusionAutomationSettings(data?.settings || data);
    await db.collection("associations").doc(groupId).set(cleanSettings, { merge: true });
    return { ok: true, settings: cleanSettings };
  }

  const creds = await getAssociationOwnBrevoCredentials(db, groupId);
  if (creds.isSmtpKeyError) {
    throw new HttpsError("failed-precondition", "Clé SMTP Brevo (xsmtpsib-) incompatible : veuillez renseigner une clé API REST v3 (xkeysib-).");
  }
  if (!creds.apiKey) {
    throw new HttpsError("failed-precondition", "Aucune clé API Brevo propre à cette association n'est configurée.");
  }

  if (action === "list_templates") {
    return listBrevoTemplatesAndSenders(creds.apiKey, fetchFn);
  }
  if (action === "get_campaign_statuses") {
    return fetchBrevoCampaignStatuses(creds.apiKey, data?.campaignIds, fetchFn);
  }
  if (action === "sync_reports_and_blocks") {
    return syncAssociationDiffusionBrevo({ db, groupId, apiKey: creds.apiKey, fetchFn, nowIso: new Date(nowMs).toISOString() });
  }
  if (action !== "create_draft" && action !== "create_scheduled") {
    throw new HttpsError("invalid-argument", `Action Brevo non reconnue : "${action}".`);
  }

  const isScheduled = action === "create_scheduled";
  let scheduledAt = null;
  if (isScheduled) {
    if (data?.confirmSchedule !== true) {
      throw new HttpsError("failed-precondition", "La confirmation explicite (confirmSchedule: true) est requise pour programmer un envoi.");
    }
    scheduledAt = validateFutureScheduledAt(data?.scheduledAt, nowMs);
  }

  const targetListId = parsePositiveListId(data?.listId || creds.diffusionListId);
  if (!targetListId) {
    throw new HttpsError("failed-precondition", "Aucun ID de liste Brevo Diffusion valide n'est configuré.");
  }
  const newsletterListId = parsePositiveListId(creds.newsletterListId);
  if (newsletterListId && targetListId === newsletterListId) {
    throw new HttpsError("failed-precondition", "La liste Brevo Diffusion doit être distincte de la liste Newsletter publique.");
  }

  const assocSnap = await db.collection("associations").doc(groupId).get();
  const assocData = assocSnap.exists ? (assocSnap.data() || {}) : {};
  const senderInfo = resolveCampaignSender({ data, assocData, assocName: creds.assocName });
  const payload = buildBrevoCampaignPayload({
    data,
    targetListId,
    assocData,
    senderInfo,
    scheduledAt: isScheduled ? scheduledAt : null
  });

  const res = await fetchFn("https://api.brevo.com/v3/emailCampaigns", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json", "api-key": creds.apiKey },
    body: JSON.stringify(payload)
  });
  const resData = await res.json().catch(() => ({}));
  if (!res.ok || !resData?.id) {
    const defaultErr = isScheduled
      ? `Échec de programmation de la campagne Brevo (HTTP ${res.status}).`
      : `Échec de création du brouillon de campagne Brevo (HTTP ${res.status}).`;
    throw new HttpsError("failed-precondition", resData?.message || defaultErr);
  }
  if (isScheduled) {
    return { ok: true, campaignId: resData.id, status: "scheduled", scheduledAt, listId: targetListId };
  }
  return { ok: true, campaignId: resData.id, status: "draft", listId: targetListId };
}

/** Fabrique la Cloud Function callable `manageDiffusionBrevoCampaign`. */
function createManageDiffusionBrevoCampaign() {
  return onCall({ cors: true }, async (request) => {
    const authData = request.auth || (request.context && request.context.auth);
    if (!authData || !authData.uid) {
      throw new HttpsError("unauthenticated", "Vous devez être connecté pour exécuter cette action.");
    }
    return executeDiffusionBrevoCampaignAction({ db: getFirestore(), uid: authData.uid, data: request.data || {} });
  });
}

module.exports = {
  resolveCampaignSender,
  executeDiffusionBrevoCampaignAction,
  createManageDiffusionBrevoCampaign
};
