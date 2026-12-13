/**
 * Utilitaires Firestore Admin partagés par les helpers de la callable `manageLogisticsLutherie`.
 * Assure la validation d'identifiants, l'isolation multi-tenant stricte, le nettoyage des charges
 * utiles et la synchronisation protégée des consommables de Lutherie.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const {
  normalizeGroupId,
  isAllowedLutherieDomaine
} = require("./logisticsLutheriePolicyHelper");

const FORBIDDEN_PATCH_KEYS = new Set(["__proto__", "constructor", "prototype", "groupId"]);

/** Valide un identifiant de document Firestore (chaîne non vide sans slash). */
function assertDocId(rawId, label = "document") {
  const clean = String(rawId || "").trim();
  if (!clean || clean.includes("/")) {
    throw new HttpsError("invalid-argument", `Identifiant de ${label} invalide.`);
  }
  return clean;
}

/** Contrôle strictement la concordance insensible à la casse du `groupId`. */
function assertTenantGroupMatch({ callerData, targetGroupId, payloadGroupId, isSystemAdmin }) {
  const cleanTarget = String(targetGroupId || "").trim();
  const normTarget = normalizeGroupId(cleanTarget);
  if (!normTarget) {
    throw new HttpsError("permission-denied", "Identifiant d'association (groupId) manquant.");
  }
  const normCaller = normalizeGroupId(callerData?.groupId);
  const normPayload = normalizeGroupId(payloadGroupId);
  if (!isSystemAdmin && (normCaller !== normTarget || (normPayload && normPayload !== normTarget))) {
    throw new HttpsError("permission-denied", "Accès refusé : association cible non autorisée.");
  }
  return cleanTarget;
}

/** Charge `/associations/{groupId}` (identifiant exact puis variante minuscule). */
async function loadAssociationContext(db, groupId) {
  const exactRef = db.collection("associations").doc(groupId);
  const exactSnap = await exactRef.get();
  if (exactSnap.exists) {
    return { assocRef: exactRef, assocSnap: exactSnap, assocData: exactSnap.data() || {} };
  }
  const lower = groupId.toLowerCase();
  if (lower !== groupId) {
    const lowerRef = db.collection("associations").doc(lower);
    const lowerSnap = await lowerRef.get();
    if (lowerSnap.exists) {
      return { assocRef: lowerRef, assocSnap: lowerSnap, assocData: lowerSnap.data() || {} };
    }
  }
  return { assocRef: exactRef, assocSnap: exactSnap, assocData: {} };
}

/** Charge un document existant et vérifie son appartenance au `groupId` autorisé. */
async function loadGroupScopedDoc({
  db,
  collectionName,
  docId,
  callerData,
  payloadGroupId,
  isSystemAdmin,
  label = "document"
}) {
  const cleanId = assertDocId(docId, label);
  const ref = db.collection(collectionName).doc(cleanId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", `Ressource introuvable (${label}).`);
  }
  const data = snap.data() || {};
  const groupId = assertTenantGroupMatch({
    callerData,
    targetGroupId: data.groupId,
    payloadGroupId,
    isSystemAdmin
  });
  return { id: cleanId, ref, data, groupId };
}

/** Nettoie un objet de mutation en écartant les clés protégées et les valeurs `undefined`. */
function sanitizeMutableObject(raw, extraForbidden = []) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const blocked = new Set([...FORBIDDEN_PATCH_KEYS, ...extraForbidden]);
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!blocked.has(k) && v !== undefined) out[k] = v;
  }
  return out;
}

/**
 * Applique des variations de stock sur `inventory_supplies` pour la maintenance / réassort
 * en imposant la concordance de `groupId` et l'exclusion des domaines `costumerie` / `artisanat`.
 */
async function applyLutherieSupplyDeltas({ db, deltas, rawGroupId }) {
  if (!Array.isArray(deltas) || deltas.length === 0) return;
  const normGroup = normalizeGroupId(rawGroupId);
  for (const entry of deltas) {
    const supplyId = assertDocId(entry?.supplyId, "fourniture");
    const delta = Number(entry?.delta);
    if (!Number.isFinite(delta) || delta === 0) continue;
    const supRef = db.collection("inventory_supplies").doc(supplyId);
    const supSnap = await supRef.get();
    if (!supSnap.exists) continue;
    const supData = supSnap.data() || {};
    if (normalizeGroupId(supData.groupId) !== normGroup) {
      throw new HttpsError("permission-denied", "Fourniture rattachée à une autre association.");
    }
    if (!isAllowedLutherieDomaine(supData.domaine)) {
      throw new HttpsError("permission-denied", "Cloisonnement domaine : fourniture hors périmètre Lutherie.");
    }
    await supRef.update({ quantiteStock: FieldValue.increment(delta) });
  }
}

module.exports = {
  assertDocId,
  assertTenantGroupMatch,
  loadAssociationContext,
  loadGroupScopedDoc,
  sanitizeMutableObject,
  applyLutherieSupplyDeltas
};
