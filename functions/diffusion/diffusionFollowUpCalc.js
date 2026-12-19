/**
 * Helper pur CJS autonome de calcul de délai de relance et normalisation des réglages
 * (jumeau strict de `src/utils/diffusionFollowUpUtils.js`, zéro import depuis `../src/`).
 */

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})/;

const DEFAULT_DIFFUSION_AUTOMATION_SETTINGS = Object.freeze({
  diffusionFollowUpEnabled: true,
  diffusionFollowUpDelayDays: 20,
  diffusionFollowUpDayMode: "business",
  diffusionFollowUpTemplateId: "",
  diffusionAutoSyncBrevoEnabled: true,
  diffusionDailyQuotaWarnThreshold: 200
});

/** Normalise et borne les réglages d'automatisation Diffusion de l'association. */
function normalizeDiffusionAutomationSettings(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const rawDelay = Number(src.diffusionFollowUpDelayDays);
  const delayDays = Number.isFinite(rawDelay)
    ? Math.min(180, Math.max(1, Math.round(rawDelay)))
    : DEFAULT_DIFFUSION_AUTOMATION_SETTINGS.diffusionFollowUpDelayDays;
  const rawMode = String(src.diffusionFollowUpDayMode || "").trim().toLowerCase();
  const dayMode = rawMode === "calendar" ? "calendar" : "business";
  const rawQuota = Number(src.diffusionDailyQuotaWarnThreshold);
  const dailyQuota = Number.isFinite(rawQuota)
    ? Math.min(2000, Math.max(10, Math.round(rawQuota)))
    : DEFAULT_DIFFUSION_AUTOMATION_SETTINGS.diffusionDailyQuotaWarnThreshold;
  return {
    diffusionFollowUpEnabled: src.diffusionFollowUpEnabled !== false,
    diffusionFollowUpDelayDays: delayDays,
    diffusionFollowUpDayMode: dayMode,
    diffusionFollowUpTemplateId: String(src.diffusionFollowUpTemplateId ?? "").trim(),
    diffusionAutoSyncBrevoEnabled: src.diffusionAutoSyncBrevoEnabled !== false,
    diffusionDailyQuotaWarnThreshold: dailyQuota
  };
}

/** Ajoute `delayDays` (`[1, 180]`) en jours ouvrables ou calendaires (UTC pur, sans dérive TZ). */
function addDelayToDate(baseDateIso, delayDays = 20, dayMode = "business") {
  const match = String(baseDateIso || "").trim().match(YMD_RE);
  if (!match) return "";
  const safeDays = Math.min(180, Math.max(1, Math.round(Number(delayDays) || 20)));
  const mode = String(dayMode || "business").trim().toLowerCase() === "calendar" ? "calendar" : "business";
  const cursor = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(cursor.getTime())) return "";
  if (mode === "calendar") {
    cursor.setUTCDate(cursor.getUTCDate() + safeDays);
  } else {
    let added = 0;
    while (added < safeDays) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      const day = cursor.getUTCDay();
      if (day !== 0 && day !== 6) added++;
    }
  }
  const yyyy = cursor.getUTCFullYear();
  const mm = String(cursor.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(cursor.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

module.exports = {
  DEFAULT_DIFFUSION_AUTOMATION_SETTINGS,
  normalizeDiffusionAutomationSettings,
  addDelayToDate
};
