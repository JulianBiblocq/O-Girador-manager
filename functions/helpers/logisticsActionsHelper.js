/**
 * Actions serveur du pôle Logistique pour `manageLogisticsLutherie` :
 * parc `inventory`, configuration `associations/{groupId}.logisticsKits` et `collective_kits`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { normalizeGroupId, canAccessLogistics } = require("./logisticsLutheriePolicyHelper");
const {
  assertTenantGroupMatch,
  loadAssociationContext,
  loadGroupScopedDoc,
  sanitizeMutableObject,
  applyLutherieSupplyDeltas
} = require("./logisticsLutherieSharedHelper");

const LOGISTICS_INVENTORY_ACTIONS = new Set([
  "save_instrument",
  "update_instrument_fields",
  "delete_instrument",
  "update_logistics_kits",
  "add_collective_kit",
  "update_collective_kit",
  "delete_collective_kit"
]);

/** Vérifie l'accès cloisonné Logistique sur un onglet donné et lève `permission-denied` sinon. */
function assertLogisticsPermission({ callerData, assocData, targetGroupId, tabId }) {
  if (!canAccessLogistics({ callerData, assocData, targetGroupId, tabId })) {
    throw new HttpsError("permission-denied", "Droits Logistique insuffisants pour cette action.");
  }
}

const VALID_TENSION_SYSTEMS = new Set([
  "rope", "leather_rings", "single_rod", "dual_rod", "key_lugs", "fire", "metal", "gourd", "wire"
]);
const VALID_LUG_COUNTS = new Set([4, 5, 6, 7, 8, 9, 10, 12, 14, 16]);
const VALID_MEMBRANE_KINDS = new Set(["natural", "synthetic"]);
const MANAGED_LUTHERIE_KEYS = new Set([
  "sectionId", "subTypeLabel", "diameterInches", "shellDepthValue",
  "shellDepthUnit", "tensionSystem", "lugCount", "membraneKind", "isTunable"
]);
const NON_TUNABLE_TYPE_RE = /\b(?:accessoires?|sangles?|housses?|mailloches?|baguettes?|stands?|porte[- ]?instruments?|pieds?|apitos?|sifflets?|autre|agbes?|xequeres?|shekeres?|mineiros?|ganzas?|chocalhos?|rocars?|shakers?|frigideiras?|triangulos?)\b/;

const parseOptNum = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
const isNonTunableType = (t) => Boolean(t) && NON_TUNABLE_TYPE_RE.test(String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase());

/** Normalise `lutherieSpec` côté serveur en préservant `sectionId` et les clés additionnelles. */
function sanitizeLutherieSpecPayload(rawSpec, existingSpec = null, options = {}) {
  const src = rawSpec && typeof rawSpec === "object" && !Array.isArray(rawSpec) ? rawSpec : null;
  const prev = existingSpec && typeof existingSpec === "object" && !Array.isArray(existingSpec) ? existingSpec : null;
  const rawType = typeof options?.instrumentType === "string" ? options.instrumentType.trim() : "";
  const forceNonTunable = isNonTunableType(rawType);
  if (!src && !prev && !forceNonTunable) return null;
  const s = src || {};
  const p = prev || {};
  const out = {};
  for (const bag of [p, s]) {
    for (const [k, v] of Object.entries(bag)) {
      if (!MANAGED_LUTHERIE_KEYS.has(k) && v !== undefined) out[k] = v;
    }
  }
  const sectionId = String(s.sectionId || p.sectionId || "").trim();
  if (sectionId) out.sectionId = sectionId;
  const subType = typeof s.subTypeLabel === "string" ? s.subTypeLabel.trim() : "";
  if (subType) out.subTypeLabel = subType;
  const diam = parseOptNum(s.diameterInches);
  if (Number.isFinite(diam) && diam >= 4 && diam <= 36) out.diameterInches = Number(diam.toFixed(2));
  const depth = parseOptNum(s.shellDepthValue);
  if (Number.isFinite(depth) && depth > 0 && depth <= 200) {
    out.shellDepthValue = Number(depth.toFixed(2));
    out.shellDepthUnit = s.shellDepthUnit === "in" ? "in" : "cm";
  }
  const tension = typeof s.tensionSystem === "string" ? s.tensionSystem.trim() : "";
  if (VALID_TENSION_SYSTEMS.has(tension)) out.tensionSystem = tension;
  const lugs = parseOptNum(s.lugCount);
  if (Number.isFinite(lugs) && VALID_LUG_COUNTS.has(lugs)) out.lugCount = lugs;
  const rawMem = Object.prototype.hasOwnProperty.call(s, "membraneKind") ? s.membraneKind : p.membraneKind;
  const membrane = typeof rawMem === "string" ? rawMem.trim() : "";
  if (VALID_MEMBRANE_KINDS.has(membrane)) out.membraneKind = membrane;
  if (out.membraneKind === "synthetic" || out.naturalSkinPrep === "" || out.naturalSkinPrep === null) delete out.naturalSkinPrep;
  if (forceNonTunable) out.isTunable = false;
  else if (typeof s.isTunable === "boolean") out.isTunable = s.isTunable;
  else if (!rawType && typeof p.isTunable === "boolean") out.isTunable = p.isTunable;
  return Object.keys(out).length > 0 ? out : null;
}

/** Exécute une action du périmètre Parc Instruments, Kits Pupitre ou Mallettes Régie. */
async function executeLogisticsAction({ db, action, payload, callerData, isSystemAdmin }) {
  if (action === "save_instrument") {
    const instrumentId = payload.instrumentId ? String(payload.instrumentId).trim() : "";
    const cleanData = sanitizeMutableObject(payload.instrumentData);
    if (instrumentId) {
      const { ref, data, groupId } = await loadGroupScopedDoc({
        db, collectionName: "inventory", docId: instrumentId,
        callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "instrument"
      });
      const { assocData } = await loadAssociationContext(db, groupId);
      assertLogisticsPermission({ callerData, assocData, targetGroupId: groupId, tabId: "inventory" });
      if (Object.prototype.hasOwnProperty.call(cleanData, "lutherieSpec") || isNonTunableType(cleanData.type ?? data?.type)) {
        cleanData.lutherieSpec = sanitizeLutherieSpecPayload(cleanData.lutherieSpec ?? data?.lutherieSpec, data?.lutherieSpec || null, { instrumentType: cleanData.type ?? data?.type });
      }
      await ref.update({ ...cleanData, groupId });
      await applyLutherieSupplyDeltas({ db, deltas: payload.supplyDeltas, rawGroupId: groupId });
      return { ok: true, action, id: instrumentId };
    }
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || payload.instrumentData?.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    const { assocData } = await loadAssociationContext(db, rawGroupId);
    assertLogisticsPermission({ callerData, assocData, targetGroupId: rawGroupId, tabId: "inventory" });
    if (Object.prototype.hasOwnProperty.call(cleanData, "lutherieSpec") || isNonTunableType(cleanData.type)) {
      cleanData.lutherieSpec = sanitizeLutherieSpecPayload(cleanData.lutherieSpec, null, { instrumentType: cleanData.type });
    }
    const newRef = await db.collection("inventory").add({ ...cleanData, groupId: rawGroupId });
    await applyLutherieSupplyDeltas({ db, deltas: payload.supplyDeltas, rawGroupId });
    return { ok: true, action, id: newRef.id };
  }

  if (action === "update_instrument_fields") {
    const { id, ref, data, groupId } = await loadGroupScopedDoc({
      db, collectionName: "inventory", docId: payload.instrumentId,
      callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "instrument"
    });
    const { assocData } = await loadAssociationContext(db, groupId);
    assertLogisticsPermission({ callerData, assocData, targetGroupId: groupId, tabId: "inventory" });

    const cleanUpdates = sanitizeMutableObject(payload.updates);
    const hasSpec = Object.prototype.hasOwnProperty.call(cleanUpdates, "lutherieSpec");
    const hasType = Object.prototype.hasOwnProperty.call(cleanUpdates, "type");
    const nextType = cleanUpdates.type ?? data?.type;
    if (hasSpec || (hasType && (data?.lutherieSpec || isNonTunableType(nextType)))) {
      cleanUpdates.lutherieSpec = sanitizeLutherieSpecPayload(hasSpec ? cleanUpdates.lutherieSpec : data?.lutherieSpec, data?.lutherieSpec || null, { instrumentType: nextType });
    }
    if (payload.movementLogEntry && typeof payload.movementLogEntry === "object") {
      cleanUpdates.historiqueMouvements = FieldValue.arrayUnion(payload.movementLogEntry);
    }
    if (payload.toggleAssignationUserId) {
      const uid = String(payload.toggleAssignationUserId).trim();
      const assigned = Array.isArray(data.assignations) && data.assignations.includes(uid);
      cleanUpdates.assignations = assigned ? FieldValue.arrayRemove(uid) : FieldValue.arrayUnion(uid);
    }
    if (Object.keys(cleanUpdates).length === 0) {
      throw new HttpsError("invalid-argument", "Aucun champ modifiable fourni pour l'instrument.");
    }
    await ref.update(cleanUpdates);
    return { ok: true, action, id };
  }

  if (action === "delete_instrument") {
    const { id, ref, groupId } = await loadGroupScopedDoc({
      db, collectionName: "inventory", docId: payload.instrumentId,
      callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "instrument"
    });
    const { assocData } = await loadAssociationContext(db, groupId);
    assertLogisticsPermission({ callerData, assocData, targetGroupId: groupId, tabId: "inventory" });
    await ref.delete();
    await applyLutherieSupplyDeltas({ db, deltas: payload.supplyDeltas, rawGroupId: groupId });
    return { ok: true, action, deletedId: id };
  }

  if (action === "update_logistics_kits") {
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    const { assocRef, assocSnap, assocData } = await loadAssociationContext(db, rawGroupId);
    const allowed = canAccessLogistics({ callerData, assocData, targetGroupId: rawGroupId, tabId: "logistics-kits" }) ||
      canAccessLogistics({ callerData, assocData, targetGroupId: rawGroupId, tabId: "inventory" });
    if (!allowed) {
      throw new HttpsError("permission-denied", "Droits Logistique insuffisants pour modifier les kits pupitre.");
    }
    if (!Array.isArray(payload.logisticsKits)) {
      throw new HttpsError("invalid-argument", "La liste logisticsKits doit être un tableau.");
    }
    if (assocSnap.exists) await assocRef.update({ logisticsKits: payload.logisticsKits });
    else await assocRef.set({ logisticsKits: payload.logisticsKits }, { merge: true });
    return { ok: true, action, groupId: rawGroupId };
  }

  if (action === "add_collective_kit") {
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || payload.kitData?.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    const { assocData } = await loadAssociationContext(db, rawGroupId);
    assertLogisticsPermission({ callerData, assocData, targetGroupId: rawGroupId, tabId: "logistics-kits" });
    const cleanKit = sanitizeMutableObject(payload.kitData);
    const createdRef = await db.collection("collective_kits").add({
      ...cleanKit,
      groupId: normalizeGroupId(rawGroupId),
      createdAt: FieldValue.serverTimestamp(),
      derniereVerification: cleanKit.derniereVerification || new Date().toISOString()
    });
    return { ok: true, action, id: createdRef.id };
  }

  if (action === "update_collective_kit") {
    const { id, ref, groupId } = await loadGroupScopedDoc({
      db, collectionName: "collective_kits", docId: payload.kitId,
      callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "mallette collective"
    });
    const { assocData } = await loadAssociationContext(db, groupId);
    assertLogisticsPermission({ callerData, assocData, targetGroupId: groupId, tabId: "logistics-kits" });
    const cleanUpdates = sanitizeMutableObject(payload.updates);
    await ref.update({ ...cleanUpdates, updatedAt: FieldValue.serverTimestamp() });
    return { ok: true, action, id };
  }

  const { id, ref, groupId } = await loadGroupScopedDoc({
    db, collectionName: "collective_kits", docId: payload.kitId,
    callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "mallette collective"
  });
  const { assocData } = await loadAssociationContext(db, groupId);
  assertLogisticsPermission({ callerData, assocData, targetGroupId: groupId, tabId: "logistics-kits" });
  await ref.delete();
  return { ok: true, action, deletedId: id };
}

module.exports = {
  LOGISTICS_INVENTORY_ACTIONS,
  executeLogisticsAction,
  sanitizeLutherieSpecPayload
};
