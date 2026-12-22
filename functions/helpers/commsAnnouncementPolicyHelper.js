/**
 * Politique RBAC serveur pour le Mégaphone (`announcements`).
 * Parité stricte avec `canPublishAnnonces` (`src/utils/permissionUtils.js`) :
 * rôles/badges exécutifs, matrice `annonces-publish` / `annonces` et héritage BFS `inheritsFrom`.
 */

const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { hasActiveCommsGroupContext } = require("./commsStudioVitrinePolicyHelper");

const EXEC_ROLE_TOKENS = new Set([
  "super-admin",
  "superadmin",
  "admin",
  "mestre",
  "bureau",
  "president",
  "presidente",
  "presidence",
  "direction"
]);

/** Normalise un jeton en minuscules sans accents pour comparaison fiable. */
function foldToken(val) {
  return String(val || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Vérifie si un badge normalisé correspond à un rôle exécutif sans faux positifs (`super-admin`, `ca`). */
function isExecutiveBadge(foldedTag) {
  if (!foldedTag || foldedTag.includes("super-admin") || foldedTag.includes("superadmin")) {
    return false;
  }
  if (
    foldedTag === "admin" ||
    foldedTag.includes("administrateur") ||
    foldedTag.includes("administratrice")
  ) {
    return true;
  }
  if (foldedTag === "mestre" || foldedTag === "mestra" || foldedTag === "direction") {
    return true;
  }
  if (
    foldedTag === "bureau" ||
    foldedTag.includes("president") ||
    foldedTag.includes("presidence")
  ) {
    return true;
  }
  return false;
}

/** Extrait l'ensemble des jetons normalisés autorisés par une entrée `permissionsMatrice` et `tagsDisponibles`. */
function buildAllowedMatriceSet(rawEntries, assocTags = []) {
  const allowed = new Set();
  const addFolded = (value) => {
    const folded = foldToken(value);
    if (folded) allowed.add(folded);
  };

  let flatList = [];
  if (Array.isArray(rawEntries)) {
    flatList = rawEntries;
  } else if (rawEntries && typeof rawEntries === "object") {
    flatList = [
      ...(Array.isArray(rawEntries.read) ? rawEntries.read : []),
      ...(Array.isArray(rawEntries.write) ? rawEntries.write : [])
    ];
  }

  for (const item of flatList) {
    const keys = typeof item === "string"
      ? [item]
      : (item && typeof item === "object" ? [item.id, item.nomM, item.nomF, item.name] : []);
    keys.forEach(addFolded);

    for (const tagObj of Array.isArray(assocTags) ? assocTags : []) {
      if (!tagObj || typeof tagObj !== "object") continue;
      const objKeys = [tagObj.id, tagObj.nomM, tagObj.nomF, tagObj.name]
        .map(foldToken)
        .filter(Boolean);
      if (keys.some((k) => objKeys.includes(foldToken(k)))) {
        objKeys.forEach((ok) => allowed.add(ok));
      }
    }
  }
  return allowed;
}

/** Évalue le droit de publication Mégaphone en parité exacte avec `canPublishAnnonces`. */
function canCallerPublishAnnouncements({ callerData, assocData = {}, targetGroupId }) {
  if (!hasActiveCommsGroupContext(callerData, targetGroupId || callerData?.groupId)) {
    return false;
  }
  if (callerData.isSystemAdmin === true) {
    return true;
  }

  const roleToken = foldToken(callerData.role);
  const officialToken = foldToken(callerData.roleOfficiel);
  if (EXEC_ROLE_TOKENS.has(roleToken) || EXEC_ROLE_TOKENS.has(officialToken)) {
    return true;
  }

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags)
    .map(foldToken)
    .filter(Boolean);
  if (callerTags.some(isExecutiveBadge)) {
    return true;
  }

  const matrice = assocData?.permissionsMatrice;
  if (matrice && typeof matrice === "object") {
    const allowed = new Set([
      ...buildAllowedMatriceSet(matrice["annonces-publish"], assocTags),
      ...buildAllowedMatriceSet(matrice.annonces, assocTags)
    ]);
    if (allowed.size > 0 && (allowed.has("all") || callerTags.some((t) => allowed.has(t)))) {
      return true;
    }
  }
  return false;
}

module.exports = {
  foldToken,
  isExecutiveBadge,
  canCallerPublishAnnouncements
};
