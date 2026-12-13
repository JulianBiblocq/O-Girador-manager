/**
 * Helpers serveur de normalisation des pupitres, sous-rôles par défaut (Lot 5.3-B)
 * et chargement cloisonné multi-tenant d'un document membre (`users/{uid}`).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { normalizeToken, normalizeGroupId } = require("./logisticsLutheriePolicyHelper");
const { assertDocId, assertTenantGroupMatch } = require("./logisticsLutherieSharedHelper");

const INVALID_MUSIC_PUPITRES = new Set([
  "", "en attente", "en_attente", "aucun", "autre",
  "sans instrument", "danse", "non défini", "non defini", "__pending_orientation__"
]);

const PUPITRE_KEY_ALIASES = {
  alfaia: "alfaias",
  alfaias: "alfaias",
  caixa: "caixas",
  caixas: "caixas",
  caixa_tarol: "caixas",
  caixas_tarol: "caixas",
  surdo: "surdos",
  surdos: "surdos",
  repinique: "repiniques",
  repiniques: "repiniques",
  berimbau: "berimbaus",
  berimbaus: "berimbaus"
};

/** Charge un utilisateur cible et contrôle son appartenance stricte au `groupId` autorisé. */
async function loadScopedMember({ db, targetUserId, callerData, payloadGroupId, isSystemAdmin }) {
  const cleanId = assertDocId(targetUserId, "membre");
  const ref = db.collection("users").doc(cleanId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Profil membre introuvable.");
  }
  const data = snap.data() || {};
  const groupId = assertTenantGroupMatch({
    callerData,
    targetGroupId: data.groupId || payloadGroupId,
    payloadGroupId,
    isSystemAdmin
  });
  if (!isSystemAdmin && normalizeGroupId(data.groupId) !== normalizeGroupId(groupId)) {
    throw new HttpsError("permission-denied", "Accès refusé : membre d'une autre association.");
  }
  return { id: cleanId, ref, data, groupId };
}

/** Normalise une clé canonique de pupitre (insensible à la casse/accents, singulier/pluriel). */
function normalizePupitreKeyServer(name) {
  const slug = String(name || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return PUPITRE_KEY_ALIASES[slug] || slug;
}

/** Indique si la valeur correspond à un pupitre musical concret. */
function isConcreteMusicPupitre(value) {
  return Boolean(value && typeof value === "string" && !INVALID_MUSIC_PUPITRES.has(normalizeToken(value)));
}

/** Indique si le profil cible est un danseur / une danseuse pur(e) (100 % Danse). */
function isPureDancerDoc(memberDoc = {}) {
  const primary = normalizeToken(memberDoc.instrumentPrincipal || memberDoc.instrument);
  const practicesDance = memberDoc.pratiqueDanse === true || primary === "danse";
  const hasDeclared = isConcreteMusicPupitre(memberDoc.instrumentDeclare);
  const hasPrimaryMusic = isConcreteMusicPupitre(memberDoc.instrumentPrincipal || memberDoc.instrument);
  return Boolean(practicesDance && !hasDeclared && !hasPrimaryMusic && memberDoc.pratiquePercussion !== true);
}

/** Résout le sous-rôle de base par défaut configuré sur un pupitre dans l'association. */
function resolveDefaultRolesForPupitre(pupitreName, assocData = {}) {
  const key = normalizePupitreKeyServer(pupitreName);
  if (!key) return [];
  const saved = assocData?.pupitreSpecialties?.[key];
  if (saved && typeof saved === "object") {
    if (saved.enabled === false) return [];
    if (saved.defaultOnValidate) return [String(saved.defaultOnValidate).trim()];
  }
  const universe = normalizeToken(assocData?.universeId || assocData?.universe || "maracatu").replace(/[\s_-]+/g, "");
  if ((universe === "" || universe === "maracatu") && key === "alfaias") {
    return ["marcante"];
  }
  return [];
}

/** Construit le patch complet de confirmation d'un pupitre officiel lors de la validation 1 clic. */
function buildApprovedPupitrePatch(targetData, pupitreName, assocData = {}) {
  const existingPlayed = Array.isArray(targetData.instrumentsJoues) ? targetData.instrumentsJoues : [];
  const mergedPlayed = [];
  const seenKeys = new Set();
  for (const inst of [pupitreName, ...existingPlayed]) {
    if (!isConcreteMusicPupitre(inst)) continue;
    const k = normalizePupitreKeyServer(inst);
    if (k && !seenKeys.has(k)) {
      seenKeys.add(k);
      mergedPlayed.push(String(inst).trim());
    }
  }

  const patch = {
    instrumentPrincipal: pupitreName,
    instrument: pupitreName,
    instrumentsJoues: mergedPlayed,
    instrumentDeclare: "",
    voeuxInstruments: [],
    voeuPrincipal: "",
    voeuSecondaire: "",
    voeuTertiaire: "",
    souhaiteChangerInstrument: false
  };

  const key = normalizePupitreKeyServer(pupitreName);
  const existingSpecs = targetData.specialitesPupitres && typeof targetData.specialitesPupitres === "object"
    ? targetData.specialitesPupitres
    : {};
  const existingRoles = Array.isArray(existingSpecs[key]) && existingSpecs[key].length > 0
    ? existingSpecs[key]
    : resolveDefaultRolesForPupitre(pupitreName, assocData);

  if (key && existingRoles.length > 0) {
    patch.specialitesPupitres = { ...existingSpecs, [key]: existingRoles };
    if (key === "alfaias") {
      patch.competencesAlfaia = [...existingRoles];
    }
  }
  return patch;
}

module.exports = {
  loadScopedMember,
  normalizePupitreKeyServer,
  isConcreteMusicPupitre,
  isPureDancerDoc,
  resolveDefaultRolesForPupitre,
  buildApprovedPupitrePatch
};
