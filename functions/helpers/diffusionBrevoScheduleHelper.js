/**
 * Helper compagnon Brevo Diffusion pour les actions planifiées et le suivi des statuts :
 * - Validation stricte de `scheduledAt` (ISO-8601 avec fuseau, futur >= +15 min) ;
 * - Construction de payload de campagne (avec ou sans `scheduledAt`) ;
 * - Récupération bornée (max 30 IDs, concurrence <= 5) des statuts Brevo (`get_campaign_statuses`).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { parsePositiveListId } = require("./diffusionBrevoApiHelper");
const { buildDiffusionCampaignHtml } = require("./diffusionBrevoHtmlBuilder");

const ISO_WITH_TZ_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})$/;
const MIN_FUTURE_LEAD_MS = 15 * 60 * 1000;
const MAX_STATUS_BATCH = 30;
const STATUS_CONCURRENCY = 5;

/** Valide une date `scheduledAt` ISO-8601 avec fuseau, strictement future d'au moins 15 min. */
function validateFutureScheduledAt(rawScheduledAt, nowMs = Date.now()) {
  const clean = String(rawScheduledAt || "").trim();
  if (!clean || !ISO_WITH_TZ_RE.test(clean)) {
    throw new HttpsError(
      "invalid-argument",
      "Le champ scheduledAt doit être au format ISO-8601 complet avec fuseau horaire (ex. 2027-01-05T09:30:00+01:00)."
    );
  }
  const targetMs = Date.parse(clean);
  if (!Number.isFinite(targetMs)) {
    throw new HttpsError("invalid-argument", "La date scheduledAt fournie est invalide.");
  }
  if (targetMs < nowMs + MIN_FUTURE_LEAD_MS) {
    throw new HttpsError(
      "invalid-argument",
      "La date de programmation doit être strictement future (au moins 15 minutes après maintenant)."
    );
  }
  return clean;
}

/** Construit le payload POST `/v3/emailCampaigns` (inclut `scheduledAt` uniquement si transmis). */
function buildBrevoCampaignPayload({ data = {}, targetListId, assocData = {}, senderInfo, scheduledAt = null }) {
  const name = String(data?.name || "").trim();
  const subject = String(data?.subject || "").trim();
  if (!name || !subject) {
    throw new HttpsError("invalid-argument", "Le nom interne de la campagne et l'objet de l'e-mail sont requis.");
  }
  const payload = {
    name,
    subject,
    sender: { name: senderInfo.senderName, email: senderInfo.senderEmail },
    replyTo: senderInfo.replyTo,
    recipients: { listIds: [targetListId] }
  };
  const previewText = String(data?.previewText || "").trim();
  if (previewText) payload.previewText = previewText;
  if (scheduledAt) payload.scheduledAt = scheduledAt;

  const parsedTemplateId = parsePositiveListId(data?.templateId);
  if (parsedTemplateId) {
    payload.templateId = parsedTemplateId;
  } else {
    payload.htmlContent = buildDiffusionCampaignHtml({
      groupName: senderInfo.senderName,
      bodyText: data?.bodyText || "",
      videoUrl: data?.videoUrl || "",
      vitrineUrl: data?.vitrineUrl || "",
      brochureUrl: data?.brochureUrl || "",
      primaryCtaLabel: data?.primaryCtaLabel || undefined,
      brochureCtaLabel: data?.brochureCtaLabel || undefined,
      replyToEmail: senderInfo.replyTo,
      phone: data?.phone || assocData?.publicTheme?.publicContactPhone || assocData?.telephone || ""
    });
  }
  return payload;
}

/** Récupère le statut de jusqu'à 30 campagnes Brevo en parallèle borné (concurrence <= 5). */
async function fetchBrevoCampaignStatuses(apiKey, rawCampaignIds = [], fetchFn = fetch) {
  if (!Array.isArray(rawCampaignIds) || rawCampaignIds.length === 0) {
    throw new HttpsError("invalid-argument", "La liste campaignIds doit contenir au moins un identifiant.");
  }
  const uniqueIds = Array.from(
    new Set(rawCampaignIds.map((id) => parsePositiveListId(id)).filter(Boolean))
  );
  if (uniqueIds.length === 0) {
    throw new HttpsError("invalid-argument", "Aucun identifiant de campagne Brevo numérique valide.");
  }
  if (uniqueIds.length > MAX_STATUS_BATCH) {
    throw new HttpsError("invalid-argument", `Maximum ${MAX_STATUS_BATCH} identifiants de campagne par requête.`);
  }

  const headers = { accept: "application/json", "api-key": apiKey };
  const statuses = {};

  for (let i = 0; i < uniqueIds.length; i += STATUS_CONCURRENCY) {
    const chunk = uniqueIds.slice(i, i + STATUS_CONCURRENCY);
    await Promise.all(chunk.map(async (campaignId) => {
      try {
        const res = await fetchFn(`https://api.brevo.com/v3/emailCampaigns/${campaignId}`, {
          method: "GET",
          headers
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok) {
          statuses[String(campaignId)] = {
            status: String(body?.status || "unknown").toLowerCase(),
            scheduledAt: String(body?.scheduledAt || ""),
            sentDate: String(body?.sentDate || "")
          };
        } else {
          statuses[String(campaignId)] = {
            status: res.status === 404 ? "not_found" : "error",
            scheduledAt: "",
            sentDate: "",
            error: String(body?.message || `HTTP ${res.status}`)
          };
        }
      } catch (err) {
        statuses[String(campaignId)] = {
          status: "error",
          scheduledAt: "",
          sentDate: "",
          error: err?.message || "Erreur réseau"
        };
      }
    }));
  }

  return { ok: true, statuses };
}

module.exports = {
  MIN_FUTURE_LEAD_MS,
  MAX_STATUS_BATCH,
  STATUS_CONCURRENCY,
  validateFutureScheduledAt,
  buildBrevoCampaignPayload,
  fetchBrevoCampaignStatuses
};
