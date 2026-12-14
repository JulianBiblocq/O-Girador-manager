/**
 * Construit le fil d'Ariane hiérarchique d'un salon Porte-Voix jusqu'à sa racine.
 *
 * @param {Array<Object>} channels Liste des salons du groupe
 * @param {string|null} activeChannelId Identifiant du salon sélectionné
 * @returns {Array<Object>} Chaîne ordonnée de la racine au salon courant
 */
export function buildChannelBreadcrumbPath(channels = [], activeChannelId = null) {
  const path = [];
  let current = channels.find((c) => c.id === activeChannelId);
  const visited = new Set();
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    path.unshift(current);
    if (!current.parentId) break;
    current = channels.find((c) => c.id === current.parentId);
  }
  return path;
}

/** Normalise la clé d'onglet principal du Porte-Voix (`discussions | direct | groups`). */
export function normalizeForumTabKey(tab) {
  if (tab === 'inbox') return 'direct';
  if (tab === 'groups') return 'groups';
  return tab || 'discussions';
}

/** Retourne l'identifiant du salon cible et tous ses sous-salons descendants. */
export function collectDescendantChannelIds(channels = [], channelId = null) {
  if (!channelId) return [];
  const kids = channels.filter((c) => c.parentId === channelId);
  return [channelId, ...kids.flatMap((k) => collectDescendantChannelIds(channels, k.id))];
}

/** Retourne le nom localisé d'un salon Porte-Voix (« Général » / « Geral » -> i18n). */
export function resolveChannelDisplayName(channel, t) {
  const raw = channel?.name || '';
  return (raw === 'Général' || raw === 'Geral') ? t('forum.defaultChannelGeneral') : raw;
}
