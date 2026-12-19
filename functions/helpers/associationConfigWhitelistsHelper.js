/**
 * Listes blanches strictes par section de Configuration (`config-*`) et migration
 * cloisonnée des catégories de niveau sur `users/{uid}` du même `groupId` (Lot 9.1).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { normalizeGroupId } = require("./associationConfigPolicyHelper");

const SECTION_ALLOWED_FIELDS = {
  "config-identity": new Set([
    "nom", "shortName", "associationRules", "structureJuridique", "siret", "rna",
    "adresseSiegeSocial", "adresse", "mentionTVA", "ribIban", "iban", "titulaireCompte",
    "bic", "email", "emailOfficiel", "telephone", "phone", "clauseSpecifique",
    "legalClause", "licenceSpectacle", "representantLegalNom", "representantLegalFonction",
    "bureauMembres", "directionArtistique",
    "afficherMestriaPV", "currency", "devise", "defaultLanguage"
  ]),
  "config-profile": new Set([
    "hasDanceSection", "sections", "universeId", "fieldsConfig", "dynamicProfileFields",
    "customCategories", "instrumentsDisponibles", "linkedInstruments", "pupitreSpecialties",
    "pupitresColors", "saisonDebutMois", "exerciceDebutMois", "nomenclature",
    "nomenclatureAbbr", "nomenclaturePreset", "majoriteFeminine", "majorityFemale",
    "demanderDroitImage", "demanderAttestationSante", "droitImageDocUrl", "aptitudeMedicaleDocUrl"
  ]),
  "config-agenda": new Set([
    "lieuxImportants", "defaultLocationsByEventType", "eventTypes", "eventTypeConfigs",
    "agendaRequireInstrument", "agendaEnableMaybeStatus", "agendaEnableStageLayout",
    "agendaEnableRevisionProgram", "agendaEnableCarpool", "agendaEnableFinance",
    "agendaEnableInscriptions", "agendaEnableVolunteerShifts", "workshopPollOtherPupitresPolicy",
    "adresseLocal", "pointRassemblementDefaut", "defaultDepartureLocation",
    "enableCarpoolReimbursement", "reimbursementRule", "indemniteKilometrique",
    "tagNotificationCommentairesEvenement", "lienGoogleFormRecoltePhotos", "lienRecoltePhotosExternes"
  ]),
  "config-comms": new Set([
    "emailSenderName", "emailReplyTo", "emailDeliveryMode", "emailConnectionType",
    "emailApiProvider", "smtpHost", "smtpPort", "smtpUser", "smtpSecure",
    "customEmailDomain", "brevoDiffusionListId", "lienDepotForum", "consignesDepotForum",
    "defaultDropUrl", "hasFramaspaceApi",
    "diffusionFollowUpEnabled", "diffusionFollowUpDelayDays", "diffusionFollowUpDayMode",
    "diffusionFollowUpTemplateId", "diffusionAutoSyncBrevoEnabled", "diffusionDailyQuotaWarnThreshold"
  ]),
  "config-modules": new Set([
    "branding", "combinedLogoUrl", "combinedLogoMaskableUrl", "layoutEleves",
    "birthdayWidgetPosition", "youtubePlaylists", "videoALaUne", "defaultDropUrl",
    "hasFramaspaceApi", "cloudRootUrl", "memberTabsVisibility", "features",
    "enableIndividualProgression", "wardrobeMemberMode", "activerPresenceEnLigne",
    "nomenclature", "nomenclatureAbbr", "nomenclaturePreset", "sequenceurUrl",
    "lienDepotForum", "consignesDepotForum", "enabledModules", "satelliteApps",
    "ecosystemAccess", "appAccess"
  ]),
  "config-security": new Set(["permissionsMatrice"])
};

const SECTION_ALLOWED_CREDENTIALS = {
  "config-comms": new Set([
    "emailProviderApiKey", "brevoApiKey", "brevoListId", "brevoDiffusionListId", "smtpPassword",
    "framaspaceUrl", "framaspaceUsername", "framaspaceAppPassword"
  ]),
  "config-modules": new Set([
    "youtubeApiKey", "framaspaceUrl", "framaspaceUsername", "framaspaceAppPassword"
  ])
};

/** Vérifie que toutes les clés d'un patch figurent dans la liste blanche attendue. */
function assertPatchWhitelist(patch, allowedSet, label) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    throw new HttpsError("invalid-argument", `Charge utile ${label} invalide.`);
  }
  const keys = Object.keys(patch);
  if (keys.length === 0) {
    throw new HttpsError("invalid-argument", `Aucun champ à enregistrer pour ${label}.`);
  }
  for (const key of keys) {
    if (!allowedSet.has(key)) {
      throw new HttpsError("permission-denied", `Champ interdit hors liste blanche ${label} : ${key}`);
    }
  }
}

/** Migre de façon strictement cloisonnée les anciennes catégories de niveau sur `users/{uid}` du même `groupId`. */
async function migrateTenantUserCategories(db, assocId, customCategories, renameMap = null) {
  if (!Array.isArray(customCategories) || customCategories.length === 0) return 0;
  const catName = (c) => (typeof c === "object" && c ? String(c.name || c.label || "").trim() : String(c || "").trim());
  const catFirst = catName(customCategories[0]) || "Débutant";
  const catSecond = catName(customCategories[1]) || "Confirmé";
  const norm = (v) => String(v || "").trim().toLowerCase().replace(/[éèê]/g, "e");
  const snap = await db.collection("users").where("groupId", "==", assocId).get();
  let migrated = 0;

  for (const userDoc of snap.docs || []) {
    const u = userDoc.data() || {};
    if (normalizeGroupId(u.groupId) !== normalizeGroupId(assocId)) continue;
    const updates = {};
    for (const field of ["niveau", "niveauMusique", "niveauDanse"]) {
      const val = u[field];
      if (!val) continue;
      if (renameMap && renameMap[val]) updates[field] = renameMap[val];
      else if (norm(val) === "debutant" && val !== catFirst) updates[field] = catFirst;
      else if (norm(val) === "confirme" && val !== catSecond) updates[field] = catSecond;
    }
    if (Object.keys(updates).length > 0) {
      await db.collection("users").doc(userDoc.id).update(updates);
      migrated++;
    }
  }
  return migrated;
}

module.exports = {
  SECTION_ALLOWED_FIELDS,
  SECTION_ALLOWED_CREDENTIALS,
  assertPatchWhitelist,
  migrateTenantUserCategories
};
