import { useMemo } from 'react';
import { findTagObject, getTagId } from '../utils/tagUtils.js';
import {
  canAccessPole,
  canAccessTabPermission,
  matchesAllowedKeyword,
  POLE_ALLOWED_KEYWORDS
} from '../utils/permissionUtils.js';
import {
  normalizeGroupId,
  isActiveMemberProfile,
  collectNormalizedProfileTags,
  normalizeMatriceList,
  evaluateCanManagePoll,
  evaluateCanDeletePoll
} from '../utils/eventPollAccessUtils.js';

/** Rôles exécutifs natifs autorisés à gérer le Plan de scène (Piste A). */
const STAGE_EXEC_ROLES = [
  'super-admin', 'superadmin', 'admin', 'mestre', 'bureau',
  'president', 'président', 'presidente', 'présidente'
];

/**
 * Évalue l'autorisation Piste A de modification et publication du Plan de scène,
 * en alignement strict avec la Cloud Function `saveEventStageLayout`.
 */
export function evaluateCanManageStageLayout({
  profileData,
  permissionsMatrice,
  effectiveUserTags = [],
  tagsDisponibles = [],
  eventGroupId = null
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
  if (STAGE_EXEC_ROLES.includes(role)) return true;

  const callerTags = collectNormalizedProfileTags(profileData, effectiveUserTags, tagsDisponibles);
  const stageTabTags = normalizeMatriceList(permissionsMatrice?.['mestre-stage-layout']);
  const mestrePoleTags = normalizeMatriceList(permissionsMatrice?.mestre);
  const hasMatch = (list) =>
    list.includes('all') || (role && list.includes(role)) || list.some((entry) => callerTags.includes(entry));

  if (hasMatch(stageTabTags) || hasMatch(mestrePoleTags)) return true;
  if (stageTabTags.length > 0 || mestrePoleTags.length > 0) return false;
  if (role === 'prof-danse' || role === 'prof_danse') return true;

  const mestreKeywords = POLE_ALLOWED_KEYWORDS.mestre || [];
  return callerTags.some((tagStr) => mestreKeywords.some((kw) => matchesAllowedKeyword(tagStr, kw)));
}

/** Onglets de la matrice ouvrant la logistique du covoiturage. */
const CARPOOL_TABS = ['logistics-carpool'];
const CARPOOL_FALLBACK_KEYWORDS = ['covoiturage', 'convoi'];
const WARDROBE_TABS = [
  { tabId: 'wardrobe-pieces', poleId: 'costumerie' },
  { tabId: 'wardrobe-projects', poleId: 'costumerie' },
  { tabId: 'wardrobe-models', poleId: 'costumerie' },
  { tabId: 'varal-costumerie', poleId: 'costumerie' },
  { tabId: 'logistics-kits', poleId: 'logistique' }
];
const FINANCE_KEYWORDS = ['tresorier', 'tresoriere', 'tresorerie', 'bureau', 'ca', 'president', 'presidente'];

/**
 * Évalue si le membre peut gérer le covoiturage d'un événement sous moindre privilège,
 * en alignement strict avec `functions/helpers/eventLogisticsAccessHelper.js`.
 */
export function evaluateCanManageEventCarpool({
  isAuthorized,
  profileData,
  permissionsMatrice,
  effectiveUserTags = [],
  tagsDisponibles = []
}) {
  if (isAuthorized) return true;
  if (canAccessPole('logistique', profileData, permissionsMatrice, effectiveUserTags, false, tagsDisponibles)) {
    return true;
  }
  if (
    CARPOOL_TABS.some((tabId) =>
      canAccessTabPermission(tabId, 'logistique', profileData, permissionsMatrice, effectiveUserTags, false)
    )
  ) {
    return true;
  }

  const hasLogisticsMatrixRestriction = Boolean(
    permissionsMatrice &&
      typeof permissionsMatrice === 'object' &&
      ((Array.isArray(permissionsMatrice.logistique) && permissionsMatrice.logistique.length > 0) ||
        CARPOOL_TABS.some((tabId) => Array.isArray(permissionsMatrice[tabId]) && permissionsMatrice[tabId].length > 0))
  );
  if (hasLogisticsMatrixRestriction) return false;

  const normalized = collectNormalizedProfileTags(profileData, effectiveUserTags, tagsDisponibles);
  return normalized.some((tagStr) => CARPOOL_FALLBACK_KEYWORDS.some((kw) => matchesAllowedKeyword(tagStr, kw)));
}

/**
 * Calcule les habilitations fines d'un membre sur la fiche d'un événement :
 * finances, covoiturage, vestiaire, plan de scène et gestion/suppression des sondages (RBAC Piste A).
 */
export function useEventAccessFlags({
  profileData,
  permissionsMatrice,
  effectiveUserTags,
  tagsDisponibles,
  isAuthorized,
  eventGroupId = null,
  event = null
}) {
  const hasFinanceAccess = useMemo(() => {
    if (isAuthorized) return true;
    if (permissionsMatrice) {
      const allowed = permissionsMatrice['events-finances'] || permissionsMatrice['tresorerie'] || [];
      if (allowed.includes('all') || allowed.includes(profileData?.role)) return true;

      const hasTag = allowed.some((entry) => {
        const targetLower = String(entry).toLowerCase();
        return (effectiveUserTags || []).some((tag) => {
          const tagStr = typeof tag === 'string' ? tag : getTagId(tag);
          if (tagStr.toLowerCase() === targetLower) return true;
          const tagObj = findTagObject(tagStr, tagsDisponibles);
          return Boolean(
            tagObj &&
              [tagObj.id, tagObj.nomM, tagObj.nomF].some((v) => v && String(v).toLowerCase() === targetLower)
          );
        });
      });
      if (hasTag) return true;
    }

    return (effectiveUserTags || []).some((tag) => {
      const tagStr = typeof tag === 'string' ? tag : getTagId(tag);
      const tagObj = findTagObject(tagStr, tagsDisponibles);
      const candidates = [tagStr, tagObj?.nomM || '', tagObj?.nomF || ''].map((s) => s.toLowerCase());
      return FINANCE_KEYWORDS.some((kw) => candidates.some((c) => c.includes(kw)));
    });
  }, [isAuthorized, profileData?.role, permissionsMatrice, effectiveUserTags, tagsDisponibles]);

  const canManageEventCarpool = useMemo(
    () => evaluateCanManageEventCarpool({ isAuthorized, profileData, permissionsMatrice, effectiveUserTags, tagsDisponibles }),
    [isAuthorized, profileData, permissionsMatrice, effectiveUserTags, tagsDisponibles]
  );

  const canManageEventWardrobe = useMemo(() => {
    if (isAuthorized) return true;
    const hasPole = ['costumerie', 'logistique'].some((poleId) =>
      canAccessPole(poleId, profileData, permissionsMatrice, effectiveUserTags, false, tagsDisponibles)
    );
    if (hasPole) return true;
    return WARDROBE_TABS.some(({ tabId, poleId }) =>
      canAccessTabPermission(tabId, poleId, profileData, permissionsMatrice, effectiveUserTags, false)
    );
  }, [isAuthorized, profileData, permissionsMatrice, effectiveUserTags, tagsDisponibles]);

  const canManageStageLayout = useMemo(
    () => evaluateCanManageStageLayout({ profileData, permissionsMatrice, effectiveUserTags, tagsDisponibles, eventGroupId }),
    [profileData, permissionsMatrice, effectiveUserTags, tagsDisponibles, eventGroupId]
  );

  const pollMode = event?.pollMode === 'pupitre_dispatch' ? 'pupitre_dispatch' : 'single_winner';
  const eventType = event?.type || '';

  const canManagePoll = useMemo(
    () => evaluateCanManagePoll({ profileData, permissionsMatrice, effectiveUserTags, tagsDisponibles, eventGroupId, pollMode, eventType }),
    [profileData, permissionsMatrice, effectiveUserTags, tagsDisponibles, eventGroupId, pollMode, eventType]
  );

  const canDeletePoll = useMemo(
    () => evaluateCanDeletePoll({ profileData, permissionsMatrice, effectiveUserTags, tagsDisponibles, eventGroupId, pollMode, eventType }),
    [profileData, permissionsMatrice, effectiveUserTags, tagsDisponibles, eventGroupId, pollMode, eventType]
  );

  const canAccessStudioSocial = useMemo(() => {
    if (isAuthorized) return true;
    return canAccessTabPermission(
      'studio-social',
      'studio',
      profileData,
      permissionsMatrice,
      effectiveUserTags,
      false,
      tagsDisponibles
    );
  }, [isAuthorized, profileData, permissionsMatrice, effectiveUserTags, tagsDisponibles]);

  return {
    hasFinanceAccess,
    canManageEventCarpool,
    canManageEventWardrobe,
    canManageStageLayout,
    canManagePoll,
    canDeletePoll,
    canAccessStudioSocial
  };
}

export { evaluateCanManagePoll, evaluateCanDeletePoll };
export default useEventAccessFlags;
