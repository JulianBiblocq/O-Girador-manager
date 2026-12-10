/**
 * Filtrage des conteneurs non jouables (`isBusFolder`, `isLinkFolder`, `isToadaBus`)
 * et résolution transitive de la piste Maître (`linkedToTrackId`, `busId` + `isLinkMaster`, dossiers de liaison).
 */

/**
 * Indique si une piste est jouable (exclut dossiers bus, dossiers de liaison et bus vocal passif).
 */
export function isPlayableTrack(track) {
  if (!track || typeof track !== 'object') return false;
  return !track.isBusFolder && !track.isLinkFolder && !track.isToadaBus;
}

/**
 * Filtre un tableau de pistes pour ne conserver que les pistes jouables.
 */
export function filterPlayableTracks(tracks = []) {
  return (Array.isArray(tracks) ? tracks : []).filter(isPlayableTrack);
}

/**
 * Teste la présence explicite d'une entrée pour la mesure `measureIndex` (Array ou Object).
 */
export function hasMeasureKey(container, measureIndex) {
  if (!container) return false;
  if (Array.isArray(container)) {
    return measureIndex >= 0 && measureIndex < container.length && container[measureIndex] !== undefined;
  }
  return (
    Object.prototype.hasOwnProperty.call(container, measureIndex) ||
    Object.prototype.hasOwnProperty.call(container, String(measureIndex))
  );
}

/**
 * Lit la valeur associée à une mesure `measureIndex` depuis un Array ou un Object.
 */
export function getMeasureValue(container, measureIndex) {
  if (!container) return undefined;
  if (Array.isArray(container)) return container[measureIndex];
  return container[measureIndex] !== undefined
    ? container[measureIndex]
    : container[String(measureIndex)];
}

/**
 * Recherche le Maître direct d'une piste via `linkedToTrackId`, `busId` + `isLinkMaster`
 * ou un dossier de liaison (`isLinkFolder`).
 */
function findDirectMaster(track, allTracks) {
  if (!track || !isPlayableTrack(track)) return null;
  const selfId = String(track.id);

  if (track.linkedToTrackId !== undefined && track.linkedToTrackId !== null && track.linkedToTrackId !== '') {
    const targetId = String(track.linkedToTrackId);
    if (targetId !== selfId) {
      const target = allTracks.find((t) => String(t.id) === targetId && isPlayableTrack(t));
      if (target) return target;
    }
  }

  const folderId = track.busId ?? track.linkFolderId ?? null;
  if (folderId === undefined || folderId === null || folderId === '' || track.isLinkMaster) {
    return null;
  }

  const folderIdStr = String(folderId);
  const folderTrack = allTracks.find((t) => String(t.id) === folderIdStr);
  const siblings = allTracks.filter(
    (t) => isPlayableTrack(t) && String(t.busId ?? t.linkFolderId ?? '') === folderIdStr
  );

  const explicitMaster = siblings.find((t) => t.isLinkMaster && String(t.id) !== selfId);
  if (explicitMaster) return explicitMaster;

  if (folderTrack?.isLinkFolder) {
    if (folderTrack.masterTrackId !== undefined && folderTrack.masterTrackId !== null) {
      const mId = String(folderTrack.masterTrackId);
      if (mId !== selfId) {
        const declared = siblings.find((t) => String(t.id) === mId);
        if (declared) return declared;
      }
    }
    const firstSibling = siblings[0];
    if (firstSibling && String(firstSibling.id) !== selfId) return firstSibling;
  }

  return null;
}

/**
 * Résout transitivement la piste Maître racine d'une piste donnée, avec protection anti-cycle.
 */
export function resolveTrackMaster(track, allTracks = []) {
  const visited = new Set([String(track?.id)]);
  let current = findDirectMaster(track, allTracks);
  let lastValid = null;

  while (current && !visited.has(String(current.id)) && visited.size <= 12) {
    visited.add(String(current.id));
    lastValid = current;
    current = findDirectMaster(current, allTracks);
  }

  return lastValid;
}
