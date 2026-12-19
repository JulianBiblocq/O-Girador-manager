/**
 * Primitives HTTP Brevo v3 pour l'analyse des campagnes suivies (`GET /v3/emailCampaigns/{id}`)
 * avec extraction robuste de `globalStats` / `campaignStats` et tolérance HTTP 404.
 */

const { fetchBrevoBlacklistedEmails } = require("./diffusionBrevoBlacklistHelper");

const MAX_CAMPAIGNS_SYNC = 30;
const CAMPAIGN_CONCURRENCY = 5;

const EMPTY_TOTALS = Object.freeze({
  campaignsCount: 0,
  totalSent: 0,
  totalDelivered: 0,
  totalUniqueOpens: 0,
  totalUniqueClicks: 0,
  totalHardBounces: 0,
  totalSoftBounces: 0,
  totalUnsubscribes: 0,
  totalSpam: 0
});

function toNonNegInt(val) {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

function parsePositiveId(raw) {
  const num = Number(String(raw ?? "").trim());
  return Number.isInteger(num) && num > 0 ? num : null;
}

function pickStatsFields(src = {}) {
  return {
    sent: toNonNegInt(src.sent),
    delivered: toNonNegInt(src.delivered),
    uniqueOpens: toNonNegInt(src.uniqueViews ?? src.uniqueOpens ?? src.viewed),
    uniqueClicks: toNonNegInt(src.uniqueClicks ?? src.clickers),
    hardBounces: toNonNegInt(src.hardBounces),
    softBounces: toNonNegInt(src.softBounces),
    unsubscriptions: toNonNegInt(src.unsubscriptions),
    complaints: toNonNegInt(src.complaints ?? src.spamReports)
  };
}

/** Extrait les statistiques agrégées d'une campagne Brevo (`globalStats` ou `campaignStats`). */
function extractCampaignStats(body = {}) {
  const statsRoot = body?.statistics || {};
  if (statsRoot.globalStats && typeof statsRoot.globalStats === "object") {
    return pickStatsFields(statsRoot.globalStats);
  }
  const rows = Array.isArray(statsRoot.campaignStats) ? statsRoot.campaignStats : [];
  const base = pickStatsFields({});
  for (const row of rows) {
    const part = pickStatsFields(row || {});
    for (const key of Object.keys(base)) base[key] += part[key];
  }
  return base;
}

/** Récupère statut + statistiques d'au plus 30 campagnes Brevo (concurrence <= 5, tolère 404). */
async function fetchCampaignReportsBatch(apiKey, rawCampaignIds = [], fetchFn = fetch) {
  const uniqueIds = Array.from(new Set(rawCampaignIds.map(parsePositiveId).filter(Boolean))).slice(0, MAX_CAMPAIGNS_SYNC);
  const headers = { accept: "application/json", "api-key": apiKey };
  const reportsById = {};
  const totals = { ...EMPTY_TOTALS };

  for (let i = 0; i < uniqueIds.length; i += CAMPAIGN_CONCURRENCY) {
    const chunk = uniqueIds.slice(i, i + CAMPAIGN_CONCURRENCY);
    await Promise.all(chunk.map(async (campaignId) => {
      try {
        const res = await fetchFn(`https://api.brevo.com/v3/emailCampaigns/${campaignId}`, { method: "GET", headers });
        const body = await res.json().catch(() => ({}));
        if (res.status === 404) {
          reportsById[String(campaignId)] = { status: "not_found", sentDate: "", scheduledAt: "", stats: null };
          return;
        }
        if (!res.ok) {
          reportsById[String(campaignId)] = { status: "error", sentDate: "", scheduledAt: "", stats: null, error: body?.message || `HTTP ${res.status}` };
          return;
        }
        const stats = extractCampaignStats(body);
        const status = String(body?.status || "unknown").toLowerCase();
        reportsById[String(campaignId)] = {
          status,
          sentDate: String(body?.sentDate || ""),
          scheduledAt: String(body?.scheduledAt || ""),
          stats
        };
        if (status === "sent") {
          totals.campaignsCount += 1;
          totals.totalSent += stats.sent;
          totals.totalDelivered += stats.delivered;
          totals.totalUniqueOpens += stats.uniqueOpens;
          totals.totalUniqueClicks += stats.uniqueClicks;
          totals.totalHardBounces += stats.hardBounces;
          totals.totalSoftBounces += stats.softBounces;
          totals.totalUnsubscribes += stats.unsubscriptions;
          totals.totalSpam += stats.complaints;
        }
      } catch (err) {
        reportsById[String(campaignId)] = { status: "error", sentDate: "", scheduledAt: "", stats: null, error: err?.message || "Erreur réseau" };
      }
    }));
  }

  return { reportsById, totals };
}

module.exports = {
  MAX_CAMPAIGNS_SYNC,
  EMPTY_TOTALS,
  extractCampaignStats,
  fetchCampaignReportsBatch,
  fetchBrevoBlacklistedEmails
};
