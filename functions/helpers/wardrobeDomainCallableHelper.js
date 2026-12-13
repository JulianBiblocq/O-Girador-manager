/**
 * Cloud Function callable `manageWardrobeDomain` (codebase `default`) :
 * Orchestrateur serveur unique du Lot 6.1-B pour le pôle Costumerie
 * (`wardrobeInventory`, `coutureProjects`, `costumes`, `workshops`,
 * `inventory_supplies` / `workshop_tools` domaine `costumerie`/`artisanat`)
 * et la déclaration adhérent `record_crafted_costume_piece`.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const { normalizeGroupId } = require("./logisticsLutheriePolicyHelper");
const { canAccessCostumerie } = require("./wardrobeDomainPolicyHelper");
const {
  assertDocId,
  assertTenantGroupMatch,
  loadAssociationContext
} = require("./logisticsLutherieSharedHelper");
const {
  WARDROBE_CRUD_SPECS,
  WARDROBE_SUPPLIES_TOOLS_ACTIONS,
  executeWardrobeCrudAction,
  executeWardrobeSuppliesToolsAction
} = require("./wardrobeActionsHelper");

/**
 * Met à jour uniquement `piecesConfectionneesCount` sur `users/{targetUid}`
 * pour un membre actif du même `groupId` (soi-même ou gestionnaire `costumerie`).
 */
async function executeRecordCraftedCostumePiece({ db, payload, callerData, callerUid, isSystemAdmin }) {
  const targetUid = assertDocId(payload.targetUserId || payload.userId || callerUid, "membre");
  const targetRef = db.collection("users").doc(targetUid);
  const targetSnap = await targetRef.get();
  if (!targetSnap.exists) {
    throw new HttpsError("not-found", "Profil membre introuvable.");
  }
  const targetData = targetSnap.data() || {};
  const resolvedGroupId = assertTenantGroupMatch({
    callerData,
    targetGroupId: targetData.groupId || payload.groupId,
    payloadGroupId: payload.groupId,
    isSystemAdmin
  });
  if (!isSystemAdmin && normalizeGroupId(targetData.groupId) !== normalizeGroupId(resolvedGroupId)) {
    throw new HttpsError("permission-denied", "Accès refusé : membre d'une autre association.");
  }

  if (targetUid !== callerUid && !isSystemAdmin) {
    const { assocData } = await loadAssociationContext(db, resolvedGroupId);
    if (!canAccessCostumerie({ callerData, assocData, targetGroupId: resolvedGroupId })) {
      throw new HttpsError("permission-denied", "Droits Costumerie requis pour modifier un autre membre.");
    }
  }

  const hasDelta = payload.delta !== undefined && payload.delta !== null;
  const hasCount = payload.count !== undefined && payload.count !== null;
  if (!hasDelta && !hasCount) {
    throw new HttpsError("invalid-argument", "Paramètre `count` ou `delta` requis.");
  }

  if (hasDelta) {
    const delta = Number(payload.delta);
    if (!Number.isFinite(delta) || Math.trunc(delta) !== delta || delta === 0) {
      throw new HttpsError("invalid-argument", "Incrément de pièces invalide.");
    }
    const current = Number(targetData.piecesConfectionneesCount) || 0;
    if (delta > 0) {
      await targetRef.update({ piecesConfectionneesCount: FieldValue.increment(delta) });
      return { ok: true, action: "record_crafted_costume_piece", targetUserId: targetUid, piecesConfectionneesCount: current + delta };
    }
    const clamped = Math.max(0, current + delta);
    await targetRef.update({ piecesConfectionneesCount: clamped });
    return { ok: true, action: "record_crafted_costume_piece", targetUserId: targetUid, piecesConfectionneesCount: clamped };
  }

  const rawCount = Number(payload.count);
  if (!Number.isFinite(rawCount)) {
    throw new HttpsError("invalid-argument", "Compteur de pièces invalide.");
  }
  const sanitizedCount = Math.max(0, Math.trunc(rawCount));
  await targetRef.update({ piecesConfectionneesCount: sanitizedCount });
  return { ok: true, action: "record_crafted_costume_piece", targetUserId: targetUid, piecesConfectionneesCount: sanitizedCount };
}

/**
 * Traitement métier principal de `manageWardrobeDomain` (instance `db` injectable pour tests).
 */
async function handleManageWardrobeDomain({ db, request }) {
  const callerUid = request?.auth?.uid;
  if (!callerUid) {
    throw new HttpsError("unauthenticated", "Authentification requise.");
  }

  const payload = request?.data && typeof request.data === "object" ? request.data : {};
  const action = String(payload.action || "").trim();
  if (!action) {
    throw new HttpsError("invalid-argument", "Action requise.");
  }

  const callerSnap = await db.collection("users").doc(callerUid).get();
  if (!callerSnap.exists) {
    throw new HttpsError("permission-denied", "Profil utilisateur introuvable.");
  }
  const callerData = callerSnap.data() || {};
  const isSystemAdmin = callerData.isSystemAdmin === true;
  if (!isSystemAdmin && !isActiveMemberRecord(callerData)) {
    throw new HttpsError("permission-denied", "Compte inactif, archivé ou en attente de validation.");
  }

  const ctx = { db, action, payload, callerData, callerUid, isSystemAdmin };

  if (action === "record_crafted_costume_piece") {
    return executeRecordCraftedCostumePiece(ctx);
  }
  if (Object.prototype.hasOwnProperty.call(WARDROBE_CRUD_SPECS, action)) {
    return executeWardrobeCrudAction(ctx);
  }
  if (WARDROBE_SUPPLIES_TOOLS_ACTIONS.has(action)) {
    return executeWardrobeSuppliesToolsAction(ctx);
  }

  throw new HttpsError("invalid-argument", `Action manageWardrobeDomain non reconnue : ${action}`);
}

/** Fabrique la Cloud Function callable `manageWardrobeDomain` (codebase `default`). */
function createManageWardrobeDomain() {
  return onCall({ cors: true }, (request) => handleManageWardrobeDomain({ db: getFirestore(), request }));
}

module.exports = {
  handleManageWardrobeDomain,
  createManageWardrobeDomain
};
