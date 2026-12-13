/**
 * Règles pures RBAC Piste A et validation stricte de charge utile pour le Plan de scène.
 * Partagé par `eventStageLayoutActionHelper.js` afin de maintenir chaque module sous 130 lignes utiles.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");

const STAGE_EXEC_ROLES = [
  "super-admin", "superadmin", "admin", "mestre", "bureau",
  "president", "président", "presidente", "présidente"
];

const MESTRE_FALLBACK_KEYWORDS = [
  "mestre", "mestria", "direction", "artistique", "scène", "scene", "chef de pupitre"
];

const MAX_PLACEMENTS = 300;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Normalise une liste de badges issue de `permissionsMatrice`. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => String(typeof tag === "string" ? tag : (tag?.id || tag?.nomF || tag?.nomM || "")).toLowerCase().trim())
    .filter(Boolean);
}

/** Vérifie si le rôle ou un badge effectif figure dans une liste autorisée de la matrice. */
function matchesMatriceList(allowedTags, role, callerTags) {
  if (allowedTags.length === 0) return false;
  if (allowedTags.includes("all")) return true;
  if (role && allowedTags.includes(role)) return true;
  return allowedTags.some((allowed) => callerTags.includes(allowed));
}

/**
 * Évalue l'autorisation Piste A de modification/publication du Plan de scène.
 *
 * @param {Object} params
 * @param {Object} params.callerData Profil Firestore de l'appelant
 * @param {Object} params.assocData Document `/associations/{groupId}`
 * @returns {boolean} true si l'appelant est autorisé
 */
function canCallerManageStageLayout({ callerData, assocData }) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  if (!isActiveMemberRecord(callerData)) return false;

  const role = String(callerData.role || "").toLowerCase().trim();
  if (STAGE_EXEC_ROLES.includes(role)) return true;

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const matrice = assocData?.permissionsMatrice;
  const stageTabTags = normalizeMatriceTags(matrice?.["mestre-stage-layout"]);
  const mestrePoleTags = normalizeMatriceTags(matrice?.mestre);

  if (matchesMatriceList(stageTabTags, role, callerTags) || matchesMatriceList(mestrePoleTags, role, callerTags)) {
    return true;
  }

  // Repli hors matrice restreinte uniquement si ni `mestre` ni `mestre-stage-layout` ne sont restreints
  if (stageTabTags.length > 0 || mestrePoleTags.length > 0) return false;
  if (role === "prof-danse" || role === "prof_danse") return true;

  return callerTags.some((tag) => MESTRE_FALLBACK_KEYWORDS.some((kw) => tag === kw || tag.includes(kw)));
}

/** Valide un entier borné ou lève `invalid-argument`. */
function assertBoundedInt(value, min, max, fieldName) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new HttpsError("invalid-argument", `Champ '${fieldName}' invalide (entier entre ${min} et ${max} attendu).`);
  }
  return value;
}

/** Valide et assainit le champ `staggeredRows` (booléen ou liste bornée d'index de rangs). */
function sanitizeStaggeredRows(rawValue) {
  if (rawValue === undefined) return [];
  if (typeof rawValue === "boolean") return rawValue;
  if (!Array.isArray(rawValue) || rawValue.length > 25) {
    throw new HttpsError("invalid-argument", "Champ 'staggeredRows' invalide.");
  }
  return rawValue.map((item) => {
    const num = typeof item === "number" ? item : Number(item);
    if (!Number.isInteger(num) || num < -10 || num > 20) {
      throw new HttpsError("invalid-argument", "Index de rangée en quinconce invalide.");
    }
    return num;
  });
}

/** Valide et assainit le dictionnaire `placements` borné ({ row, col, voice? }). */
function sanitizePlacements(rawPlacements, bounds) {
  if (!rawPlacements || typeof rawPlacements !== "object" || Array.isArray(rawPlacements)) {
    throw new HttpsError("invalid-argument", "Champ 'placements' invalide.");
  }
  const entries = Object.entries(rawPlacements);
  if (entries.length > MAX_PLACEMENTS) {
    throw new HttpsError("invalid-argument", `Trop de placements (maximum ${MAX_PLACEMENTS}).`);
  }

  const clean = {};
  const maxCol = Math.max(bounds.cols, bounds.danceCols);
  for (const [memberId, pos] of entries) {
    const cleanId = String(memberId || "").trim();
    if (!cleanId || cleanId.length > 128 || FORBIDDEN_KEYS.has(cleanId)) {
      throw new HttpsError("invalid-argument", "Identifiant de participant invalide dans 'placements'.");
    }
    if (!pos || typeof pos !== "object" || Array.isArray(pos)) {
      throw new HttpsError("invalid-argument", "Entrée de placement invalide.");
    }
    const row = assertBoundedInt(pos.row, -bounds.danceRows, bounds.rows, "placements.row");
    const col = assertBoundedInt(pos.col, 0, maxCol, "placements.col");
    const item = { row, col };

    if (pos.voice !== undefined) {
      if (pos.voice === null) {
        item.voice = null;
      } else if (typeof pos.voice === "string") {
        const cleanVoice = pos.voice.trim();
        if (cleanVoice.length > 64) {
          throw new HttpsError("invalid-argument", "Champ 'placements.voice' trop long.");
        }
        if (cleanVoice) item.voice = cleanVoice;
      } else {
        throw new HttpsError("invalid-argument", "Champ 'placements.voice' invalide.");
      }
    }
    clean[cleanId] = item;
  }
  return clean;
}

/** Valide et assainit intégralement la charge utile de `saveEventStageLayout`. */
function validateStageLayoutPayload(rawData) {
  const payload = rawData && typeof rawData === "object" ? rawData : {};
  const eventId = String(payload.eventId || "").trim();
  if (!eventId || eventId.length > 128 || eventId.includes("/")) {
    throw new HttpsError("invalid-argument", "Identifiant d'événement invalide.");
  }

  const hasStageLayout = payload.stageLayout !== undefined;
  const hasPublishedFlag = payload.isStageLayoutPublished !== undefined;
  if (!hasStageLayout && !hasPublishedFlag) {
    throw new HttpsError("invalid-argument", "Aucune donnée de plan de scène à enregistrer.");
  }
  if (hasPublishedFlag && typeof payload.isStageLayoutPublished !== "boolean") {
    throw new HttpsError("invalid-argument", "Champ 'isStageLayoutPublished' booléen attendu.");
  }

  let stageLayout;
  if (hasStageLayout) {
    const rawLayout = payload.stageLayout;
    if (!rawLayout || typeof rawLayout !== "object" || Array.isArray(rawLayout)) {
      throw new HttpsError("invalid-argument", "Objet 'stageLayout' invalide.");
    }
    const rows = assertBoundedInt(rawLayout.rows, 1, 20, "rows");
    const cols = assertBoundedInt(rawLayout.cols, 1, 20, "cols");
    const danceRows = rawLayout.danceRows === undefined ? 1 : assertBoundedInt(rawLayout.danceRows, 0, 10, "danceRows");
    const danceCols = rawLayout.danceCols === undefined ? cols : assertBoundedInt(rawLayout.danceCols, 1, 20, "danceCols");
    const staggeredRows = sanitizeStaggeredRows(rawLayout.staggeredRows);
    const placements = sanitizePlacements(rawLayout.placements || {}, { rows, cols, danceRows, danceCols });
    stageLayout = { rows, cols, danceRows, danceCols, staggeredRows, placements };
  }

  return {
    eventId,
    stageLayout,
    isStageLayoutPublished: hasPublishedFlag ? payload.isStageLayoutPublished : undefined
  };
}

module.exports = {
  canCallerManageStageLayout,
  validateStageLayoutPayload
};
