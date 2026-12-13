/**
 * Helpers de filtrage RBAC et de recherche bilingue pour la Palette rapide (`Ctrl + K`).
 * Extrait de `CommandPaletteModal.jsx` afin de préserver la marge sous le plafond de 220 lignes utiles.
 */

import {
  SETTINGS_INDEX,
  normalizeSearchToken,
  resolveSearchText,
  resolvePoleDisplayLabel
} from '../../config/settingsSearchIndex';
import { canAccessPole, canAccessTabPermission } from '../../utils/permissionUtils';
import { canManageMembersOrTags } from '../../utils/memberLifecycleAccessUtils';
import { isSystemSuperAdminIdentity } from '../../utils/founderFallbackUtils';

/** Filtre les entrées de la palette selon les permissions effectives du membre. */
export function getAuthorizedCommandItems({
  profileData,
  permissionsMatrice,
  userTags = [],
  breakGlassActive = false
}) {
  if (!profileData) return [];
  const isSuperAdmin = Boolean(isSystemSuperAdminIdentity(profileData) || profileData?.role === 'mestre');

  return SETTINGS_INDEX.filter((item) => {
    if (item.requiredPermission === 'systemAdmin') return isSuperAdmin;
    if (item.tabId === 'config-badges') {
      const canManageBadges = canManageMembersOrTags({
        profileData,
        permissionsMatrice,
        effectiveUserTags: userTags,
        targetGroupId: profileData?.groupId,
        breakGlassActive
      });
      if (canManageBadges) return true;
    }
    if (canAccessPole(item.requiredPole, profileData, permissionsMatrice, userTags, breakGlassActive)) {
      return true;
    }
    return canAccessTabPermission(
      item.tabId,
      item.requiredPole,
      profileData,
      permissionsMatrice,
      userTags,
      breakGlassActive
    );
  });
}

/** Filtre les entrées autorisées selon la requête utilisateur bilingue (`FR` / `PT-BR`). */
export function filterCommandItems(authorizedItems, query, t, isPt) {
  const cleanQuery = normalizeSearchToken(query);
  if (!cleanQuery) return authorizedItems;
  const queryTokens = cleanQuery.split(/\s+/).filter(Boolean);

  return authorizedItems.filter((item) => {
    const frTitle = normalizeSearchToken(resolveSearchText(item.title, false));
    const ptTitle = normalizeSearchToken(resolveSearchText(item.title, true));
    const frDesc = normalizeSearchToken(resolveSearchText(item.description, false));
    const ptDesc = normalizeSearchToken(resolveSearchText(item.description, true));
    const poleLabel = normalizeSearchToken(resolvePoleDisplayLabel(item.poleId, t, isPt));
    const kwList = Array.isArray(item.keywords)
      ? item.keywords
      : [...(item.keywords?.fr || []), ...(item.keywords?.pt || [])];
    const kwText = kwList.map(normalizeSearchToken).join(' ');

    const haystack = `${frTitle} ${ptTitle} ${frDesc} ${ptDesc} ${poleLabel} ${kwText}`;
    return queryTokens.every((token) => haystack.includes(token));
  });
}
