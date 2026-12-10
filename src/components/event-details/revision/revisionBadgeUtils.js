/**
 * Détermine les badges de disciplines d'un morceau du fil conducteur.
 * Ne force jamais le badge Percussion sur une consigne libre sans liaison percussion réelle.
 */
export function getDisciplineBadges(morceau, resolved) {
  const badges = [];
  const hasDanse = Boolean(morceau?.dancadorChoreoId || resolved?.hasChoreography || morceau?.type === 'danse');
  const hasChant = Boolean(
    morceau?.toadaDocId ||
    morceau?.cantadorToadaId ||
    resolved?.hasToada ||
    resolved?.hasCantador ||
    morceau?.type === 'song'
  );
  const hasCulture = Boolean(
    morceau?.cultureDocId ||
    (Array.isArray(morceau?.cultureDocIds) && morceau.cultureDocIds.length > 0) ||
    resolved?.hasCulture
  );
  const hasSignals =
    (Array.isArray(resolved?.activeSinaisDoMestre) && resolved.activeSinaisDoMestre.length > 0) ||
    (Array.isArray(morceau?.signalIds) && morceau.signalIds.length > 0);
  const hasPercu = Boolean(
    morceau?.sequenceurId ||
    morceau?.sequenceurType ||
    morceau?.sequenceurFileUrl ||
    morceau?.jsonUrl ||
    morceau?.sequenceurUrl ||
    resolved?.hasSequencer ||
    resolved?.hasTablature ||
    hasSignals
  );

  if (hasPercu) {
    badges.push({ key: 'percu', label: 'Percussion', emoji: '🥁', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300' });
  }
  if (hasChant) {
    badges.push({ key: 'chant', label: 'Chant', emoji: '🗣️', badgeClass: 'bg-amber-100 text-amber-900 border-amber-300' });
  }
  if (hasDanse) {
    badges.push({ key: 'danse', label: 'Danse', emoji: '💃', badgeClass: 'bg-pink-100 text-pink-900 border-pink-300' });
  }
  if (hasCulture) {
    badges.push({ key: 'culture', label: 'Culture', emoji: '📖', badgeClass: 'bg-blue-100 text-blue-900 border-blue-300' });
  }
  return badges;
}

/**
 * Retourne les micro-témoins discrets des ressources réellement présentes sur un morceau.
 */
export function getSetlistResourceCues(morceau, resolved) {
  const cues = [];
  if (resolved?.hasAudio || morceau?.audioUrl) {
    cues.push({ key: 'audio', emoji: '🎧', label: 'Audio' });
  }
  if (
    resolved?.activeVideoUrl ||
    (Array.isArray(resolved?.videos) && resolved.videos.length > 0) ||
    (Array.isArray(morceau?.videos) && morceau.videos.length > 0)
  ) {
    cues.push({ key: 'video', emoji: '🎬', label: 'Vidéo' });
  }
  if (
    (Array.isArray(resolved?.activeSinaisDoMestre) && resolved.activeSinaisDoMestre.length > 0) ||
    (Array.isArray(morceau?.signalIds) && morceau.signalIds.length > 0)
  ) {
    cues.push({ key: 'signals', emoji: '✋', label: 'Signes' });
  }
  return cues;
}
