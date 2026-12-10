// Utilitaires purs de comptage par saison et de recherche textuelle étendue du Répertoire.

/**
 * Calcule les compteurs par statut de saison pour les filtres du Répertoire.
 *
 * @param {Array} resolvedPieces - Morceaux résolus du répertoire
 * @returns {{ saison: number, chantier: number, archive: number, all: number }}
 */
export function computeRepertoireSeasonCounts(resolvedPieces = []) {
  let saison = 0;
  let chantier = 0;
  let archive = 0;

  resolvedPieces.forEach((piece) => {
    if (piece.statutSaison === 'saison') saison += 1;
    else if (piece.statutSaison === 'chantier') chantier += 1;
    else if (piece.statutSaison === 'archive') archive += 1;
  });

  return {
    saison,
    chantier,
    archive,
    all: resolvedPieces.length
  };
}

/**
 * Filtre les morceaux par statut de saison et recherche textuelle étendue
 * (titre, notes du Mestre, titre du preset Sequenciador, titre de la Toada liée).
 *
 * @param {Array} resolvedPieces - Liste des morceaux résolus
 * @param {Object} options - Options de filtrage
 * @param {boolean} [options.onlySeason=false] - Ignore seasonFilter si true
 * @param {string} [options.seasonFilter='all'] - Filtre de saison actif
 * @param {string} [options.searchQuery=''] - Requête de recherche
 * @returns {Array} Liste filtrée
 */
export function filterRepertoirePieces(
  resolvedPieces = [],
  { onlySeason = false, seasonFilter = 'all', searchQuery = '' } = {}
) {
  const queryNorm = String(searchQuery || '').trim().toLowerCase();

  return resolvedPieces.filter((piece) => {
    if (!onlySeason && seasonFilter !== 'all' && piece.statutSaison !== seasonFilter) {
      return false;
    }

    if (!queryNorm) return true;

    const inTitre = (piece.titre || '').toLowerCase().includes(queryNorm);
    const inNotes = (piece.notes || '').toLowerCase().includes(queryNorm);
    const inPreset = (piece.preset?.titre || piece.preset?.name || '').toLowerCase().includes(queryNorm);
    const inToada = (piece.activeToada?.titre || '').toLowerCase().includes(queryNorm);

    return inTitre || inNotes || inPreset || inToada;
  });
}

/**
 * Construit les résumés courts affichés à droite de chaque bandeau de tiroir lorsqu'il est replié.
 *
 * @param {Object} summary - Synthèse issue de computePieceResourceSummary
 * @param {Function} t - Fonction de traduction i18n
 * @returns {{ supports: string, train: string, videos: string }}
 */
export function buildDrawerSummaries(summary, t) {
  const supportsParts = [];
  if (summary.hasToada) supportsParts.push(t('repertoire.lyricsTab'));
  if (summary.hasTablature) supportsParts.push(t('repertoire.btnTablatureShort'));
  if (summary.hasScore) supportsParts.push(t('repertoire.btnScoreSheet'));
  if (summary.hasSignals) supportsParts.push(t('repertoire.signalsTab'));
  if (summary.hasCulture) supportsParts.push(t('repertoire.btnCultureShort'));
  if (summary.hasStandaloneAudio) supportsParts.push(t('repertoire.standaloneAudioLabel'));

  const trainParts = [];
  if (summary.hasToada) trainParts.push(t('repertoire.btnToadaReveal'));
  if (summary.hasSequencer) trainParts.push(t('repertoire.btnSequencerFull'));
  if (summary.pieceTrainings.length > 0) {
    trainParts.push(
      summary.pieceTrainings.length > 1
        ? t('repertoire.trainingCountPlural', { count: summary.pieceTrainings.length })
        : t('repertoire.trainingCountSingular', { count: summary.pieceTrainings.length })
    );
  }
  if (summary.hasCantadorAction) trainParts.push(t('repertoire.openCantador'));
  if (summary.hasChoreo) trainParts.push(t('repertoire.btnDancadorShort'));

  const videosSummary =
    summary.videosCount > 1
      ? t('repertoire.videoCountPlural', { count: summary.videosCount })
      : t('repertoire.videoCountSingular', { count: summary.videosCount });

  return {
    supports: supportsParts.join(' • '),
    train: trainParts.join(' • '),
    videos: videosSummary
  };
}
