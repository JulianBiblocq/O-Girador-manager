/**
 * Utilitaires pour le plan de scène scénographique (Organizador).
 * Gestion du calcul des positions, des voisins de proximité, du nettoyage conditionnel
 * et de la résolution dynamique multi-univers des rôles et compteurs.
 */

import { normalizePupitreKey, matchRoleId } from '../../../utils/pupitreKeyUtils.js';
import { computeDynamicStagePupitreStats } from './stageSpecialtyStatsUtils.js';

/**
 * Formate le nom d'un membre pour un affichage compact (ex: "Julien B.").
 * @param {string} fullName Nom complet du membre
 * @returns {string} Nom court optimisé
 */
export function formatCompactMemberName(fullName) {
  if (!fullName) return '';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return fullName.trim();
  const initial = parts[1][0] ? parts[1][0].toUpperCase() : '';
  return initial ? `${parts[0]} ${initial}.` : parts[0];
}

/**
 * Détermine si un membre est un danseur / une danseuse.
 * @param {object} member Informations du membre
 * @returns {boolean}
 */
export function isStageDancer(member) {
  if (!member) return false;
  const inst = (member.instrument || '').toLowerCase();
  return /danse|danseur|danseuse|passista|dan[çc]a/.test(inst);
}

/**
 * Résout le rôle exact d'un membre placé sur la scène (pupitre et sous-rôle éventuel).
 * Respecte l'état neutre (aucun sous-rôle inventé si `placement.voice` est vide ou nul).
 *
 * @param {object} params
 * @param {object} params.member Données du membre
 * @param {object} params.placement Données de placement ({ row, col, voice? })
 * @param {Record<string, object>} [params.specialtiesMap={}] Carte des spécialités par pupitre
 * @param {string} [params.leaderLabel='Mestre'] Libellé du chef selon l'univers culturel
 * @param {Function|null} [params.t=null] Fonction de traduction i18n
 * @returns {string} Libellé exact du rôle et de la nuance
 */
export function resolveExactRole({
  member,
  placement,
  specialtiesMap = {},
  leaderLabel = 'Mestre',
  t = null
}) {
  const effectiveLeader = leaderLabel || 'Mestre';
  const participantFallback = t ? t('mestre.stageLayout.participantFallback') : 'Participant';
  const musicianFallback = t ? t('mestre.stageLayout.musicianFallback') : 'Musicien';
  const danceLabel = t ? t('mestre.stageLayout.danceLabel') : 'Danse';

  if (!placement) {
    return member?.instrument || participantFallback;
  }

  // Cas 1 : Chef de direction placé sur la case dédiée (row 0, col 0)
  if (placement.row === 0 && placement.col === 0) {
    const baseInst = member?.instrument || effectiveLeader;
    if (t) {
      return t('mestre.stageLayout.conductorRoleDynamic', {
        leader: effectiveLeader,
        instrument: baseInst
      });
    }
    return `${effectiveLeader} — ${baseInst}`;
  }

  // Cas 2 : Avant-scène / Danse
  if (placement.row < 0 || isStageDancer(member)) {
    return danceLabel;
  }

  const pupitreLabel = String(member?.instrument || '').trim();
  const rawVoice = placement.voice;

  // Cas 3 : Sous-rôle dynamique configuré sur le pupitre
  if (pupitreLabel && rawVoice) {
    const pupitreKey = normalizePupitreKey(pupitreLabel);
    const specConfig = pupitreKey ? specialtiesMap?.[pupitreKey] : null;
    if (specConfig?.enabled && Array.isArray(specConfig.roles) && specConfig.roles.length > 0) {
      const matchedId = matchRoleId(rawVoice, specConfig.roles);
      const matchedRole = specConfig.roles.find((role) => role.id === matchedId);
      if (matchedRole) {
        return `${pupitreLabel} — ${matchedRole.label}`;
      }
    }
  }

  // Cas 4 : État neutre ou pupitre sans sous-rôles (jamais de voix inventée)
  return pupitreLabel || musicianFallback;
}

/**
 * Calcule les repères de proximité immédiats (voisins directs gauche et droite sur la même rangée).
 * RÈGLE STRICTE : AUCUNE mention de numéro de rang ou de numéro de ligne.
 *
 * @param {object} params
 * @param {string} params.currentUserId Identifiant du membre connecté
 * @param {object} params.activePlacements Dictionnaire des placements actifs
 * @param {Array} params.presentMembers Liste des membres présents
 * @param {Record<string, object>} [params.specialtiesMap={}] Carte des spécialités par pupitre
 * @param {string} [params.leaderLabel='Mestre'] Libellé du chef selon l'univers
 * @param {Function|null} [params.t=null] Fonction de traduction i18n
 * @returns {object|null}
 */
export function getProximityNeighbors({
  currentUserId,
  activePlacements,
  presentMembers,
  specialtiesMap = {},
  leaderLabel = 'Mestre',
  t = null
}) {
  if (!currentUserId || !activePlacements[currentUserId]) {
    return null;
  }

  const myPlacement = activePlacements[currentUserId];
  const myRow = myPlacement.row;
  const myCol = myPlacement.col;

  if (myRow === 0 && myCol === 0) {
    return {
      isMestre: true,
      leftNeighbor: null,
      rightNeighbor: null,
      specialPositionNote: t ? t('mestre.mestrePositionDesc') : ''
    };
  }

  const musicianFallback = t ? t('mestre.stageLayout.musicianFallback') : 'Musicien';
  const sameRowPlacements = Object.entries(activePlacements)
    .filter(([uid, pos]) => uid !== currentUserId && pos.row === myRow)
    .map(([uid, pos]) => {
      const member = presentMembers.find((m) => m.id === uid);
      const role = resolveExactRole({
        member,
        placement: pos,
        specialtiesMap,
        leaderLabel,
        t
      });
      const displayName = member?.name || musicianFallback;
      return {
        id: uid,
        col: pos.col,
        name: displayName,
        shortName: formatCompactMemberName(displayName),
        role
      };
    });

  const leftCandidates = sameRowPlacements
    .filter((p) => p.col < myCol)
    .sort((a, b) => b.col - a.col);
  const rightCandidates = sameRowPlacements
    .filter((p) => p.col > myCol)
    .sort((a, b) => a.col - b.col);

  return {
    isMestre: false,
    leftNeighbor: leftCandidates[0] || null,
    rightNeighbor: rightCandidates[0] || null
  };
}

/**
 * Détermine la liste des colonnes visibles pour la grille de percussion.
 * En mode membre (lecture seule), les colonnes vides sont masquées.
 */
export function getVisibleStageColumns({ totalCols, activePlacements, isEditingMode }) {
  const allCols = Array.from({ length: totalCols }, (_, i) => i + 1);
  if (isEditingMode) return allCols;

  const occupiedCols = allCols.filter((col) =>
    Object.values(activePlacements).some((pos) => pos.row >= 1 && pos.col === col)
  );
  return occupiedCols.length > 0 ? occupiedCols : allCols;
}

/** Vérifie si au moins un danseur est positionné sur l'avant-scène (row < 0). */
export function hasDancersOnStage(activePlacements) {
  if (!activePlacements) return false;
  return Object.values(activePlacements).some((pos) => pos.row < 0);
}

/**
 * Calcule les statistiques dynamiques tous pupitres (délègue au moteur multi-univers).
 */
export function getCompactInstrumentStats({
  activePlacements,
  presentMembers,
  specialtiesMap = {},
  associationPupitres = []
}) {
  return computeDynamicStagePupitreStats({
    activePlacements,
    presentMembers,
    specialtiesMap,
    associationPupitres
  });
}

/** Détermine si une rangée est configurée en quinconce. */
export function isRowStaggered(rowIndex, staggeredRows) {
  if (!staggeredRows) return false;
  if (Array.isArray(staggeredRows)) {
    return staggeredRows.some((r) => String(r) === String(rowIndex));
  }
  if (typeof staggeredRows === 'object') {
    return Boolean(staggeredRows[rowIndex] || staggeredRows[String(rowIndex)]);
  }
  return false;
}

/** Bascule l'état en quinconce d'une rangée et renvoie le tableau mis à jour. */
export function toggleStaggeredRow(rowIndex, staggeredRows = []) {
  const current = Array.isArray(staggeredRows) ? staggeredRows : [];
  const exists = current.some((r) => String(r) === String(rowIndex));
  if (exists) {
    return current.filter((r) => String(r) !== String(rowIndex));
  }
  return [...current, rowIndex];
}
