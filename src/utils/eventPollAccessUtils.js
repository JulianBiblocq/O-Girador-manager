/**
 * Politique pure RBAC Piste A côté client pour les sondages Agenda
 * (`pupitre_dispatch` et `single_winner`), alignée 1:1 sur
 * `functions/helpers/eventPollPolicyHelper.js`.
 * Contient également les primitives de normalisation partagées avec `useEventAccessFlags.js`.
 */

import { findTagObject, resolveEffectiveUserTags } from './tagUtils.js';
import { matchesAllowedKeyword, POLE_ALLOWED_KEYWORDS } from './permissionUtils.js';

const MESTRE_EXEC_ROLES = [
  'super-admin', 'superadmin', 'admin', 'mestre', 'bureau',
  'president', 'président', 'presidente', 'présidente'
];

const SINGLE_WINNER_EXEC_ROLES = [...MESTRE_EXEC_ROLES, 'secretaire', 'secrétaire'];
const MESTRE_MATRICE_KEYS = ['mestre', 'mestre-events', 'mestre-orientation'];
const AGENDA_MATRICE_KEYS = ['agenda', 'studio-events', 'mestre-events', 'events'];
const REUNION_MATRICE_KEYS = ['reunion-manager'];
const AGENDA_FALLBACK_KEYWORDS = [
  'bureau', 'président', 'présidente', 'présidence', 'admin', 'direction',
  'secrétaire', 'secretaire', 'secrétariat', 'secretariat', 'mestre', 'mestria', 'agenda'
];

/** Normalise un identifiant de groupe pour une comparaison insensible à la casse. */
export function normalizeGroupId(value) {
  return String(value || '').trim().toLowerCase();
}

/** Vérifie côté client qu'un profil membre est actif (aligné sur `isActiveMemberRecord`). */
export function isActiveMemberProfile(profile) {
  if (!profile || typeof profile !== 'object') return false;
  if (profile.isArchived === true || profile.archived === true) return false;
  if (profile.isNew === true || profile.pending === true) return false;
  const sa = String(profile.statutActuel || 'active').toLowerCase().trim();
  const st = String(profile.statut || 'active').toLowerCase().trim();
  const s = String(profile.status || 'active').toLowerCase().trim();
  if (['archived', 'inactive', 'suspendu', 'pending'].includes(sa)) return false;
  if (['archive', 'suspendu'].includes(st) || ['archived', 'inactive', 'pending'].includes(s)) return false;
  return true;
}

/** Extrait et normalise les badges effectifs d'un profil (incluant BFS `inheritsFrom`). */
export function collectNormalizedProfileTags(profileData, effectiveUserTags = [], tagsDisponibles = []) {
  const baseTags = [
    ...(Array.isArray(effectiveUserTags) ? effectiveUserTags : []),
    ...(Array.isArray(profileData?.tags) ? profileData.tags : []),
    ...(profileData?.roleOfficiel ? [profileData.roleOfficiel] : [])
  ];
  const resolvedTags =
    Array.isArray(tagsDisponibles) && tagsDisponibles.length > 0
      ? resolveEffectiveUserTags(baseTags, tagsDisponibles)
      : baseTags;
  const expanded =
    Array.isArray(tagsDisponibles) && tagsDisponibles.length > 0
      ? resolvedTags.flatMap((entry) => {
          const obj = findTagObject(entry, tagsDisponibles);
          return obj ? [entry, obj.id, obj.nomM, obj.nomF] : [entry];
        })
      : resolvedTags;

  return Array.from(
    new Set(
      expanded
        .map((t) =>
          typeof t === 'string'
            ? t.toLowerCase().trim()
            : String(t?.id || t?.nomM || t?.nomF || '').toLowerCase().trim()
        )
        .filter((t) => t && t !== 'super-admin' && t !== 'superadmin')
    )
  );
}

/** Normalise une entrée de `permissionsMatrice` en liste de chaînes minuscules. */
export function normalizeMatriceList(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((entry) =>
      String(typeof entry === 'string' ? entry : (entry?.id || entry?.nomF || entry?.nomM || ''))
        .toLowerCase()
        .trim()
    )
    .filter(Boolean);
}

/** Indique si un badge correspond au Conseil d'Administration (CA). */
export function isCaOnlyTag(tagString) {
  return matchesAllowedKeyword(tagString, 'ca');
}

/** Vérifie la correspondance sur un ensemble de clés de `permissionsMatrice`. */
function matchesMatriceKeys(permissionsMatrice, keys, role, callerTags) {
  const allowed = keys.flatMap((key) => normalizeMatriceList(permissionsMatrice?.[key]));
  if (allowed.length === 0) return { restricted: false, matched: false };
  const matched =
    allowed.includes('all') ||
    (Boolean(role) && allowed.includes(role)) ||
    allowed.some((entry) => callerTags.includes(entry));
  return { restricted: true, matched };
}

/**
 * Évalue l'autorisation RBAC Piste A de validation, relance ou suppression d'un sondage Agenda.
 */
export function evaluateCanManagePoll({
  profileData,
  permissionsMatrice,
  effectiveUserTags = [],
  tagsDisponibles = [],
  eventGroupId = null,
  pollMode = 'single_winner',
  eventType = ''
}) {
  if (!profileData || typeof profileData !== 'object') return false;
  const isSystemAdmin = profileData.isSystemAdmin === true && profileData.isSimulated !== true;
  if (isSystemAdmin) return true;
  if (!isActiveMemberProfile(profileData)) return false;

  const cleanEventGroup = normalizeGroupId(eventGroupId);
  if (cleanEventGroup && normalizeGroupId(profileData.groupId) !== cleanEventGroup) {
    return false;
  }

  const role = String(profileData.role || '').toLowerCase().trim();
  const callerTags = collectNormalizedProfileTags(profileData, effectiveUserTags, tagsDisponibles);

  // Cas 1 : Sondage d'atelier musical par pupitre (Mestria & Exécutif uniquement)
  if (pollMode === 'pupitre_dispatch') {
    if (MESTRE_EXEC_ROLES.includes(role)) return true;
    const mestreMatrice = matchesMatriceKeys(permissionsMatrice, MESTRE_MATRICE_KEYS, role, callerTags);
    if (mestreMatrice.matched) return true;
    if (mestreMatrice.restricted) return false;
    const mestreKeywords = POLE_ALLOWED_KEYWORDS.mestre || [];
    return callerTags.some((tagStr) => mestreKeywords.some((kw) => matchesAllowedKeyword(tagStr, kw)));
  }

  // Cas 2 : Sondage standard (`single_winner`) avec règle stricte CA
  if (SINGLE_WINNER_EXEC_ROLES.includes(role)) return true;

  const isReunion = String(eventType || '').toLowerCase().trim() === 'reunion';
  const isCaRole = role === 'ca';
  const nonCaTags = callerTags.filter((tag) => !isCaOnlyTag(tag));
  const effectiveRole = isReunion || !isCaRole ? role : '';
  const effectiveTags = isReunion ? callerTags : nonCaTags;

  const agendaMatrice = matchesMatriceKeys(permissionsMatrice, AGENDA_MATRICE_KEYS, effectiveRole, effectiveTags);
  if (agendaMatrice.matched) return true;

  if (isReunion) {
    const reunionMatrice = matchesMatriceKeys(permissionsMatrice, REUNION_MATRICE_KEYS, role, callerTags);
    if (reunionMatrice.matched) return true;
    if (!reunionMatrice.restricted && (isCaRole || callerTags.some(isCaOnlyTag))) return true;
  }

  if (agendaMatrice.restricted) return false;
  return nonCaTags.some((tagStr) => AGENDA_FALLBACK_KEYWORDS.some((kw) => matchesAllowedKeyword(tagStr, kw)));
}

/** Alias explicite pour l'autorisation de suppression complète d'un sondage (même politique Piste A). */
export function evaluateCanDeletePoll(params) {
  return evaluateCanManagePoll(params);
}
