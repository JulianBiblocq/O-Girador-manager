/**
 * Orchestrateur serveur de synchronisation Brevo Diffusion par association :
 * - Promotion idempotente des campagnes passées à `sent` et nettoyage propre des `404` ;
 * - Blocage auto des désinscrits / rebonds durs / spam sans écraser `'manual'` ;
 * - Découpage strict des `WriteBatch` Firestore par lots <= 400 et synthèse `diffusionBrevoSummary`.
 */

const { FieldValue } = require("firebase-admin/firestore");
const {
  resolveContactPromotionOnSent,
  resolveContactResetOnCampaign404
} = require("./diffusionSentPromotionHelper");
const {
  MAX_CAMPAIGNS_SYNC,
  EMPTY_TOTALS,
  fetchCampaignReportsBatch,
  fetchBrevoBlacklistedEmails
} = require("./diffusionBrevoAnalyticsHelper");

const MAX_BATCH_OPS = 400;
const AUTO_BLOCK_REASONS = new Set(["unsubscribed", "hard_bounce", "spam"]);

/** Applique une liste de mises à jour `{ ref, patch }` par paquets WriteBatch <= 400. */
async function commitFirestoreUpdatesInChunks(db, updates = [], chunkSize = MAX_BATCH_OPS) {
  const safeSize = Math.min(MAX_BATCH_OPS, Math.max(1, Number(chunkSize) || MAX_BATCH_OPS));
  let batchesCommitted = 0;
  for (let i = 0; i < updates.length; i += safeSize) {
    const batch = db.batch();
    updates.slice(i, i + safeSize).forEach(({ ref, patch }) => {
      batch.update(ref, patch);
    });
    await batch.commit();
    batchesCommitted += 1;
  }
  return batchesCommitted;
}

function collectTrackedCampaignIds(contactDocs = []) {
  const entries = [];
  for (const snap of contactDocs) {
    const c = snap.data() || {};
    const cid = String(c.envoi_programme_campagne_id || "").trim();
    if (!cid) continue;
    const isPending = c.envoi_programme_statut === "programme_brevo" || c.envoi_programme_statut === "brouillon_brevo";
    const sortKey = String(c.envoi_programme_date || c.date_dernier_contact || "");
    entries.push({ cid, isPending, sortKey });
  }
  entries.sort((a, b) => (b.isPending ? 1 : 0) - (a.isPending ? 1 : 0) || b.sortKey.localeCompare(a.sortKey));
  const seen = new Set();
  const ordered = [];
  for (const item of entries) {
    if (seen.has(item.cid)) continue;
    seen.add(item.cid);
    ordered.push(item.cid);
    if (ordered.length >= MAX_CAMPAIGNS_SYNC) break;
  }
  return ordered;
}

function computeModifiedSinceIso(lastSyncAt) {
  const parsed = Date.parse(String(lastSyncAt || ""));
  return Number.isFinite(parsed) ? new Date(parsed - 3600 * 1000).toISOString() : "";
}

/** Synchronise campagnes, stats et blocages Brevo d'une association donnée. */
async function syncAssociationDiffusionBrevo({
  db,
  groupId,
  apiKey,
  assocData = null,
  contactDocs = null,
  fetchFn = fetch,
  nowIso = new Date().toISOString()
}) {
  const assocRef = db.collection("associations").doc(groupId);
  const currentAssoc = assocData || ((await assocRef.get()).data() || {});
  const docs = contactDocs || ((await assocRef.collection("contacts_diffusion").get()).docs || []);

  const trackedIds = collectTrackedCampaignIds(docs);
  const { reportsById, totals } = trackedIds.length > 0
    ? await fetchCampaignReportsBatch(apiKey, trackedIds, fetchFn)
    : { reportsById: {}, totals: { ...EMPTY_TOTALS } };

  const modifiedSinceIso = computeModifiedSinceIso(currentAssoc?.diffusionBrevoSummary?.lastSyncAt);
  const { blockedByEmail } = await fetchBrevoBlacklistedEmails(apiKey, { modifiedSinceIso, fetchFn });

  const updates = [];
  let promotedCount = 0;
  let reset404Count = 0;
  let autoBlockedNewly = 0;
  let totalAutoBlocked = 0;

  for (const snap of docs) {
    const c = snap.data() || {};
    const patch = {};
    const cid = String(c.envoi_programme_campagne_id || "").trim();
    const isPending = c.envoi_programme_statut === "programme_brevo" || c.envoi_programme_statut === "brouillon_brevo";
    const report = cid ? reportsById[cid] : null;

    if (report?.status === "sent") {
      const promo = resolveContactPromotionOnSent(c, { campaignId: cid, sentDateIso: report.sentDate, assocSettings: currentAssoc });
      if (!promo.alreadyPromoted && promo.patch) {
        Object.assign(patch, promo.patch);
        promotedCount += 1;
      }
    } else if (report?.status === "not_found" && isPending) {
      Object.assign(patch, resolveContactResetOnCampaign404());
      reset404Count += 1;
    }

    const emailKey = String(c.email || "").trim().toLowerCase();
    const blockReason = emailKey ? blockedByEmail.get(emailKey) : null;
    if (blockReason) {
      const targetReason = c.brevo_raison_blocage === "manual" ? "manual" : blockReason;
      const needsBlock = c.ne_pas_relancer !== true
        || c.brevo_dernier_statut_envoi !== blockReason
        || c.brevo_raison_blocage !== targetReason
        || isPending;
      if (needsBlock) {
        patch.ne_pas_relancer = true;
        patch.brevo_dernier_statut_envoi = blockReason;
        patch.brevo_raison_blocage = targetReason;
        patch.brevo_stats_maj_at = nowIso;
        if (isPending) Object.assign(patch, resolveContactResetOnCampaign404());
        if (c.ne_pas_relancer !== true) autoBlockedNewly += 1;
      }
    }

    const effectiveReason = patch.brevo_raison_blocage ?? c.brevo_raison_blocage;
    if ((patch.ne_pas_relancer ?? c.ne_pas_relancer) === true && AUTO_BLOCK_REASONS.has(effectiveReason)) {
      totalAutoBlocked += 1;
    }

    if (Object.keys(patch).length > 0) {
      updates.push({ ref: snap.ref, patch: { ...patch, updatedAt: FieldValue.serverTimestamp() } });
    }
  }

  const batchesCommitted = await commitFirestoreUpdatesInChunks(db, updates, MAX_BATCH_OPS);
  const summary = { lastSyncAt: nowIso, ...totals, totalAutoBlocked, lastError: "" };
  await assocRef.set({ diffusionBrevoSummary: summary }, { merge: true });

  return {
    ok: true,
    groupId,
    updatedContacts: updates.length,
    batchesCommitted,
    promotedCount,
    reset404Count,
    autoBlockedNewly,
    summary
  };
}

module.exports = {
  MAX_BATCH_OPS,
  commitFirestoreUpdatesInChunks,
  syncAssociationDiffusionBrevo
};
