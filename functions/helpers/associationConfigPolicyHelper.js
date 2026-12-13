/**
 * Politique RBAC serveur cloisonnée pour la Configuration d'association (`manageAssociationConfig` — Lot 9.1).
 * Garantit :
 * - L'isolation stricte multi-tenant (`groupId` insensible à la casse) et le blocage du sas (`isActiveMemberRecord`).
 * - Le verrou anti-escalade strict : `permissionsMatrice`, `enabledModules`, `satelliteApps`,
 *   `ecosystemAccess` et `appAccess` (et `config-security`) sont réservés exclusivement
 *   à la Supervision Exécutive (`isSystemAdmin`, rôles exécutifs ou badge officiel Président / Bureau).
 * - L'accès délégué par section (`config-identity`, `config-profile`, `config-agenda`, `config-comms`, `config-modules`).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const { normalizeToken, normalizeGroupId } = require("./logisticsLutheriePolicyHelper");
const { loadTargetAssociation, assertSameGroupDoc } = require("./mestriaPedagogyPolicyHelper");

const CONFIG_SECTIONS = new Set([
  "config-identity",
  "config-profile",
  "config-agenda",
  "config-comms",
  "config-modules",
  "config-security"
]);

const EXECUTIVE_ONLY_FIELDS = new Set([
  "permissionsMatrice",
  "enabledModules",
  "satelliteApps",
  "ecosystemAccess",
  "appAccess"
]);

const EXECUTIVE_ROLES = new Set([
  "super-admin",
  "superadmin",
  "admin",
  "mestre",
  "president",
  "président",
  "presidente",
  "présidente",
  "bureau"
]);

const NON_EXEC_CONFIG_FALLBACK_KEYWORDS = [
  "config",
  "secrétaire",
  "secretaire",
  "secrétariat",
  "secretariat",
  "direction"
];

/** Normalise une entrée de `permissionsMatrice` en jetons minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => normalizeToken(typeof tag === "string" ? tag : (tag?.id || tag?.nomF || tag?.nomM)))
    .filter(Boolean);
}

/** Vérifie si un badge textuel correspond à un titre officiel Président ou Bureau (hors CA et hors super-admin). */
function isOfficialExecutiveTag(tagString) {
  const t = normalizeToken(tagString);
  if (!t || t.includes("super-admin") || t.includes("superadmin")) return false;
  if (t === "ca" || t === "c.a" || t === "c.a." || t.startsWith("ca ") || t.endsWith(" ca") || t.includes("conseil")) {
    return false;
  }
  return (
    t === "bureau" ||
    t.includes("bureau") ||
    t.includes("président") ||
    t.includes("president") ||
    t.includes("présidence") ||
    t.includes("presidence")
  );
}

/** Vérifie si l'appelant appartient à la Supervision Exécutive autorisée à toucher les champs système critiques. */
function isExecutiveConfigSupervisor(callerData, assocData = {}) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  const role = normalizeToken(callerData.role);
  const officialRole = normalizeToken(callerData.roleOfficiel);
  if (EXECUTIVE_ROLES.has(role) || EXECUTIVE_ROLES.has(officialRole)) return true;

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  return callerTags.some((tag) => isOfficialExecutiveTag(tag));
}

/** Vérifie que l'appelant est actif (hors sas) et rattaché au `groupId` cible. */
function hasActiveConfigGroupContext(callerData, targetGroupId) {
  if (!callerData || typeof callerData !== "object") return false;
  if (callerData.isSystemAdmin === true) return true;
  if (!isActiveMemberRecord(callerData)) return false;
  const normTarget = normalizeGroupId(targetGroupId);
  const normCaller = normalizeGroupId(callerData.groupId);
  return Boolean(normTarget && normCaller && normCaller === normTarget);
}

/** Évalue l'accès à une section de Configuration (`config-*`) sans jamais lever le verrou Exécutif sur `config-security`. */
function canManageConfigSection({ callerData, assocData = {}, targetGroupId, section }) {
  if (!CONFIG_SECTIONS.has(section)) return false;
  if (!hasActiveConfigGroupContext(callerData, targetGroupId || callerData?.groupId)) return false;
  if (isExecutiveConfigSupervisor(callerData, assocData)) return true;
  if (section === "config-security") return false;

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const matrice = assocData?.permissionsMatrice || {};
  const sectionTags = normalizeMatriceTags(matrice[section]);
  const poleTags = normalizeMatriceTags(matrice.config);

  if (sectionTags.length > 0 && (sectionTags.includes("all") || sectionTags.some((e) => callerTags.includes(e)))) {
    return true;
  }
  if (poleTags.length > 0 && (poleTags.includes("all") || poleTags.some((e) => callerTags.includes(e)))) {
    return true;
  }
  if (sectionTags.length > 0 || poleTags.length > 0) return false;

  return callerTags.some((tag) => NON_EXEC_CONFIG_FALLBACK_KEYWORDS.some((kw) => tag === kw || tag.includes(kw)));
}

/** Valide les droits d'écriture sur une section et applique le Verrou Anti-Escalade STRICT sur les champs critiques. */
function assertCanWriteConfigPatch({ callerData, assocData = {}, targetGroupId, section, assocPatch = {} }) {
  if (!CONFIG_SECTIONS.has(section)) {
    throw new HttpsError("invalid-argument", `Section de configuration non reconnue : ${section}`);
  }
  if (!hasActiveConfigGroupContext(callerData, targetGroupId || callerData?.groupId)) {
    throw new HttpsError("permission-denied", "Accès cross-tenant ou compte hors association active refusé.");
  }

  const keys = Object.keys(assocPatch || {});
  const touchesExecutiveField = section === "config-security" || keys.some((k) => EXECUTIVE_ONLY_FIELDS.has(k));
  if (touchesExecutiveField && !isExecutiveConfigSupervisor(callerData, assocData)) {
    throw new HttpsError(
      "permission-denied",
      "Verrou anti-escalade : la modification des droits d'accès ou des modules système est réservée à la Supervision Exécutive."
    );
  }

  if (!canManageConfigSection({ callerData, assocData, targetGroupId, section })) {
    throw new HttpsError("permission-denied", `Droits insuffisants pour modifier la section ${section}.`);
  }
}

module.exports = {
  CONFIG_SECTIONS,
  EXECUTIVE_ONLY_FIELDS,
  isExecutiveConfigSupervisor,
  hasActiveConfigGroupContext,
  canManageConfigSection,
  assertCanWriteConfigPatch,
  loadTargetAssociation,
  assertSameGroupDoc,
  normalizeGroupId,
  normalizeToken
};
