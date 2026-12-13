/**
 * Utilitaires purs de comptage dynamique multi-univers et de rendu des sous-rôles
 * sur les tuiles du Plan de scène (sans aucun test codé en dur Alfaia/Caixa).
 */

import { normalizePupitreKey, matchRoleId } from '../../../utils/pupitreKeyUtils.js';
export { resolveParticipantStagePupitre, resolveStageVoicePolicy } from './stageVoicePolicyUtils.js';

/** Détermine si un participant relève de la discipline Danse / Mouvement. */
function isDanceParticipant(member) {
  if (!member) return false;
  const inst = String(member.instrument || '').toLowerCase();
  return /danse|danseur|danseuse|passista|dan[çc]a/.test(inst);
}

/**
 * Résout le libellé court affiché sur une tuile de `StageVisualGrid`.
 * Règle de rétrocompatibilité : si `placement.voice` est vide ou nul, affiche uniquement
 * le pupitre sans jamais inventer de badge de sous-rôle.
 *
 * @param {Object} params
 * @param {Object} params.member Participant placé
 * @param {Object} params.placement Entrée `{ row, col, voice? }`
 * @param {Record<string, Object>} [params.specialtiesMap={}] Carte des spécialités par pupitre
 * @returns {string} Libellé compact de la tuile
 */
export function resolveStageTileRoleLabel({ member, placement, specialtiesMap = {} }) {
  if (!member) return '';
  const pupitreLabel = String(member.instrument || '').trim();
  const rawVoice = placement?.voice;
  if (!rawVoice) return pupitreLabel;

  const pupitreKey = normalizePupitreKey(pupitreLabel);
  const specConfig = pupitreKey ? specialtiesMap?.[pupitreKey] : null;
  if (specConfig?.enabled && Array.isArray(specConfig.roles) && specConfig.roles.length > 0) {
    const matchedId = matchRoleId(rawVoice, specConfig.roles);
    const matchedRole = specConfig.roles.find((role) => role.id === matchedId);
    if (matchedRole) {
      return `${pupitreLabel} (${matchedRole.abbr || matchedRole.label})`;
    }
  }
  return pupitreLabel;
}

/**
 * Compte dynamiquement tous les pupitres réellement placés sur la grille (multi-univers),
 * ordonnés selon les pupitres configurés de l'association, avec détail compact des sous-rôles.
 *
 * @param {Object} params
 * @param {Object} params.activePlacements Dictionnaire des placements actifs
 * @param {Array} params.presentMembers Participants présents
 * @param {Record<string, Object>} [params.specialtiesMap={}] Carte des spécialités par pupitre
 * @param {string[]} [params.associationPupitres=[]] Ordre canonique des pupitres de l'association
 * @returns {{ pupitres: Array, danceCount: number, totalPlaced: number }}
 */
export function computeDynamicStagePupitreStats({
  activePlacements = {},
  presentMembers = [],
  specialtiesMap = {},
  associationPupitres = []
}) {
  const assocOrderMap = new Map();
  const assocLabelByKey = new Map();
  (associationPupitres || []).forEach((label, idx) => {
    const clean = String(label || '').trim();
    const key = normalizePupitreKey(clean);
    if (!clean || !key) return;
    if (!assocOrderMap.has(key)) assocOrderMap.set(key, idx);
    if (!assocLabelByKey.has(key)) assocLabelByKey.set(key, clean);
  });

  const memberById = new Map((presentMembers || []).map((m) => [m.id, m]));
  const buckets = new Map();
  let danceCount = 0;

  Object.entries(activePlacements || {}).forEach(([uid, pos]) => {
    const member = memberById.get(uid);
    if (!member || !pos) return;
    if (pos.row < 0 || isDanceParticipant(member)) {
      danceCount += 1;
      return;
    }

    const rawName = String(member.instrument || '').trim() || 'Autre';
    const pupitreKey = normalizePupitreKey(rawName) || rawName.toLowerCase();
    const displayName = assocLabelByKey.get(pupitreKey) || rawName;
    if (!buckets.has(pupitreKey)) {
      buckets.set(pupitreKey, {
        pupitreKey,
        pupitreName: displayName,
        total: 0,
        neutralCount: 0,
        countsByRoleId: new Map()
      });
    }

    const bucket = buckets.get(pupitreKey);
    bucket.total += 1;
    const specConfig = specialtiesMap?.[pupitreKey];
    const roles = specConfig?.enabled && Array.isArray(specConfig.roles) ? specConfig.roles : [];
    const matchedRoleId = pos.voice && roles.length > 0 ? matchRoleId(pos.voice, roles) : null;

    if (matchedRoleId) {
      bucket.countsByRoleId.set(matchedRoleId, (bucket.countsByRoleId.get(matchedRoleId) || 0) + 1);
    } else {
      bucket.neutralCount += 1;
    }
  });

  const pupitres = Array.from(buckets.values())
    .sort((a, b) => {
      const idxA = assocOrderMap.has(a.pupitreKey) ? assocOrderMap.get(a.pupitreKey) : Number.MAX_SAFE_INTEGER;
      const idxB = assocOrderMap.has(b.pupitreKey) ? assocOrderMap.get(b.pupitreKey) : Number.MAX_SAFE_INTEGER;
      if (idxA !== idxB) return idxA - idxB;
      return a.pupitreName.localeCompare(b.pupitreName);
    })
    .map((bucket) => {
      const specConfig = specialtiesMap?.[bucket.pupitreKey];
      const roles = specConfig?.enabled && Array.isArray(specConfig.roles) ? specConfig.roles : [];
      const roleBreakdown = roles
        .filter((role) => (bucket.countsByRoleId.get(role.id) || 0) > 0)
        .map((role) => ({
          id: role.id,
          label: role.label,
          abbr: role.abbr || role.label,
          count: bucket.countsByRoleId.get(role.id) || 0
        }));

      const hasAssignedVoices = roleBreakdown.length > 0;
      const detailParts = hasAssignedVoices
        ? [
            ...roleBreakdown.map((r) => `${r.count} ${r.abbr}`),
            ...(bucket.neutralCount > 0 ? [`${bucket.neutralCount} ${bucket.pupitreName}`] : [])
          ]
        : [];
      const detailText = detailParts.join(' · ');
      const compactLabel = hasAssignedVoices
        ? `${bucket.pupitreName} : ${bucket.total} (${detailText})`
        : `${bucket.pupitreName} : ${bucket.total}`;

      return {
        pupitreKey: bucket.pupitreKey,
        pupitreName: bucket.pupitreName,
        total: bucket.total,
        neutralCount: bucket.neutralCount,
        roleBreakdown,
        hasAssignedVoices,
        detailText,
        compactLabel
      };
    });

  return {
    pupitres,
    danceCount,
    totalPlaced: Object.keys(activePlacements || {}).length
  };
}
