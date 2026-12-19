/**
 * Helper pur CJS de promotion idempotente sur `status === 'sent'` et réinitialisation `404`
 * (jumeau serveur de `src/utils/diffusionSentPromotionUtils.js`, zéro import depuis `../src/`).
 */

const {
  normalizeDiffusionAutomationSettings,
  addDelayToDate
} = require("./diffusionFollowUpCalc");

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})/;
const VALID_STATUSES = new Set(["non_contacte", "contact_1", "relance_2", "interesse_n1"]);

function normalizeStatus(raw) {
  const clean = String(raw || "").trim().toLowerCase();
  return VALID_STATUSES.has(clean) ? clean : "non_contacte";
}

/** Patch idempotent lors de la confirmation `status === 'sent'` d'une campagne Brevo. */
function resolveContactPromotionOnSent(
  contact = {},
  { campaignId = "", sentDateIso = "", assocSettings = {} } = {}
) {
  const cid = String(campaignId || contact?.envoi_programme_campagne_id || "").trim();
  const promotedId = String(contact?.envoi_programme_promu_id || "").trim();
  const sameAlreadySent = contact?.envoi_programme_statut === "envoye"
    && (!cid || String(contact?.envoi_programme_campagne_id || "").trim() === cid);

  if ((cid && promotedId === cid) || sameAlreadySent) {
    return { alreadyPromoted: true, patch: null };
  }

  const settings = normalizeDiffusionAutomationSettings(assocSettings);
  const current = normalizeStatus(contact?.statut_prospection);
  const model = String(contact?.envoi_programme_modele || "").trim().toLowerCase();
  const parsedDate = String(sentDateIso || "").trim().slice(0, 10);
  const sentYmd = YMD_RE.test(parsedDate) ? parsedDate : new Date().toISOString().slice(0, 10);

  let nextStatus = current;
  if (model === "relance_2") {
    nextStatus = current === "interesse_n1" ? "interesse_n1" : "relance_2";
  } else if (current === "non_contacte") {
    nextStatus = "contact_1";
  }

  const patch = {
    envoi_programme_statut: "envoye",
    envoi_programme_promu_id: cid,
    statut_prospection: nextStatus,
    date_dernier_contact: sentYmd
  };

  if (model === "relance_2" || nextStatus === "relance_2") {
    patch.date_prochaine_relance = "";
    return { alreadyPromoted: false, patch };
  }

  if (nextStatus === "contact_1" && (model === "contact_1" || current === "non_contacte")) {
    const rawOverride = contact?.relance_delai_jours;
    const isDisabled = rawOverride === 0 || rawOverride === "0";
    if (!isDisabled) {
      const hasOverride = rawOverride !== null && rawOverride !== undefined && rawOverride !== "" && Number(rawOverride) >= 1;
      if (hasOverride || settings.diffusionFollowUpEnabled) {
        const delayDays = hasOverride ? Number(rawOverride) : settings.diffusionFollowUpDelayDays;
        const dayMode = contact?.relance_mode_jours || settings.diffusionFollowUpDayMode;
        patch.date_prochaine_relance = addDelayToDate(sentYmd, delayDays, dayMode);
      }
    }
  }

  return { alreadyPromoted: false, patch };
}

/** Patch propre de réinitialisation lorsqu'une campagne suivie renvoie HTTP 404 chez Brevo. */
function resolveContactResetOnCampaign404() {
  return {
    envoi_programme_statut: "none",
    envoi_programme_date: "",
    envoi_programme_campagne_id: "",
    envoi_programme_modele: "",
    envoi_programme_lot: ""
  };
}

module.exports = {
  resolveContactPromotionOnSent,
  resolveContactResetOnCampaign404
};
