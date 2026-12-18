/**
 * Politique métier serveur pour le circuit de validation pair-à-pair du Studio Social :
 * normalisation de `studioValidationConfig`, contrôles d'habilitation et salons statutaires.
 */

const { isTransversalSupervisor } = require("./logisticsLutheriePolicyHelper");
const {
  hasActiveCommsGroupContext,
  canManageStudioSettings
} = require("./commsStudioVitrinePolicyHelper");
const {
  foldTag,
  extractTagId,
  memberExplicitlyHasReviewerTag,
  resolveEligibleValidators
} = require("./studioValidationTagMatcherHelper");

const ALLOWED_AUTO_VALIDATE_HOURS = [0, 24, 48, 72, 168];
const DEFAULT_AUTO_VALIDATE_HOURS = 48;
const DEFAULT_APPROVAL_MODE = "unanimity";
const FALLBACK_REVIEWER_KEYWORDS = ["communiquant", "communicante", "communication", "studio"];
const STATUTORY_LOCKED_NAMES = ["bureau", "ca", "c.a", "c.a.", "conseil", "conseil d'administration"];
const FORCE_APPROVE_ROLES = ["mestre", "admin", "super-admin", "superadmin"];
const ALLOWED_FACEBOOK_LAYOUT_IDS = [
  "cols-2",
  "rows-2",
  "left-1-2",
  "top-1-2",
  "cols-3",
  "grid-2x2",
  "top-1-3",
  "left-1-3",
  "classic-2-3"
];

/** Valide un identifiant de gabarit multi-photos Facebook contre la liste blanche autorisée. */
function sanitizeFacebookLayout(raw) {
  const clean = typeof raw === "string" ? raw.trim() : "";
  return ALLOWED_FACEBOOK_LAYOUT_IDS.includes(clean) ? clean : null;
}

/** Normalise la configuration `studioValidationConfig` d'une association avec repli automatique. */
function normalizeStudioValidationConfig(assocData = {}) {
  const raw = assocData?.studioValidationConfig && typeof assocData.studioValidationConfig === "object"
    ? assocData.studioValidationConfig
    : {};
  const tagsDisponibles = Array.isArray(assocData?.tagsDisponibles)
    ? assocData.tagsDisponibles
    : (Array.isArray(assocData?.tags) ? assocData.tags : []);

  let reviewerTags = Array.isArray(raw.reviewerTags)
    ? raw.reviewerTags.map(extractTagId).filter(Boolean)
    : [];

  if (reviewerTags.length === 0) {
    const matriceTags = assocData?.permissionsMatrice?.["studio-social"];
    if (Array.isArray(matriceTags) && matriceTags.length > 0) {
      reviewerTags = matriceTags.map(extractTagId).filter(Boolean);
    }
  }

  if (reviewerTags.length === 0) {
    reviewerTags = tagsDisponibles
      .filter((item) => {
        const aliases = typeof item === "string"
          ? [item]
          : [item?.id, item?.nomM, item?.nomF, item?.name];
        return aliases.some((a) => FALLBACK_REVIEWER_KEYWORDS.some((kw) => foldTag(a).includes(kw)));
      })
      .map(extractTagId)
      .filter(Boolean);
  }

  const parsedHours = Number(raw.autoValidateHours);
  const autoValidateHours = ALLOWED_AUTO_VALIDATE_HOURS.includes(parsedHours)
    ? parsedHours
    : DEFAULT_AUTO_VALIDATE_HOURS;

  return {
    reviewerTags: Array.from(new Set(reviewerTags)),
    channelId: typeof raw.channelId === "string" ? raw.channelId.trim() : "",
    approvalMode: raw.approvalMode === "first_peer" ? "first_peer" : DEFAULT_APPROVAL_MODE,
    autoValidateHours
  };
}

/** Vérifie l'habilitation à modifier la configuration du circuit de validation Studio. */
function canCallerManageValidationConfig({ callerData, assocData, targetGroupId }) {
  if (!hasActiveCommsGroupContext(callerData, targetGroupId)) return false;
  return isTransversalSupervisor(callerData) || canManageStudioSettings({ callerData, assocData, targetGroupId });
}

/** Vérifie l'habilitation à soumettre une publication Studio Social. */
function canCallerSubmitStudioValidation({ callerData, assocData, targetGroupId }) {
  if (!hasActiveCommsGroupContext(callerData, targetGroupId)) return false;
  if (canManageStudioSettings({ callerData, assocData, targetGroupId })) return true;
  const cfg = normalizeStudioValidationConfig(assocData);
  const tagsDisponibles = assocData?.tagsDisponibles || assocData?.tags || [];
  return memberExplicitlyHasReviewerTag(callerData, cfg.reviewerTags, tagsDisponibles);
}

/** Vérifie l'habilitation à forcer la validation (auteur, Mestre, Admin ou Super-Admin). */
function canCallerForceApprove({ callerUid, callerData, redacteurId }) {
  if (callerUid && redacteurId && callerUid === redacteurId) return true;
  if (callerData?.isSystemAdmin === true) return true;
  const role = foldTag(callerData?.role);
  const official = foldTag(callerData?.roleOfficiel);
  return FORCE_APPROVE_ROLES.includes(role) || FORCE_APPROVE_ROLES.includes(official);
}

/** Vérifie si un salon Porte-Voix est un salon statutaire verrouillé (`#bureau`, `#ca`). */
function isStatutoryLockedChannel(channelData = {}) {
  const name = foldTag(channelData.name);
  const readRoles = Array.isArray(channelData.readRoles) ? channelData.readRoles.map(foldTag) : [];
  if (readRoles.includes("all") || readRoles.includes("membre")) return false;
  return STATUTORY_LOCKED_NAMES.includes(name);
}

module.exports = {
  ALLOWED_AUTO_VALIDATE_HOURS,
  DEFAULT_AUTO_VALIDATE_HOURS,
  DEFAULT_APPROVAL_MODE,
  ALLOWED_FACEBOOK_LAYOUT_IDS,
  sanitizeFacebookLayout,
  foldTag,
  extractTagId,
  normalizeStudioValidationConfig,
  memberExplicitlyHasReviewerTag,
  resolveEligibleValidators,
  canCallerManageValidationConfig,
  canCallerSubmitStudioValidation,
  canCallerForceApprove,
  isStatutoryLockedChannel
};
