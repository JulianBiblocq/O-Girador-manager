/**
 * Contrôle d'accès serveur des actions logistiques d'un événement (covoiturage, bac costumes).
 * Reproduit côté Admin SDK la résolution de `permissionsMatrice` + héritage récursif BFS
 * `inheritsFrom` déjà utilisée par `canAccessPole` / `canAccessTabPermission` (permissionUtils.js).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");

const EXEC_ROLES = [
  "admin",
  "mestre",
  "super-admin",
  "superadmin",
  "bureau",
  "president",
  "président",
  "presidente",
  "présidente"
];

const EXEC_TAGS = ["mestre", "admin", "bureau", "president", "président", "presidente", "présidente", "direction"];

const AGENDA_MATRICE_KEYS = ["agenda", "studio-events", "mestre-events", "events"];

/** Mots-clés de repli par pôle lorsque la matrice n'est pas restreinte (alignés sur POLE_ALLOWED_KEYWORDS). */
const POLE_KEYWORDS = {
  logistique: ["logistique", "covoiturage", "matériel", "materiel", "inventaire", "instruments", "commandes", "trésorier", "trésorière"],
  costumerie: ["costume", "costumes", "costumière", "couture", "couturier", "tailleur", "habillage", "vestiaire"]
};

/** Profils d'accès : pôles et onglets de la matrice ouvrant chaque famille d'actions. */
const ACCESS_PROFILES = {
  carpool: {
    poles: ["logistique"],
    tabs: ["logistics-carpool"]
  },
  wardrobe: {
    poles: ["costumerie", "logistique"],
    tabs: ["wardrobe-pieces", "wardrobe-projects", "wardrobe-models", "varal-costumerie", "logistics-kits"]
  }
};

/** Normalise un identifiant de groupe pour une comparaison insensible à la casse. */
function normalizeGroupId(value) {
  return String(value || "").trim().toLowerCase();
}

/** Normalise une liste de badges de la matrice (chaînes ou objets badge) en minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => String(typeof tag === "string" ? tag : (tag?.id || tag?.nomF || tag?.nomM || "")).toLowerCase().trim())
    .filter(Boolean);
}

/** Indique si l'un des badges effectifs de l'appelant figure dans la liste donnée. */
function hasAnyTag(callerTags, allowedTags) {
  return allowedTags.some((allowed) => callerTags.includes(allowed));
}

/** Indique si un badge de l'appelant contient l'un des mots-clés de repli. */
function matchesKeywords(callerTags, keywords) {
  return callerTags.some((tag) => keywords.some((keyword) => tag === keyword || tag.includes(keyword)));
}

/** Rôle exécutif (mestre, admin, bureau, président) via rôle système, rôle officiel ou badge. */
function isExecutiveCaller(callerData, callerTags) {
  const role = String(callerData.role || "").toLowerCase().trim();
  const officialRole = String(callerData.roleOfficiel || "").toLowerCase().trim();
  if (EXEC_ROLES.includes(role) || EXEC_ROLES.includes(officialRole)) return true;
  return callerTags.some((tag) => EXEC_TAGS.includes(tag));
}

/** Accès à un pôle : matrice restreinte prioritaire, sinon mots-clés de repli. */
function hasPoleAccess(pole, matrice, callerTags) {
  const restrictedTags = normalizeMatriceTags(matrice?.[pole]);
  if (restrictedTags.length > 0) return hasAnyTag(callerTags, restrictedTags);
  return matchesKeywords(callerTags, POLE_KEYWORDS[pole] || []);
}

/** Accès à un onglet précis déclaré dans la matrice. */
function hasTabAccess(tab, matrice, callerTags) {
  return hasAnyTag(callerTags, normalizeMatriceTags(matrice?.[tab]));
}

/**
 * Évalue si l'appelant peut agir sur la logistique d'un événement.
 *
 * @param {Object} params Contexte d'évaluation
 * @param {Object} params.callerData Profil Firestore de l'appelant
 * @param {Object} params.assocData Document `/associations/{groupId}`
 * @param {"carpool"|"wardrobe"} params.kind Famille d'actions
 * @returns {boolean} true si l'appelant est autorisé
 */
function canCallerManageEventLogistics({ callerData, assocData, kind }) {
  if (callerData.isSystemAdmin === true) return true;
  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  if (isExecutiveCaller(callerData, callerTags)) return true;

  const matrice = assocData?.permissionsMatrice;
  const agendaTags = AGENDA_MATRICE_KEYS.flatMap((key) => normalizeMatriceTags(matrice?.[key]));
  if (hasAnyTag(callerTags, agendaTags)) return true;

  const profile = ACCESS_PROFILES[kind];
  if (!profile) return false;
  if (
    profile.poles.some((pole) => hasPoleAccess(pole, matrice, callerTags)) ||
    profile.tabs.some((tab) => hasTabAccess(tab, matrice, callerTags))
  ) {
    return true;
  }
  if (kind === "carpool") {
    const isMatrixRestricted =
      normalizeMatriceTags(matrice?.logistique).length > 0 ||
      normalizeMatriceTags(matrice?.["logistics-carpool"]).length > 0;
    if (!isMatrixRestricted && matchesKeywords(callerTags, ["covoiturage", "convoi"])) {
      return true;
    }
  }
  return false;
}

/**
 * Charge le document association (identifiant exact, puis variante en minuscules).
 *
 * @param {import("firebase-admin/firestore").Firestore} db Instance Firestore Admin
 * @param {string} groupId Identifiant de groupe de l'événement
 */
async function loadAssociationSnap(db, groupId) {
  const exactSnap = await db.collection("associations").doc(groupId).get();
  const lowerGroupId = groupId.toLowerCase();
  if (exactSnap.exists || lowerGroupId === groupId) return exactSnap;
  return db.collection("associations").doc(lowerGroupId).get();
}

/**
 * Charge et valide l'appelant, l'événement et l'association (isolation multi-tenant incluse).
 *
 * @param {Object} params Paramètres
 * @param {import("firebase-admin/firestore").Firestore} params.db Instance Firestore Admin
 * @param {Object} params.request Requête callable
 * @param {string} params.eventId Identifiant de l'événement
 * @param {"carpool"|"wardrobe"} params.kind Famille d'actions
 * @returns {Promise<{eventRef: Object, eventData: Object, eventGroupId: string}>}
 */
async function authorizeEventLogistics({ db, request, eventId, kind }) {
  const callerUid = request.auth?.uid;
  if (!callerUid) {
    throw new HttpsError("unauthenticated", "Authentification requise.");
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

  const eventRef = db.collection("events").doc(eventId);
  const eventSnap = await eventRef.get();
  if (!eventSnap.exists) {
    throw new HttpsError("not-found", "Événement introuvable.");
  }
  const eventData = eventSnap.data() || {};
  const eventGroupId = String(eventData.groupId || "").trim();

  const payloadGroup = normalizeGroupId(request.data?.groupId);
  const sameGroup = normalizeGroupId(callerData.groupId) === normalizeGroupId(eventGroupId);
  const payloadMatches = !payloadGroup || payloadGroup === normalizeGroupId(eventGroupId);
  if (!isSystemAdmin && (!eventGroupId || !sameGroup || !payloadMatches)) {
    throw new HttpsError("permission-denied", "Accès refusé : association cible non autorisée.");
  }

  const assocSnap = eventGroupId ? await loadAssociationSnap(db, eventGroupId) : null;
  const assocData = assocSnap?.exists ? (assocSnap.data() || {}) : {};
  if (!canCallerManageEventLogistics({ callerData, assocData, kind })) {
    throw new HttpsError("permission-denied", "Droits insuffisants pour cette action logistique.");
  }
  return { eventRef, eventData, eventGroupId };
}

module.exports = {
  normalizeGroupId,
  canCallerManageEventLogistics,
  authorizeEventLogistics
};
