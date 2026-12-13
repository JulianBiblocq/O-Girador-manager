/**
 * Politique RBAC Piste B unifiée côté serveur pour les événements Agenda (`manageAgendaEvent`).
 * Aligne gestion complète (`hasFullAgendaAccess`), isolation stricte `CA ➔ reunion`,
 * anti-escalade sur mutation de `type` et exception Rédacteur de Compte-Rendu.
 */

const { extractNormalizedCallerTagStrings } = require("../auth/memberAccessAuthHelper");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");
const { normalizeGroupId } = require("./eventLogisticsAccessHelper");

const FULL_AGENDA_EXEC_ROLES = [
  "super-admin", "superadmin", "admin", "mestre", "bureau",
  "president", "président", "presidente", "présidente", "secretaire", "secrétaire"
];
const AGENDA_MATRICE_KEYS = ["agenda", "studio-events", "mestre-events", "events"];
const REUNION_MATRICE_KEYS = ["reunion-manager", "ca-reunions", "gouvernance"];
const AGENDA_FALLBACK_KEYWORDS = [
  "bureau", "président", "présidente", "présidence", "admin", "direction",
  "secrétaire", "secretaire", "secrétariat", "secretariat"
];
const REPORT_ONLY_EXACT_FIELDS = new Set([
  "pointsOrdreDuJour", "propositionsCR", "suggestionsOrdreDuJour", "updatedAt", "autoValidateAfter7Days"
]);

/** Normalise un type d'événement Agenda en minuscule trimmé. */
function normalizeEventType(rawType) {
  return String(rawType || "").toLowerCase().trim();
}

/** Normalise une entrée de `permissionsMatrice` en tableau de chaînes minuscules. */
function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((tag) => String(typeof tag === "string" ? tag : (tag?.id || tag?.nomF || tag?.nomM || "")).toLowerCase().trim())
    .filter(Boolean);
}

/** Indique si un libellé de badge désigne le Conseil d'Administration (CA) sans faux positif. */
function isCaOnlyTag(tagString) {
  const t = normalizeEventType(tagString);
  if (!t) return false;
  if (["ca", "c.a", "c.a.", "conseil d'administration", "administrateur ca", "membre ca"].includes(t)) {
    return true;
  }
  return /(?:^|[\s/_-])ca(?:$|[\s/_-])/i.test(t);
}

/** Correspondance par mot-clé sécurisée (anti-faux-positif `super-admin` et `ca`). */
function matchesKeywordSafe(tagString, keyword) {
  const t = normalizeEventType(tagString);
  const kw = normalizeEventType(keyword);
  if (!t || !kw) return false;
  if (kw === "admin") {
    if (t.includes("super-admin") || t.includes("superadmin")) return false;
    return ["admin", "administrateur", "administratrice"].includes(t) ||
      t.startsWith("admin ") || t.endsWith(" admin") ||
      t.includes("administrateur") || t.includes("administratrice");
  }
  if (kw === "bureau") {
    if (isCaOnlyTag(t)) return false;
    return t === "bureau" || t.includes("bureau") || t.includes("président") || t.includes("présidente") || t.includes("présidence");
  }
  return t === kw || t.includes(kw);
}

/** Vérifie si un rôle ou badge effectif correspond aux clés de la matrice. */
function matchesAnyMatriceKey(matrice, keys, role, callerTags) {
  const allowed = keys.flatMap((key) => normalizeMatriceTags(matrice?.[key]));
  if (allowed.length === 0) return { restricted: false, matched: false };
  const matched =
    allowed.includes("all") ||
    (Boolean(role) && allowed.includes(role)) ||
    allowed.some((entry) => callerTags.includes(entry));
  return { restricted: true, matched };
}

/** Indique si une clé de patch appartient au périmètre exclusif du Rédacteur de Compte-Rendu. */
function isReportOnlyField(fieldName) {
  const clean = String(fieldName || "").trim();
  return Boolean(clean) && (REPORT_ONLY_EXACT_FIELDS.has(clean) || clean.startsWith("compteRendu"));
}

/** Indique si un objet de mise à jour ne touche exclusivement que des champs Compte-Rendu / ODJ. */
function isReportOnlyUpdates(updates) {
  if (!updates || typeof updates !== "object" || Array.isArray(updates)) return false;
  const keys = Object.keys(updates);
  return keys.length > 0 && keys.every((key) => isReportOnlyField(key));
}

/** Construit un descripteur d'accès Agenda normalisé. */
function makeAccess(active, groupOk, hasFullAgendaAccess, hasReunionOnlyAccess) {
  return { active, groupOk, hasFullAgendaAccess, hasReunionOnlyAccess };
}

/**
 * Résout le niveau d'accès Agenda d'un appelant sur une association donnée :
 * gestion complète (`hasFullAgendaAccess`) ou accès restreint aux réunions (`hasReunionOnlyAccess`).
 */
function resolveCallerAgendaAccess({ callerData, assocData = {}, targetGroupId = null }) {
  if (!callerData || typeof callerData !== "object") return makeAccess(false, false, false, false);
  if (callerData.isSystemAdmin === true) return makeAccess(true, true, true, false);
  if (!isActiveMemberRecord(callerData)) return makeAccess(false, false, false, false);

  const cleanTargetGroup = normalizeGroupId(targetGroupId);
  const callerGroup = normalizeGroupId(callerData.groupId);
  if (cleanTargetGroup && (!callerGroup || callerGroup !== cleanTargetGroup)) {
    return makeAccess(true, false, false, false);
  }

  const role = normalizeEventType(callerData.role);
  if (FULL_AGENDA_EXEC_ROLES.includes(role)) return makeAccess(true, true, true, false);

  const assocTags = assocData?.tagsDisponibles || assocData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const nonCaTags = callerTags.filter((tag) => !isCaOnlyTag(tag));
  const matrice = assocData?.permissionsMatrice;
  const isCaRole = role === "ca";

  const agendaMatrice = matchesAnyMatriceKey(matrice, AGENDA_MATRICE_KEYS, isCaRole ? "" : role, nonCaTags);
  if (agendaMatrice.matched) return makeAccess(true, true, true, false);

  if (!agendaMatrice.restricted && nonCaTags.some((tag) => AGENDA_FALLBACK_KEYWORDS.some((kw) => matchesKeywordSafe(tag, kw)))) {
    return makeAccess(true, true, true, false);
  }

  const reunionMatrice = matchesAnyMatriceKey(matrice, REUNION_MATRICE_KEYS, role, callerTags);
  const hasReunionOnly = reunionMatrice.matched || (!reunionMatrice.restricted && (isCaRole || callerTags.some(isCaOnlyTag)));
  return makeAccess(true, true, false, hasReunionOnly);
}

/**
 * Évalue si un appelant est autorisé à exécuter une action CRUD Agenda sur un événement cible.
 * Applique l'anti-escalade `existingType` / `nextType` pour les profils `CA ➔ reunion`
 * et l'exception Rédacteur désigné (`eventDoc.redacteurId === callerUid`) sur `update_event`.
 */
function canCallerManageAgendaEvent({
  callerData,
  assocData = {},
  eventGroupId = null,
  existingType = null,
  nextType = null,
  action = "update_event",
  callerUid = null,
  eventDoc = null,
  updates = null
}) {
  const access = resolveCallerAgendaAccess({ callerData, assocData, targetGroupId: eventGroupId });
  if (!access.active || !access.groupOk) {
    return { allowed: false, reason: "inactive_or_wrong_group", isReportRedacteurOnly: false };
  }
  if (access.hasFullAgendaAccess) {
    return { allowed: true, reason: "full_agenda_access", isReportRedacteurOnly: false };
  }

  const normExisting = existingType !== null && existingType !== undefined ? normalizeEventType(existingType) : null;
  const normNext = nextType !== null && nextType !== undefined ? normalizeEventType(nextType) : null;

  if (access.hasReunionOnlyAccess) {
    if (action === "create_event" || action === "batch_create_events") {
      return { allowed: normNext === "reunion", reason: "reunion_only_create", isReportRedacteurOnly: false };
    }
    if (action === "delete_event") {
      return { allowed: normExisting === "reunion", reason: "reunion_only_delete", isReportRedacteurOnly: false };
    }
    const existingIsReunion = normExisting === "reunion";
    const nextIsSafe = normNext === null || normNext === "" || normNext === "reunion";
    return { allowed: existingIsReunion && nextIsSafe, reason: "reunion_only_update", isReportRedacteurOnly: false };
  }

  if (action === "update_event" && callerUid && eventDoc && eventDoc.redacteurId === callerUid) {
    const allowedReportOnly = isReportOnlyUpdates(updates);
    return { allowed: allowedReportOnly, reason: "designated_report_redacteur", isReportRedacteurOnly: allowedReportOnly };
  }

  return { allowed: false, reason: "insufficient_permissions", isReportRedacteurOnly: false };
}

module.exports = {
  normalizeEventType,
  isCaOnlyTag,
  isReportOnlyField,
  isReportOnlyUpdates,
  resolveCallerAgendaAccess,
  canCallerManageAgendaEvent
};
