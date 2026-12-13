/**
 * Actions de configuration artistique Pôle `mestre` pour `manageMestriaPedagogy` (Lot 7.2).
 * Couvre : `motDuMestre`, `customCategories`, `features.repertoireEleves` et migration des catégories membres.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { normalizeGroupId } = require("./logisticsLutheriePolicyHelper");
const { requireMestreScope } = require("./mestriaRepertoireActionsHelper");

/** Met à jour les réglages artistiques d'association (`motDuMestre`, `customCategories`, `repertoireEleves`). */
async function executeSaveArtisticConfig({ db, action, payload, callerData }) {
  const tabMap = {
    save_mot_du_mestre: "mestre-mot-mestre",
    save_custom_categories: "mestre-categories",
    toggle_repertoire_eleves: "mestre-repertoire"
  };
  const { assocId } = await requireMestreScope({
    db,
    payload,
    callerData,
    tabId: tabMap[action] || "mestre"
  });
  const assocRef = db.collection("associations").doc(assocId);

  if (action === "save_mot_du_mestre") {
    const mot = {
      motDuMestre: String(payload?.motDuMestre || "").trim(),
      motDuMestreAuteur: String(payload?.motDuMestreAuteur || "").trim(),
      motDuMestrePublie: payload?.motDuMestrePublie !== false,
      motDuMestreActionText: String(payload?.motDuMestreActionText || "").trim(),
      motDuMestreActionLink: String(payload?.motDuMestreActionLink || "").trim()
    };
    await assocRef.update(mot);
    return { ok: true, action, assocId };
  }

  if (action === "save_custom_categories") {
    if (!Array.isArray(payload?.customCategories)) {
      throw new HttpsError("invalid-argument", "Liste customCategories invalide.");
    }
    await assocRef.update({ customCategories: payload.customCategories });
    return { ok: true, action, assocId, count: payload.customCategories.length };
  }

  if (action === "toggle_repertoire_eleves") {
    const nextValue = Boolean(payload?.enabled);
    await assocRef.update({ "features.repertoireEleves": nextValue });
    return { ok: true, action, assocId, enabled: nextValue };
  }

  throw new HttpsError("invalid-argument", `Action artistique non reconnue : ${action}`);
}

/** Synchronise rétroactivement les libellés de catégories sur les profils membres du même `groupId`. */
async function executeMigrateMemberCategories({ db, payload, callerData }) {
  const { targetGroupId } = await requireMestreScope({ db, payload, callerData, tabId: "mestre-categories" });
  const categories = Array.isArray(payload?.categories) ? payload.categories : [];
  if (categories.length === 0) return { ok: true, count: 0 };

  const getName = (c) => (
    typeof c === "object" && c !== null
      ? String(c.name || c.label || "").trim()
      : String(c || "").trim()
  );
  const norm = (v) => String(v || "").trim().toLowerCase().replace(/[éèê]/g, "e");
  const catDeb = getName(categories[0]) || "Débutant";
  const catConf = getName(categories[1]) || "Confirmé";
  const renameMap = payload?.renameMap && typeof payload.renameMap === "object" ? payload.renameMap : null;

  const snap = await db.collection("users").where("groupId", "==", targetGroupId).get();
  let updatedCount = 0;
  const targetNorm = normalizeGroupId(targetGroupId);

  const mapLevel = (val) => {
    if (!val) return val;
    if (renameMap) {
      for (const [oldName, newName] of Object.entries(renameMap)) {
        if (val === oldName || norm(val) === norm(oldName)) return newName;
      }
    }
    if (norm(val) === "debutant") return catDeb;
    if (norm(val) === "confirme") return catConf;
    return val;
  };

  for (const docSnap of snap.docs) {
    const u = docSnap.data() || {};
    if (normalizeGroupId(u.groupId) !== targetNorm) continue;
    const patch = {};
    ["niveau", "niveauMusique", "niveauDanse"].forEach((field) => {
      const mapped = mapLevel(u[field]);
      if (mapped !== u[field]) patch[field] = mapped;
    });
    if (u.instrumentsNiveaux && typeof u.instrumentsNiveaux === "object") {
      const nextMap = { ...u.instrumentsNiveaux };
      let instChanged = false;
      Object.entries(nextMap).forEach(([inst, lvl]) => {
        const mapped = mapLevel(lvl);
        if (mapped !== lvl) {
          nextMap[inst] = mapped;
          instChanged = true;
        }
      });
      if (instChanged) patch.instrumentsNiveaux = nextMap;
    }
    if (Object.keys(patch).length > 0) {
      await docSnap.ref.update(patch);
      updatedCount += 1;
    }
  }
  return { ok: true, count: updatedCount };
}

module.exports = {
  executeSaveArtisticConfig,
  executeMigrateMemberCategories
};
