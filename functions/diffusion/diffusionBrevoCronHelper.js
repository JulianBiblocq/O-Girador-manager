/**
 * Orchestrateur quotidien planifié (`cronSyncDiffusionBrevo` — 07:30 Europe/Paris) :
 * parcourt les associations actives (< 60 jours d'activité Diffusion) disposant de leur
 * propre clé Brevo `xkeysib-` et `diffusionAutoSyncBrevoEnabled !== false`, en isolation `try/catch`.
 */

const { onSchedule } = require("firebase-functions/v2/scheduler");
const { getFirestore } = require("firebase-admin/firestore");
const { getAssociationOwnBrevoCredentials } = require("../helpers/newsletterBrevoSyncHelper");
const { syncAssociationDiffusionBrevo } = require("./diffusionBrevoReportSync");

const RECENT_ACTIVITY_DAYS = 60;

/** Vérifie si l'association a eu une activité Diffusion dans les 60 derniers jours. */
function hasRecentDiffusionActivity(assocData = {}, contactDocs = [], nowMs = Date.now()) {
  if (!Array.isArray(contactDocs) || contactDocs.length === 0) return false;
  const cutoffMs = nowMs - RECENT_ACTIVITY_DAYS * 86400 * 1000;
  const lastSyncMs = Date.parse(String(assocData?.diffusionBrevoSummary?.lastSyncAt || ""));
  if (Number.isFinite(lastSyncMs) && lastSyncMs >= cutoffMs) return true;
  return contactDocs.some((snap) => {
    const c = snap.data() || {};
    if (c.envoi_programme_statut === "programme_brevo" || c.envoi_programme_statut === "brouillon_brevo") return true;
    const updatedMs = c.updatedAt?.toMillis
      ? c.updatedAt.toMillis()
      : Date.parse(String(c.date_dernier_contact || c.envoi_programme_date || ""));
    return Number.isFinite(updatedMs) && updatedMs >= cutoffMs;
  });
}

/** Exécution quotidienne multi-tenant avec isolation stricte par association. */
async function runDailyDiffusionBrevoCron({ db, fetchFn = fetch, nowMs = Date.now() }) {
  const nowIso = new Date(nowMs).toISOString();
  const assocSnap = await db.collection("associations").get();
  let processed = 0;
  let skipped = 0;
  let errors = 0;

  for (const docSnap of assocSnap.docs || []) {
    const groupId = docSnap.id;
    const assocData = docSnap.data() || {};
    if (assocData.diffusionAutoSyncBrevoEnabled === false) {
      skipped += 1;
      continue;
    }
    try {
      const creds = await getAssociationOwnBrevoCredentials(db, groupId);
      if (!creds.apiKey) {
        skipped += 1;
        continue;
      }
      const contactsSnap = await docSnap.ref.collection("contacts_diffusion").get();
      const contactDocs = contactsSnap.docs || [];
      if (!hasRecentDiffusionActivity(assocData, contactDocs, nowMs)) {
        skipped += 1;
        continue;
      }
      await syncAssociationDiffusionBrevo({
        db,
        groupId,
        apiKey: creds.apiKey,
        assocData,
        contactDocs,
        fetchFn,
        nowIso
      });
      processed += 1;
    } catch (err) {
      errors += 1;
      console.error(`cronSyncDiffusionBrevo - Erreur sur ${groupId} :`, err?.message || err);
      await docSnap.ref.set(
        {
          diffusionBrevoSummary: {
            ...(assocData.diffusionBrevoSummary || {}),
            lastError: String(err?.message || err).slice(0, 200)
          }
        },
        { merge: true }
      ).catch(() => {});
    }
  }

  return { processed, skipped, errors, ranAt: nowIso };
}

/** Fabrique la Cloud Function planifiée Gen 2 `cronSyncDiffusionBrevo` (07:30 Europe/Paris). */
function createCronSyncDiffusionBrevo() {
  return onSchedule(
    {
      schedule: "30 7 * * *",
      timeZone: "Europe/Paris",
      memory: "512MiB",
      timeoutSeconds: 300
    },
    async (_event) => {
      const summary = await runDailyDiffusionBrevoCron({ db: getFirestore() });
      console.log("cronSyncDiffusionBrevo - Bilan quotidien :", summary);
      return summary;
    }
  );
}

module.exports = {
  RECENT_ACTIVITY_DAYS,
  hasRecentDiffusionActivity,
  runDailyDiffusionBrevoCron,
  createCronSyncDiffusionBrevo
};
