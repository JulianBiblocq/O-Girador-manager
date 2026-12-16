/**
 * Règles pures d'autorisation pour la gestion des portraits du Trombinoscope (Mode Studio).
 * Miroir exact de la politique serveur (`trombinoscopePhotoAuthHelper.js`),
 * évaluant strictement l'identité effective (`effectiveUser`) pour le Simulateur de vue.
 */

const ADMIN_ROLES = ['super-admin', 'mestre', 'admin'];
const DEFAULT_PHOTOGRAPHER_TOKENS = ['photographe', 'fotografo', 'fotografa'];

/** Normalise un jeton en minuscules sans accents ni espaces superflus. */
export function normalizeTrombiToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function extractBadgeTokens(rawList) {
  if (!Array.isArray(rawList)) return [];
  const tokens = [];
  rawList.forEach((entry) => {
    if (!entry) return;
    if (typeof entry === 'string') {
      const norm = normalizeTrombiToken(entry);
      if (norm) tokens.push(norm);
    } else if (typeof entry === 'object') {
      [entry.id, entry.nom, entry.name, entry.nomM, entry.nomF, entry.label].forEach((val) => {
        const norm = normalizeTrombiToken(val);
        if (norm) tokens.push(norm);
      });
    }
  });
  return tokens;
}

function isActorAdminOrMestre(actor) {
  if (!actor || typeof actor !== 'object') return false;
  if (actor.isSystemAdmin === true && actor.isSimulated !== true) return true;
  return ADMIN_ROLES.includes(normalizeTrombiToken(actor.role));
}

function resolvePhotoActionRoles({ actor, targetMember }) {
  if (!actor || !targetMember) return null;
  const actorUid = String(actor.uid || actor.id || '').trim();
  const targetUid = String(targetMember.uid || targetMember.id || '').trim();
  if (!actorUid || !targetUid) return null;

  const actorGroup = normalizeTrombiToken(actor.groupId);
  const targetGroup = normalizeTrombiToken(targetMember.groupId);
  if ((actorGroup || targetGroup) && actorGroup !== targetGroup) {
    return null;
  }

  const isOwnerOrParent =
    actorUid === targetUid ||
    (targetMember.isDependent === true && String(targetMember.managedBy || '').trim() === actorUid);
  const isAdminOrMestre = isActorAdminOrMestre(actor);
  const isAuthorOfCurrentPhoto =
    Boolean(targetMember.photoURL) &&
    String(targetMember.photoUpdatedByUid || '').trim() === actorUid;

  return { actorUid, targetUid, isOwnerOrParent, isAdminOrMestre, isAuthorOfCurrentPhoto };
}

/**
 * Détermine si `effectiveUser` est autorisé à activer le Mode Studio du Trombinoscope.
 * Évalue exclusivement `effectiveUser` (compatible Simulateur de vue).
 */
export function canUseTrombiStudio(effectiveUser, permissionsMatrice) {
  if (!effectiveUser || typeof effectiveUser !== 'object') return false;
  if (isActorAdminOrMestre(effectiveUser)) return true;

  const userBadges = new Set([
    ...extractBadgeTokens(effectiveUser.tags),
    ...extractBadgeTokens(effectiveUser.badges),
    ...extractBadgeTokens(effectiveUser.etiquettes)
  ]);
  if (userBadges.size === 0) return false;

  const matrice = permissionsMatrice && typeof permissionsMatrice === 'object' ? permissionsMatrice : {};
  const configured = matrice['trombinoscope-photo'];
  if (configured !== undefined) {
    if (!Array.isArray(configured) || configured.length === 0) return false;
    const allowedTokens = extractBadgeTokens(configured);
    return allowedTokens.includes('all') || allowedTokens.some((tok) => userBadges.has(tok));
  }

  return DEFAULT_PHOTOGRAPHER_TOKENS.some((tok) => userBadges.has(tok));
}

/** Autorisation d'ajout ou remplacement de photo pour `targetMember`. */
export function canUploadMemberTrombiPhoto({ actor, targetMember, isStudioAuthorized = false }) {
  const ctx = resolvePhotoActionRoles({ actor, targetMember });
  if (!ctx) return false;
  if (ctx.isOwnerOrParent) return true;
  if (ctx.isAdminOrMestre) {
    return !(targetMember.noTrombiPhoto === true && targetMember.noTrombiPhotoBy === 'self');
  }
  if (!isStudioAuthorized) return false;
  if (targetMember.noTrombiPhoto === true) return false;
  return !targetMember.photoURL || ctx.isAuthorOfCurrentPhoto;
}

/** Autorisation de suppression du portrait de `targetMember`. */
export function canRemoveMemberTrombiPhoto({ actor, targetMember, isStudioAuthorized = false }) {
  const ctx = resolvePhotoActionRoles({ actor, targetMember });
  if (!ctx) return false;
  if (ctx.isOwnerOrParent || ctx.isAdminOrMestre) return true;
  if (!isStudioAuthorized) return false;
  return ctx.isAuthorOfCurrentPhoto;
}

/** Autorisation d'activation ou désactivation du verrou « Rester sans photo ». */
export function canToggleMemberTrombiOptOut({ actor, targetMember, isStudioAuthorized = false, nextOptOut }) {
  const ctx = resolvePhotoActionRoles({ actor, targetMember });
  if (!ctx) return false;
  const wantOptOut = typeof nextOptOut === 'boolean' ? nextOptOut : !Boolean(targetMember.noTrombiPhoto);

  if (wantOptOut) {
    if (ctx.isOwnerOrParent) return true;
    if (!ctx.isAdminOrMestre && !isStudioAuthorized) return false;
    return !targetMember.photoURL || ctx.isAuthorOfCurrentPhoto;
  }

  if (targetMember.noTrombiPhotoBy === 'self') {
    return ctx.isOwnerOrParent || ctx.isAdminOrMestre;
  }
  return ctx.isOwnerOrParent || ctx.isAdminOrMestre || Boolean(isStudioAuthorized);
}
