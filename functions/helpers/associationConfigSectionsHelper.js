/**
 * Actions serveur RBAC scopées par section (`save_config_section`) pour `manageAssociationConfig` (Lot 9.1).
 * Applique les listes blanches strictes par onglet de Configuration, le verrou Anti-Escalade Exécutif,
 * l'isolation des secrets non-trésorerie (`private_settings/credentials`) et la migration contrôlée des catégories.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const {
  assertCanWriteConfigPatch,
  loadTargetAssociation
} = require("./associationConfigPolicyHelper");
const {
  SECTION_ALLOWED_FIELDS,
  SECTION_ALLOWED_CREDENTIALS,
  assertPatchWhitelist,
  migrateTenantUserCategories
} = require("./associationConfigWhitelistsHelper");

/** Normalise la devise (`EUR | BRL`) et la langue par défaut (`fr | pt`) sur `config-identity`. */
function normalizeIdentityLocaleFields(safePatch) {
  if ("currency" in safePatch || "devise" in safePatch) {
    const rawCur = String(safePatch.currency || safePatch.devise || "EUR").trim().toUpperCase();
    if (!["EUR", "BRL"].includes(rawCur)) {
      throw new HttpsError("invalid-argument", `Devise non prise en charge : ${rawCur}`);
    }
    safePatch.currency = rawCur;
    safePatch.devise = rawCur;
    safePatch.publicTheme = { currency: rawCur };
  }
  if ("defaultLanguage" in safePatch) {
    const rawLang = String(safePatch.defaultLanguage || "fr").trim().toLowerCase().slice(0, 2);
    if (!["fr", "pt"].includes(rawLang)) {
      throw new HttpsError("invalid-argument", `Langue par défaut non prise en charge : ${rawLang}`);
    }
    safePatch.defaultLanguage = rawLang;
  }
}

/** Synchronise les drapeaux cohérents sur `config-modules` (`costumerie<->vestiaire`, `vitrine`, `monParcoursGlobal`). */
function normalizeModulesPatch(safePatch) {
  if (safePatch.enabledModules && typeof safePatch.enabledModules === "object") {
    const mod = { ...safePatch.enabledModules };
    delete mod.monParcoursAtelier;
    if (mod.costumerie !== undefined) mod.vestiaire = Boolean(mod.costumerie);
    else if (mod.vestiaire !== undefined) mod.costumerie = Boolean(mod.vestiaire);
    const satVitrine = safePatch.satelliteApps?.vitrine ?? safePatch.ecosystemAccess?.vitrine;
    if (satVitrine !== undefined) mod.vitrine = Boolean(satVitrine);
    if (safePatch.memberTabsVisibility?.monParcours !== undefined) {
      mod.monParcoursGlobal = Boolean(safePatch.memberTabsVisibility.monParcours);
    }
    safePatch.enabledModules = mod;
  }
  if (safePatch.satelliteApps && typeof safePatch.satelliteApps === "object" && !safePatch.ecosystemAccess) {
    safePatch.ecosystemAccess = { ...safePatch.satelliteApps };
  } else if (safePatch.ecosystemAccess && typeof safePatch.ecosystemAccess === "object" && !safePatch.satelliteApps) {
    safePatch.satelliteApps = { ...safePatch.ecosystemAccess };
  }
  if ("youtubePlaylists" in safePatch) {
    safePatch.youtubeApiKey = FieldValue.delete();
  }
}

/** Exécute l'action `save_config_section` après contrôles RBAC, anti-escalade et listes blanches. */
async function executeSaveConfigSection({ db, payload, callerData }) {
  const section = String(payload.section || "").trim();
  const { targetGroupId, assocId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  const assocPatch = payload.assocPatch && typeof payload.assocPatch === "object" ? payload.assocPatch : null;
  const credentialsPatch = payload.credentialsPatch && typeof payload.credentialsPatch === "object"
    ? payload.credentialsPatch
    : null;

  assertCanWriteConfigPatch({ callerData, assocData, targetGroupId, section, assocPatch: assocPatch || {} });
  if (!assocPatch && !credentialsPatch) {
    throw new HttpsError("invalid-argument", `Aucune modification fournie pour ${section}.`);
  }

  let migratedUsers = 0;
  if (assocPatch) {
    assertPatchWhitelist(assocPatch, SECTION_ALLOWED_FIELDS[section], section);
    const safePatch = { ...assocPatch };
    if (section === "config-identity") normalizeIdentityLocaleFields(safePatch);
    if (section === "config-modules") normalizeModulesPatch(safePatch);
    await db.collection("associations").doc(assocId).set(safePatch, { merge: true });
    if (section === "config-profile" && payload.migrateCategories === true) {
      migratedUsers = await migrateTenantUserCategories(
        db,
        assocId,
        safePatch.customCategories,
        payload.renameMap || null
      );
    }
  }

  if (credentialsPatch) {
    const allowedCreds = SECTION_ALLOWED_CREDENTIALS[section];
    if (!allowedCreds) {
      throw new HttpsError("permission-denied", `Écriture de credentials non autorisée depuis ${section}.`);
    }
    assertPatchWhitelist(credentialsPatch, allowedCreds, `${section} credentials`);
    await db.collection("associations").doc(assocId)
      .collection("private_settings").doc("credentials")
      .set(credentialsPatch, { merge: true });
  }

  return { ok: true, section, groupId: assocId, migratedUsers };
}

module.exports = {
  SECTION_ALLOWED_FIELDS,
  SECTION_ALLOWED_CREDENTIALS,
  executeSaveConfigSection
};
