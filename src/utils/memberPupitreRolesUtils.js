/**
 * Helpers de lecture et d'écriture des sous-rôles sur les fiches membres.
 * Garantit la synchronisation miroir rétrocompatible avec les champs historiques
 * (competencesAlfaia, sousInstrument, attributionCaixa et attributionCaixas).
 */
import {
  stripAccentsLower,
  normalizePupitreKey,
  matchRoleId,
  dedupeMatchedRoles
} from './pupitreKeyUtils.js';

/**
 * Lit les sous-rôles d'un membre pour un pupitre donné avec repli rétrocompatible
 * sur competencesAlfaia, ancien nom d'instrument, sousInstrument et attributionCaixa(s).
 * @param {Object} memberDoc
 * @param {string} pupitreName
 * @param {Record<string, Object>} specialtiesMap
 * @returns {string[]}
 */
export function readMemberPupitreRoles(memberDoc, pupitreName, specialtiesMap = {}) {
  const key = normalizePupitreKey(pupitreName);
  if (!key || !memberDoc || typeof memberDoc !== 'object') return [];
  const roles = Array.isArray(specialtiesMap?.[key]?.roles) ? specialtiesMap[key].roles : [];

  if (Array.isArray(memberDoc.specialitesPupitres?.[key])) {
    return dedupeMatchedRoles(memberDoc.specialitesPupitres[key], roles);
  }

  if (key === 'alfaias') {
    if (Array.isArray(memberDoc.competencesAlfaia) && memberDoc.competencesAlfaia.length > 0) {
      return dedupeMatchedRoles(memberDoc.competencesAlfaia, roles);
    }
    const legacySources = [
      memberDoc.instrument,
      memberDoc.instrumentPrincipal,
      ...(Array.isArray(memberDoc.instruments) ? memberDoc.instruments : [])
    ].filter(Boolean);
    const legacyText = stripAccentsLower(legacySources.join(' '));
    const deduced = [];
    if (legacyText.includes('marcante')) deduced.push('marcante');
    if (legacyText.includes('meiao')) deduced.push('meião');
    if (legacyText.includes('repique')) deduced.push('repique');
    return dedupeMatchedRoles(deduced, roles);
  }

  if (key === 'caixas') {
    const legacyFields = [
      memberDoc.sousInstrument,
      memberDoc.attributionCaixa,
      memberDoc.attributionCaixas
    ];
    const rawTokens = legacyFields.flatMap((item) => {
      if (Array.isArray(item)) return item;
      if (typeof item === 'string' && item.trim()) return item.split(/[,/+&]+/);
      return [];
    });
    return dedupeMatchedRoles(rawTokens, roles);
  }

  return [];
}

/**
 * Construit le patch Firestore mettant à jour specialitesPupitres.<key> tout en
 * maintenant en miroir exact les champs legacy (competencesAlfaia et Caixas).
 * @param {Object} memberDoc
 * @param {string} pupitreName
 * @param {string[]|string} selectedRoleIds
 * @param {Record<string, Object>} specialtiesMap
 * @returns {Object}
 */
export function buildMemberPupitreRolesPatch(memberDoc, pupitreName, selectedRoleIds = [], specialtiesMap = {}) {
  const key = normalizePupitreKey(pupitreName);
  if (!key) return {};
  const roles = Array.isArray(specialtiesMap?.[key]?.roles) ? specialtiesMap[key].roles : [];
  const rawList = Array.isArray(selectedRoleIds)
    ? selectedRoleIds
    : (selectedRoleIds ? [selectedRoleIds] : []);
  const cleaned = dedupeMatchedRoles(rawList, roles);

  const patch = {
    specialitesPupitres: {
      ...(memberDoc?.specialitesPupitres || {}),
      [key]: cleaned
    }
  };

  if (key === 'alfaias') {
    patch.competencesAlfaia = [...cleaned];
  }

  if (key === 'caixas') {
    if (cleaned.length === 1) {
      const single = cleaned[0];
      let displayLabel = single;
      if (single === 'caixa') {
        displayLabel = 'Caixa';
      } else if (single === 'tarol') {
        displayLabel = 'Tarol';
      } else {
        displayLabel = roles.find((role) => role.id === single)?.label || single;
      }
      patch.sousInstrument = displayLabel;
      patch.attributionCaixa = displayLabel;
      patch.attributionCaixas = single;
    } else {
      patch.sousInstrument = '';
      patch.attributionCaixa = '';
      patch.attributionCaixas = '';
    }
  }

  return patch;
}

/**
 * Retourne les sous-rôles cochés d'office lors de la validation d'un membre.
 * @param {string} pupitreName
 * @param {Record<string, Object>} specialtiesMap
 * @returns {string[]}
 */
export function getInitialRolesOnMemberValidation(pupitreName, specialtiesMap = {}) {
  const key = normalizePupitreKey(pupitreName);
  if (!key) return [];
  const config = specialtiesMap?.[key];
  if (!config?.enabled || !config?.defaultOnValidate) return [];
  const matched = matchRoleId(config.defaultOnValidate, config.roles);
  return matched ? [matched] : [];
}
