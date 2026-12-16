/**
 * Validation et persistance serveur partagée pour la liste de contrôle
 * du « Guide de Mise en Route » (`save_setup_guide_progress`).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const {
  CONFIG_SECTIONS,
  isExecutiveConfigSupervisor,
  hasActiveConfigGroupContext,
  canManageConfigSection,
  loadTargetAssociation,
  normalizeToken
} = require("./associationConfigPolicyHelper");

const ALLOWED_SETUP_GUIDE_CHECK_IDS = Object.freeze([
  "carte-modules", "carte-vitrine",
  "id-legal", "id-signatures-rib", "id-agenda-lieux",
  "eleves-danse-pupitres", "eleves-profil-fields", "eleves-parcours-test",
  "media-cloud-drive", "media-emails-brevo",
  "perm-badges-create", "perm-matrix-test"
]);

const ALLOWED_ID_SET = new Set(ALLOWED_SETUP_GUIDE_CHECK_IDS);

/** Valide et nettoie les identifiants cochés du Guide (liste fermée, max 12 entrées uniques). */
function sanitizeSetupGuideProgressPayload(rawPayload, uid) {
  const rawList = Array.isArray(rawPayload?.checkedIds) ? rawPayload.checkedIds : [];
  const uniqueIds = new Set();

  for (const item of rawList) {
    if (typeof item !== "string") continue;
    const cleanId = item.trim();
    if (ALLOWED_ID_SET.has(cleanId)) uniqueIds.add(cleanId);
    if (uniqueIds.size >= ALLOWED_SETUP_GUIDE_CHECK_IDS.length) break;
  }

  return {
    checkedIds: Array.from(uniqueIds),
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: String(uid || "")
  };
}

/** Vérifie si l'appelant dispose d'un droit d'accès sur `config-badges` dans la matrice. */
function canAccessConfigBadges(callerData, assocData) {
  const rules = assocData?.permissionsMatrice?.["config-badges"];
  if (!Array.isArray(rules) || rules.length === 0) return false;
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocData?.tagsDisponibles || assocData?.tags || []);
  const allowedTags = rules
    .map((tag) => normalizeToken(typeof tag === "string" ? tag : (tag?.id || tag?.nomF || tag?.nomM)))
    .filter(Boolean);
  return allowedTags.includes("all") || allowedTags.some((t) => callerTags.includes(t));
}

/** Exécute l'action `save_setup_guide_progress` sur `associations/{assocId}`. */
async function executeSaveSetupGuideProgress({ db, payload, callerData, callerUid }) {
  const { targetGroupId, assocId, assocData } = await loadTargetAssociation(
    db,
    payload.assocId || payload.groupId,
    callerData
  );
  if (!hasActiveConfigGroupContext(callerData, targetGroupId)) {
    throw new HttpsError("permission-denied", "Accès hors association active refusé.");
  }

  const isAllowed =
    isExecutiveConfigSupervisor(callerData, assocData) ||
    Array.from(CONFIG_SECTIONS).some((section) =>
      canManageConfigSection({ callerData, assocData, targetGroupId, section })
    ) ||
    canAccessConfigBadges(callerData, assocData);

  if (!isAllowed) {
    throw new HttpsError("permission-denied", "Droits de Configuration requis pour enregistrer le guide.");
  }

  const cleanProgress = sanitizeSetupGuideProgressPayload(payload.setupGuideProgress || payload, callerUid);
  await db.collection("associations").doc(assocId).set({ setupGuideProgress: cleanProgress }, { merge: true });
  return { ok: true, groupId: assocId, checkedIds: cleanProgress.checkedIds };
}

module.exports = {
  ALLOWED_SETUP_GUIDE_CHECK_IDS,
  sanitizeSetupGuideProgressPayload,
  executeSaveSetupGuideProgress
};
