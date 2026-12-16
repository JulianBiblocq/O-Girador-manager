/**
 * Politique d'autorisation et validation des charges utiles pour `manageTrombinoscopePhoto`.
 * Garantit l'isolation multi-tenant (`groupId` insensible à la casse), la résolution
 * des badges (`permissionsMatrice['trombinoscope-photo']` + BFS `inheritsFrom`)
 * et la hiérarchie stricte des verrous `self` vs `photographer`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("../helpers/associationEmailGuardHelper");

const MAX_PHOTO_BYTES = Math.floor(1.5 * 1024 * 1024);
const ADMIN_ROLES = ["super-admin", "mestre", "admin"];
const DEFAULT_PHOTOGRAPHER_TOKENS = ["photographe", "fotografo", "fotografa"];

/** Normalise un jeton en minuscules sans accents ni espaces superflus. */
function normalizeToken(value) {
  return String(value || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
}

/** Normalise un identifiant de groupe (`groupId`) en minuscules. */
function normalizeGroupId(value) {
  return String(value || "").trim().toLowerCase();
}

/** Résout le document d'association de manière insensible à la casse (`Samambaia` / `samambaia`). */
async function resolveCanonicalAssociation(db, rawGroupId) {
  const clean = String(rawGroupId || "").trim();
  if (!clean) return { assocId: null, assocData: {} };
  const lower = clean.toLowerCase();
  const cap = lower.charAt(0).toUpperCase() + lower.slice(1);
  for (const candidate of new Set([clean, lower, cap])) {
    const snap = await db.collection("associations").doc(candidate).get();
    if (snap && snap.exists) return { assocId: snap.id, assocData: snap.data() || {} };
  }
  return { assocId: lower, assocData: {} };
}

/** Valide qu'une data-URL est une image `image/jpeg` ou `image/webp` < 1.5 Mo. */
function parseAndValidateImageBase64(imageBase64) {
  if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
    throw new HttpsError("invalid-argument", "Image Base64 manquante.");
  }
  const match = imageBase64.trim().match(/^data:(image\/(?:jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new HttpsError("invalid-argument", "Format d'image invalide (JPEG ou WebP requis).");
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (!buffer || buffer.length === 0 || buffer.length >= MAX_PHOTO_BYTES) {
    throw new HttpsError("invalid-argument", "L'image décodée doit peser moins de 1.5 Mo.");
  }
  return { contentType: match[1].toLowerCase(), buffer };
}

function resolvePhotographerBadgeAccess(callerData, assocData) {
  const mergedTags = [
    ...(Array.isArray(callerData?.tags) ? callerData.tags : []),
    ...(Array.isArray(callerData?.badges) ? callerData.badges : []),
    ...(Array.isArray(callerData?.etiquettes) ? callerData.etiquettes : [])
  ];
  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const rawList = extractNormalizedCallerTagStrings({ ...callerData, tags: mergedTags }, assocTags);
  const actorBadges = new Set(rawList.map(normalizeToken).filter(Boolean));
  if (actorBadges.size === 0) return false;

  const configured = assocData?.permissionsMatrice?.["trombinoscope-photo"];
  if (configured !== undefined) {
    if (!Array.isArray(configured) || configured.length === 0) return false;
    const allowed = configured
      .map((e) => normalizeToken(typeof e === "string" ? e : (e?.id || e?.nom || e?.name || e?.nomM || e?.nomF)))
      .filter(Boolean);
    return allowed.includes("all") || allowed.some((tok) => actorBadges.has(tok));
  }
  return DEFAULT_PHOTOGRAPHER_TOKENS.some((tok) => actorBadges.has(tok));
}

/** Construit le contexte RBAC vérifié pour l'appelant et la cible. */
function resolveActorContext({ callerUid, callerData, targetUid, targetData, assocData }) {
  if (!callerData || (callerData.isSystemAdmin !== true && !isActiveMemberRecord(callerData))) {
    throw new HttpsError("permission-denied", "Compte appelant inactif, archivé ou en attente.");
  }
  const callerGroup = normalizeGroupId(callerData.groupId);
  const targetGroup = normalizeGroupId(targetData?.groupId);
  if (!callerGroup || !targetGroup || callerGroup !== targetGroup) {
    throw new HttpsError("permission-denied", "Cloisonnement multi-tenant : groupe différent ou manquant.");
  }

  const isOwnerOrParent =
    callerUid === targetUid ||
    (targetData?.isDependent === true && String(targetData?.managedBy || "").trim() === callerUid);
  const isAdminOrMestre =
    callerData.isSystemAdmin === true || ADMIN_ROLES.includes(normalizeToken(callerData.role));
  const isPhotographer = isAdminOrMestre || resolvePhotographerBadgeAccess(callerData, assocData);
  const isAuthorOfPhoto =
    Boolean(targetData?.photoURL) && String(targetData?.photoUpdatedByUid || "").trim() === callerUid;

  return { callerUid, targetUid, canonicalGroupId: callerGroup, isOwnerOrParent, isAdminOrMestre, isPhotographer, isAuthorOfPhoto };
}

/** Valide l'autorisation stricte selon l'action (`uploadPhoto`, `removePhoto`, `setPhotoOptOut`). */
function assertPhotoActionAuthorized({ action, actorCtx, targetData, optOut }) {
  const { isOwnerOrParent, isAdminOrMestre, isPhotographer, isAuthorOfPhoto } = actorCtx;
  if (action === "uploadPhoto") {
    if (isOwnerOrParent) return;
    if (isAdminOrMestre) {
      if (targetData?.noTrombiPhoto === true && targetData?.noTrombiPhotoBy === "self") {
        throw new HttpsError("permission-denied", "Ce membre a choisi de rester sans photo.");
      }
      return;
    }
    if (!isPhotographer || targetData?.noTrombiPhoto === true || (targetData?.photoURL && !isAuthorOfPhoto)) {
      throw new HttpsError("permission-denied", "Vous ne pouvez pas modifier la photo personnelle de ce membre.");
    }
    return;
  }
  if (action === "removePhoto") {
    if (!isOwnerOrParent && !isAdminOrMestre && (!isPhotographer || !isAuthorOfPhoto)) {
      throw new HttpsError("permission-denied", "Seul l'auteur de la photo, le membre ou un responsable peut la retirer.");
    }
    return;
  }
  if (action === "setPhotoOptOut") {
    if (typeof optOut !== "boolean") throw new HttpsError("invalid-argument", "Le paramètre optOut doit être un booléen.");
    if (optOut) {
      if (!isOwnerOrParent && (!isPhotographer || (targetData?.photoURL && !isAuthorOfPhoto))) {
        throw new HttpsError("permission-denied", "Impossible de masquer une photo personnelle choisie par le membre.");
      }
      return;
    }
    if (targetData?.noTrombiPhotoBy === "self" && !isOwnerOrParent && !isAdminOrMestre) {
      throw new HttpsError("permission-denied", "Seul le membre (ou un responsable) peut lever son choix personnel.");
    }
    if (!isOwnerOrParent && !isAdminOrMestre && !isPhotographer) {
      throw new HttpsError("permission-denied", "Droits insuffisants pour modifier ce statut.");
    }
    return;
  }
  throw new HttpsError("invalid-argument", `Action non reconnue : ${action}`);
}

module.exports = {
  MAX_PHOTO_BYTES,
  normalizeToken,
  normalizeGroupId,
  resolveCanonicalAssociation,
  parseAndValidateImageBase64,
  resolveActorContext,
  assertPhotoActionAuthorized
};
