/**
 * Politique RBAC Piste B unifiée côté client pour la gestion des événements Agenda.
 * Miroir exact de `functions/helpers/agendaEventPolicyHelper.js` sans dépendance circulaire.
 */

import { findTagObject, resolveEffectiveUserTags } from './tagUtils.js';

const FULL_AGENDA_EXEC_ROLES = [
  'super-admin', 'superadmin', 'admin', 'mestre', 'bureau',
  'president', 'président', 'presidente', 'présidente', 'secretaire', 'secrétaire'
];
const AGENDA_MATRICE_KEYS = ['agenda', 'studio-events', 'mestre-events', 'events'];
const REUNION_MATRICE_KEYS = ['reunion-manager', 'ca-reunions', 'gouvernance'];
const AGENDA_FALLBACK_KEYWORDS = [
  'bureau', 'président', 'présidente', 'présidence', 'admin', 'direction',
  'secrétaire', 'secretaire', 'secrétariat', 'secretariat'
];
const REPORT_ONLY_EXACT_FIELDS = new Set([
  'pointsOrdreDuJour', 'propositionsCR', 'suggestionsOrdreDuJour', 'updatedAt', 'autoValidateAfter7Days'
]);

/** Normalise un identifiant de groupe ou type d'événement en minuscule trimmé. */
export function normalizeAgendaToken(value) {
  return String(value || '').toLowerCase().trim();
}

/** Vérifie qu'un profil membre est actif (aligné sur `isActiveMemberRecord`). */
export function isActiveAgendaProfile(profile) {
  if (!profile || typeof profile !== 'object') return false;
  if (profile.isArchived === true || profile.archived === true) return false;
  if (profile.isNew === true || profile.pending === true) return false;
  const sa = normalizeAgendaToken(profile.statutActuel || 'active');
  const st = normalizeAgendaToken(profile.statut || 'active');
  const s = normalizeAgendaToken(profile.status || 'active');
  return !['archived', 'inactive', 'suspendu', 'pending'].includes(sa) &&
    !['archive', 'suspendu'].includes(st) &&
    !['archived', 'inactive', 'pending'].includes(s);
}

/** Indique si un libellé de badge correspond au Conseil d'Administration (CA) sans faux positif. */
export function isCaOnlyAgendaTag(tagString) {
  const t = normalizeAgendaToken(tagString);
  if (!t) return false;
  if (['ca', 'c.a', 'c.a.', "conseil d'administration", 'administrateur ca', 'membre ca'].includes(t)) {
    return true;
  }
  return /(?:^|[\s/_-])ca(?:$|[\s/_-])/i.test(t);
}

/** Correspondance sécurisée par mot-clé (anti-faux-positif `super-admin` et `ca`). */
function matchesAgendaKeywordSafe(tagString, keyword) {
  const t = normalizeAgendaToken(tagString);
  const kw = normalizeAgendaToken(keyword);
  if (!t || !kw) return false;
  if (kw === 'admin') {
    if (t.includes('super-admin') || t.includes('superadmin')) return false;
    return ['admin', 'administrateur', 'administratrice'].includes(t) ||
      t.startsWith('admin ') || t.endsWith(' admin') ||
      t.includes('administrateur') || t.includes('administratrice');
  }
  if (kw === 'bureau') {
    if (isCaOnlyAgendaTag(t)) return false;
    return t === 'bureau' || t.includes('bureau') || t.includes('président') || t.includes('présidente') || t.includes('présidence');
  }
  return t === kw || t.includes(kw);
}

/** Extrait les tags effectifs normalisés en résolvant l'héritage récursif BFS `inheritsFrom`. */
function collectNormalizedAgendaTags(profileData, effectiveUserTags = [], tagsDisponibles = []) {
  const baseTags = [
    ...(Array.isArray(effectiveUserTags) ? effectiveUserTags : []),
    ...(Array.isArray(profileData?.tags) ? profileData.tags : []),
    ...(profileData?.roleOfficiel ? [profileData.roleOfficiel] : [])
  ];
  const hasCatalog = Array.isArray(tagsDisponibles) && tagsDisponibles.length > 0;
  const resolved = hasCatalog ? resolveEffectiveUserTags(baseTags, tagsDisponibles) : baseTags;
  const expanded = hasCatalog
    ? resolved.flatMap((entry) => {
        const obj = findTagObject(entry, tagsDisponibles);
        return obj ? [entry, obj.id, obj.nomM, obj.nomF] : [entry];
      })
    : resolved;

  return Array.from(new Set(
    expanded
      .map((t) => (typeof t === 'string' ? normalizeAgendaToken(t) : normalizeAgendaToken(t?.id || t?.nomM || t?.nomF)))
      .filter((t) => t && t !== 'super-admin' && t !== 'superadmin')
  ));
}

/** Vérifie la correspondance sur un ensemble de clés de `permissionsMatrice`. */
function matchesMatriceKeys(permissionsMatrice, keys, role, callerTags) {
  const allowed = keys.flatMap((key) => {
    const raw = permissionsMatrice?.[key];
    if (!Array.isArray(raw)) return [];
    return raw.map((e) => normalizeAgendaToken(typeof e === 'string' ? e : (e?.id || e?.nomF || e?.nomM))).filter(Boolean);
  });
  if (allowed.length === 0) return { restricted: false, matched: false };
  const matched = allowed.includes('all') || (Boolean(role) && allowed.includes(role)) || allowed.some((e) => callerTags.includes(e));
  return { restricted: true, matched };
}

/** Vérifie qu'un patch de mise à jour ne cible que des champs de compte-rendu / ordre du jour. */
export function isReportOnlyAgendaUpdates(updates) {
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) return false;
  const keys = Object.keys(updates);
  return keys.length > 0 && keys.every((k) => REPORT_ONLY_EXACT_FIELDS.has(k) || String(k).startsWith('compteRendu'));
}

/** Construit un objet résultat d'accès Agenda côté client. */
function makeClientAccess(hasFullAgendaAccess, hasReunionOnlyAccess) {
  return {
    hasFullAgendaAccess,
    hasReunionOnlyAccess,
    canCreateEvent: hasFullAgendaAccess || hasReunionOnlyAccess,
    isReunionOnly: !hasFullAgendaAccess && hasReunionOnlyAccess
  };
}

/** Résout le profil d'accès Agenda complet ou restreint Réunions pour un utilisateur côté client. */
export function resolveAgendaManagementAccess({
  profileData,
  permissionsMatrice = null,
  effectiveUserTags = [],
  tagsDisponibles = [],
  breakGlassActive = false,
  eventGroupId = null
} = {}) {
  if (!profileData || typeof profileData !== 'object') return makeClientAccess(false, false);

  const isSimulated = profileData.isSimulated === true;
  const role = normalizeAgendaToken(profileData.role);
  const isSysAdmin = !isSimulated && profileData.isSystemAdmin === true;
  const isBreakGlass = Boolean(breakGlassActive) && !isSimulated && (isSysAdmin || role === 'super-admin' || role === 'mestre');
  if (isBreakGlass || isSysAdmin) return makeClientAccess(true, false);
  if (!isActiveAgendaProfile(profileData)) return makeClientAccess(false, false);

  const cleanEventGroup = normalizeAgendaToken(eventGroupId);
  if (cleanEventGroup && normalizeAgendaToken(profileData.groupId) !== cleanEventGroup) {
    return makeClientAccess(false, false);
  }
  if ((!isSimulated || role !== 'super-admin') && FULL_AGENDA_EXEC_ROLES.includes(role)) {
    return makeClientAccess(true, false);
  }

  const callerTags = collectNormalizedAgendaTags(profileData, effectiveUserTags, tagsDisponibles);
  const nonCaTags = callerTags.filter((tag) => !isCaOnlyAgendaTag(tag));
  const isCaRole = role === 'ca';

  const agendaMatrice = matchesMatriceKeys(permissionsMatrice, AGENDA_MATRICE_KEYS, isCaRole ? '' : role, nonCaTags);
  if (agendaMatrice.matched) return makeClientAccess(true, false);
  if (!agendaMatrice.restricted && nonCaTags.some((tag) => AGENDA_FALLBACK_KEYWORDS.some((kw) => matchesAgendaKeywordSafe(tag, kw)))) {
    return makeClientAccess(true, false);
  }

  const reunionMatrice = matchesMatriceKeys(permissionsMatrice, REUNION_MATRICE_KEYS, role, callerTags);
  const hasReunionOnly = reunionMatrice.matched || (!reunionMatrice.restricted && (isCaRole || callerTags.some(isCaOnlyAgendaTag)));
  return makeClientAccess(false, hasReunionOnly);
}

/** Évalue si le profil peut gérer l'événement (tous types, ou `reunion` uniquement pour CA pur). */
export function evaluateCanManageAgendaEvent(profileData, permissionsMatrice = null, effectiveUserTags = [], optionsOrEventType = false) {
  let opts = {};
  if (typeof optionsOrEventType === 'boolean') opts = { breakGlassActive: optionsOrEventType };
  else if (typeof optionsOrEventType === 'string') opts = { eventType: optionsOrEventType };
  else if (optionsOrEventType && typeof optionsOrEventType === 'object') opts = optionsOrEventType;

  const access = resolveAgendaManagementAccess({
    profileData,
    permissionsMatrice,
    effectiveUserTags,
    tagsDisponibles: opts.tagsDisponibles || [],
    breakGlassActive: Boolean(opts.breakGlassActive),
    eventGroupId: opts.eventGroupId || null
  });
  if (access.hasFullAgendaAccess) return true;
  const cleanType = normalizeAgendaToken(opts.eventType);
  return Boolean(cleanType && access.hasReunionOnlyAccess && cleanType === 'reunion');
}

/** Retourne `{ canCreateEvent, isReunionOnly }` pour le pilotage de la création Agenda. */
export function evaluateAgendaCreationAccess(profileData, permissionsMatrice = null, effectiveUserTags = [], options = {}) {
  const access = resolveAgendaManagementAccess({
    profileData,
    permissionsMatrice,
    effectiveUserTags,
    tagsDisponibles: options?.tagsDisponibles || [],
    breakGlassActive: Boolean(options?.breakGlassActive),
    eventGroupId: options?.eventGroupId || null
  });
  return { canCreateEvent: access.canCreateEvent, isReunionOnly: access.isReunionOnly };
}
