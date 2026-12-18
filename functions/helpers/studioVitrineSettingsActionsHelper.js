/**
 * Actions serveur RBAC du Lot 8.1 pour la configuration Studio et Vitrine Admin
 * sur `associations/{groupId}` avec listes blanches strictes de champs.
 * Tout champ hors liste blanche lève `permission-denied`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const {
  canManageStudioSettings,
  canManageVitrineSettings,
  loadTargetAssociation
} = require("./commsStudioVitrinePolicyHelper");

const STUDIO_ALLOWED_ASSOC_FIELDS = new Set([
  "studioValidationConfig",
  "studioLexiqueConfig",
  "studioSocialTags",
  "studioLexique",
  "studioMentions",
  "videoALaUne",
  "youtubePlaylists",
  "emailSenderName",
  "emailReplyTo",
  "emailDeliveryMode",
  "emailConnectionType",
  "emailApiProvider",
  "smtpHost",
  "smtpPort",
  "smtpUser",
  "smtpSecure",
  "customEmailDomain",
  "brevoDiffusionListId",
  "lienDepotForum",
  "consignesDepotForum",
  "defaultDropUrl",
  "hasFramaspaceApi",
  "lienGoogleFormRecoltePhotos",
  "lienRecoltePhotosExternes"
]);

const STUDIO_ALLOWED_CREDENTIALS_FIELDS = new Set([
  "emailProviderApiKey",
  "brevoApiKey",
  "brevoListId",
  "brevoDiffusionListId",
  "smtpPassword",
  "framaspaceUrl",
  "framaspaceUsername",
  "framaspaceAppPassword",
  "youtubeApiKey"
]);

const VITRINE_ALLOWED_ASSOC_FIELDS = new Set([
  "publicTheme",
  "seoTitle",
  "seoDescription",
  "customDomains",
  "branding",
  "combinedLogoUrl",
  "combinedLogoMaskableUrl",
  "nom",
  "emailContact",
  "telephone",
  "ville",
  "adresse"
]);

/** Valide qu'un patch objet ne contient exclusivement que des clés autorisées. */
function assertWhitelistedFields(patch, allowedSet, scopeLabel) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    throw new HttpsError("invalid-argument", `Charge utile ${scopeLabel} invalide.`);
  }
  const keys = Object.keys(patch);
  if (keys.length === 0) {
    throw new HttpsError("invalid-argument", `Aucun champ à enregistrer pour ${scopeLabel}.`);
  }
  for (const key of keys) {
    if (!allowedSet.has(key)) {
      throw new HttpsError("permission-denied", `Champ interdit hors liste blanche ${scopeLabel} : ${key}`);
    }
  }
  return patch;
}

/** Nettoie `publicTheme` en retirant systématiquement toute clé API Brevo secrète. */
function sanitizePublicThemeForAssocDoc(rawTheme) {
  if (!rawTheme || typeof rawTheme !== "object" || Array.isArray(rawTheme)) return rawTheme;
  const copy = { ...rawTheme };
  delete copy.brevoApiKey;
  return copy;
}

/** Enregistre la configuration Studio (lexique, tags, mentions, vidéo à la une, comm' Brevo/SMTP). */
async function executeSaveStudioSettings({ db, payload, callerData }) {
  const { targetGroupId, assocId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  if (!canManageStudioSettings({ callerData, assocData, targetGroupId })) {
    throw new HttpsError("permission-denied", "Droits du Pôle Studio requis.");
  }

  const assocPatch = payload.assocPatch && typeof payload.assocPatch === "object" ? payload.assocPatch : null;
  const credentialsPatch = payload.credentialsPatch && typeof payload.credentialsPatch === "object"
    ? payload.credentialsPatch
    : null;

  if (!assocPatch && !credentialsPatch) {
    throw new HttpsError("invalid-argument", "Aucune modification Studio fournie.");
  }

  if (assocPatch) {
    assertWhitelistedFields(assocPatch, STUDIO_ALLOWED_ASSOC_FIELDS, "Studio");
    const safePatch = { ...assocPatch };
    if ("youtubePlaylists" in safePatch) {
      safePatch.youtubeApiKey = FieldValue.delete();
    }
    await db.collection("associations").doc(assocId).set(safePatch, { merge: true });
  }

  if (credentialsPatch) {
    assertWhitelistedFields(credentialsPatch, STUDIO_ALLOWED_CREDENTIALS_FIELDS, "Studio credentials");
    await db.collection("associations").doc(assocId)
      .collection("private_settings").doc("credentials")
      .set(credentialsPatch, { merge: true });
  }

  return { ok: true, scope: "studio", groupId: assocId };
}

/** Enregistre la configuration Vitrine Admin (`publicTheme`, SEO, domaines, branding public). */
async function executeSaveVitrineSettings({ db, payload, callerData }) {
  const { targetGroupId, assocId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  if (!canManageVitrineSettings({ callerData, assocData, targetGroupId })) {
    throw new HttpsError("permission-denied", "Droits d'administration Vitrine requis.");
  }

  const assocPatch = assertWhitelistedFields(payload.assocPatch, VITRINE_ALLOWED_ASSOC_FIELDS, "Vitrine");
  const safePatch = { ...assocPatch };
  if (safePatch.publicTheme && typeof safePatch.publicTheme === "object") {
    safePatch.publicTheme = sanitizePublicThemeForAssocDoc(safePatch.publicTheme);
  }

  await db.collection("associations").doc(assocId).set(safePatch, { merge: true });

  if (payload.credentialsPatch && typeof payload.credentialsPatch === "object") {
    assertWhitelistedFields(payload.credentialsPatch, new Set(["brevoApiKey", "brevoListId"]), "Vitrine Brevo");
    await db.collection("associations").doc(assocId)
      .collection("private_settings").doc("credentials")
      .set(payload.credentialsPatch, { merge: true });
  }

  return { ok: true, scope: "vitrine", groupId: assocId };
}

module.exports = {
  STUDIO_ALLOWED_ASSOC_FIELDS,
  STUDIO_ALLOWED_CREDENTIALS_FIELDS,
  VITRINE_ALLOWED_ASSOC_FIELDS,
  assertWhitelistedFields,
  executeSaveStudioSettings,
  executeSaveVitrineSettings
};
