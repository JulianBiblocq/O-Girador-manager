/**
 * Actions serveur RBAC pour le CRUD des règles d'automatisation (`associations/{groupId}/automation_rules`).
 * Rattaché au périmètre `config-comms` de la callable `manageAssociationConfig` (Lot 9.1).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const {
  canManageConfigSection,
  loadTargetAssociation,
  assertSameGroupDoc
} = require("./associationConfigPolicyHelper");

/** Construit un document de règle d'automatisation nettoyé et borné au `groupId` cible. */
function buildSanitizedAutomationRule(rawRule = {}, assocId) {
  const titre = String(rawRule.titre || "").trim();
  if (!titre) {
    throw new HttpsError("invalid-argument", "Le titre de la règle d'automatisation est requis.");
  }
  const joursAvant = Number.isFinite(parseInt(rawRule.joursAvant, 10))
    ? parseInt(rawRule.joursAvant, 10)
    : 1;
  const joursApres = rawRule.joursApres !== undefined && Number.isFinite(parseInt(rawRule.joursApres, 10))
    ? parseInt(rawRule.joursApres, 10)
    : joursAvant;

  const clean = {
    titre,
    typeEvenementCible: String(rawRule.typeEvenementCible || "tous").trim() || "tous",
    publicCible: String(rawRule.publicCible || "tous").trim() || "tous",
    joursAvant,
    joursApres,
    pointDeReference: String(rawRule.pointDeReference || "registrationDeadline").trim() || "registrationDeadline",
    titreNotification: String(rawRule.titreNotification || "Rappel Événement").trim(),
    messageNotification: String(rawRule.messageNotification || "").trim(),
    isActive: rawRule.isActive !== false,
    groupId: assocId
  };
  if (Array.isArray(rawRule.targetTags)) {
    clean.targetTags = rawRule.targetTags.map((t) => String(t || "").trim()).filter(Boolean);
  }
  return clean;
}

/** Vérifie l'accès `config-comms` de l'appelant pour manipuler les règles d'automatisation du groupe. */
async function assertCanManageAutomations(db, payload, callerData) {
  const { targetGroupId, assocId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  if (!canManageConfigSection({ callerData, assocData, targetGroupId, section: "config-comms" })) {
    throw new HttpsError("permission-denied", "Droits de configuration Communication & Automatisations requis.");
  }
  return { targetGroupId, assocId };
}

/** Crée une règle d'automatisation sous `associations/{groupId}/automation_rules`. */
async function executeCreateAutomationRule({ db, payload, callerData, callerUid }) {
  const { assocId } = await assertCanManageAutomations(db, payload, callerData);
  const ruleDoc = {
    ...buildSanitizedAutomationRule(payload.ruleData, assocId),
    createdAt: FieldValue.serverTimestamp(),
    createdBy: callerUid
  };
  const colRef = db.collection("associations").doc(assocId).collection("automation_rules");
  const added = await colRef.add(ruleDoc);
  return { ok: true, id: added.id, groupId: assocId };
}

/** Met à jour une règle d'automatisation existante après vérification cross-tenant. */
async function executeUpdateAutomationRule({ db, payload, callerData, callerUid, isSystemAdmin }) {
  const { assocId } = await assertCanManageAutomations(db, payload, callerData);
  const ruleId = String(payload.ruleId || "").trim();
  if (!ruleId) {
    throw new HttpsError("invalid-argument", "Identifiant de règle (ruleId) manquant.");
  }
  const ruleRef = db.collection("associations").doc(assocId).collection("automation_rules").doc(ruleId);
  const snap = await ruleRef.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Règle d'automatisation introuvable.");
  }
  const existing = snap.data() || {};
  if (existing.groupId) {
    assertSameGroupDoc(existing, assocId, isSystemAdmin, "règle d'automatisation");
  }
  const updates = {
    ...buildSanitizedAutomationRule(payload.ruleData, assocId),
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: callerUid
  };
  await ruleRef.update(updates);
  return { ok: true, id: ruleId, groupId: assocId };
}

/** Supprime une règle d'automatisation existante après vérification cross-tenant. */
async function executeDeleteAutomationRule({ db, payload, callerData, isSystemAdmin }) {
  const { assocId } = await assertCanManageAutomations(db, payload, callerData);
  const ruleId = String(payload.ruleId || "").trim();
  if (!ruleId) {
    throw new HttpsError("invalid-argument", "Identifiant de règle (ruleId) manquant.");
  }
  const ruleRef = db.collection("associations").doc(assocId).collection("automation_rules").doc(ruleId);
  const snap = await ruleRef.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Règle d'automatisation introuvable.");
  }
  const existing = snap.data() || {};
  if (existing.groupId) {
    assertSameGroupDoc(existing, assocId, isSystemAdmin, "règle d'automatisation");
  }
  await ruleRef.delete();
  return { ok: true, deletedId: ruleId, groupId: assocId };
}

/** Bascule le statut actif/inactif (`isActive`) d'une règle d'automatisation. */
async function executeToggleAutomationRule({ db, payload, callerData, callerUid, isSystemAdmin }) {
  const { assocId } = await assertCanManageAutomations(db, payload, callerData);
  const ruleId = String(payload.ruleId || "").trim();
  if (!ruleId) {
    throw new HttpsError("invalid-argument", "Identifiant de règle (ruleId) manquant.");
  }
  const ruleRef = db.collection("associations").doc(assocId).collection("automation_rules").doc(ruleId);
  const snap = await ruleRef.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "Règle d'automatisation introuvable.");
  }
  const existing = snap.data() || {};
  if (existing.groupId) {
    assertSameGroupDoc(existing, assocId, isSystemAdmin, "règle d'automatisation");
  }
  const nextActive = typeof payload.isActive === "boolean" ? payload.isActive : !(existing.isActive !== false);
  await ruleRef.update({
    isActive: nextActive,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: callerUid
  });
  return { ok: true, id: ruleId, isActive: nextActive, groupId: assocId };
}

module.exports = {
  executeCreateAutomationRule,
  executeUpdateAutomationRule,
  executeDeleteAutomationRule,
  executeToggleAutomationRule
};
