/**
 * Action serveur `save_studio_validation_config` :
 * enregistre `studioValidationConfig` sur `associations/{groupId}`,
 * synchronise `permissionsMatrice['studio-social']` et ouvre le salon Porte-Voix cible.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { loadTargetAssociation, assertSameGroupDoc } = require("./commsStudioVitrinePolicyHelper");
const {
  normalizeStudioValidationConfig,
  canCallerManageValidationConfig
} = require("./studioValidationPolicyHelper");
const { mergeReviewerTagsIntoChannel } = require("./studioValidationChannelHelper");

/** Enregistre la configuration du circuit de validation Studio Social. */
async function executeSaveStudioValidationConfig({ db, payload, callerData, isSystemAdmin }) {
  const { targetGroupId, assocId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  if (!canCallerManageValidationConfig({ callerData, assocData, targetGroupId })) {
    throw new HttpsError("permission-denied", "Droits de configuration du circuit Studio requis.");
  }

  const rawCfg = payload.studioValidationConfig && typeof payload.studioValidationConfig === "object"
    ? payload.studioValidationConfig
    : payload;
  const normalized = normalizeStudioValidationConfig({
    ...assocData,
    studioValidationConfig: rawCfg
  });

  const assocUpdates = { studioValidationConfig: normalized };
  if (normalized.reviewerTags.length > 0) {
    const currentMatrice = assocData.permissionsMatrice && typeof assocData.permissionsMatrice === "object"
      ? assocData.permissionsMatrice
      : {};
    assocUpdates.permissionsMatrice = {
      ...currentMatrice,
      "studio-social": normalized.reviewerTags
    };
  }
  await db.collection("associations").doc(assocId).set(assocUpdates, { merge: true });

  if (normalized.channelId && normalized.reviewerTags.length > 0) {
    const chanSnap = await db.collection("forum_channels").doc(normalized.channelId).get();
    if (chanSnap.exists) {
      const chanData = chanSnap.data() || {};
      assertSameGroupDoc(chanData, targetGroupId, isSystemAdmin, "salon Porte-Voix");
      await mergeReviewerTagsIntoChannel({
        db,
        channelId: chanSnap.id,
        channelData: chanData,
        reviewerTags: normalized.reviewerTags
      });
    }
  }

  return { ok: true, groupId: assocId, studioValidationConfig: normalized };
}

module.exports = { executeSaveStudioValidationConfig };
