/**
 * Helper CSV dédié aux colonnes d'historique relationnel CRM Diffusion
 * (`historique_relation`, `annees_historique`, `dernier_tarif_pratique`, `a_verifier`, `motif_verification`).
 */

import { normalizeBooleanFlag } from './diffusionProspectNormalizers.js';
import {
  mergeHistoryYears,
  normalizeHistoryYears,
  normalizeRelationHistory,
  normalizeTarifAmount,
  promoteRelationHistory
} from './diffusionHistoryUtils.js';

export const HISTORY_HEADER_ALIASES = {
  historique_relation: [
    'historiquerelation',
    'anteriorite',
    'anterioriterelation',
    'relationhistory',
    'historicorelacao',
    'historico',
    'dejjoue',
    'dejajoue'
  ],
  annees_historique: [
    'anneeshistorique',
    'annees',
    'historyyears',
    'anoshistorico',
    'anos'
  ],
  dernier_tarif_pratique: [
    'derniertarifpratique',
    'derniertarif',
    'tarifpratique',
    'lasttarif',
    'lastprice',
    'ultimovalor',
    'ultimocache',
    'cache'
  ],
  a_verifier: [
    'averifier',
    'toverify',
    'check',
    'averificar',
    'verificar',
    'revisar'
  ],
  motif_verification: [
    'motifverification',
    'motifaverifier',
    'verifyreason',
    'motivoverificacao',
    'motivoverificar'
  ]
};

export const EMPTY_CSV_HISTORY_FIELDS = Object.freeze({
  historique_relation: undefined,
  annees_historique: '',
  dernier_tarif_pratique: undefined,
  a_verifier: undefined,
  motif_verification: ''
});

/** Applique une cellule CSV brute correspondant à une colonne d'historique. */
export function applyHistoryCsvCell(contact, field, trimmed) {
  if (field === 'historique_relation') {
    contact.historique_relation = normalizeRelationHistory(trimmed, { allowEmpty: true });
    return true;
  }
  if (field === 'annees_historique') {
    contact.annees_historique = normalizeHistoryYears(trimmed);
    return true;
  }
  if (field === 'dernier_tarif_pratique') {
    contact.dernier_tarif_pratique = normalizeTarifAmount(trimmed, { allowEmpty: true });
    return true;
  }
  if (field === 'a_verifier') {
    contact.a_verifier = normalizeBooleanFlag(trimmed, { allowEmpty: true });
    return true;
  }
  if (field === 'motif_verification') {
    contact.motif_verification = trimmed;
    return true;
  }
  return false;
}

/** Extrait les champs d'historique normalisés (mode doublon avec `undefined` vs nouveau avec défauts). */
export function extractCsvHistoryFields(raw = {}) {
  const dupHistory = {
    historique_relation: normalizeRelationHistory(raw.historique_relation, { allowEmpty: true }),
    annees_historique: normalizeHistoryYears(raw.annees_historique),
    dernier_tarif_pratique: normalizeTarifAmount(raw.dernier_tarif_pratique, { allowEmpty: true }),
    a_verifier: normalizeBooleanFlag(raw.a_verifier, { allowEmpty: true }),
    motif_verification: String(raw.motif_verification || '').trim()
  };
  const newHistory = {
    historique_relation: dupHistory.historique_relation ?? 'aucun',
    annees_historique: dupHistory.annees_historique,
    dernier_tarif_pratique: dupHistory.dernier_tarif_pratique ?? null,
    a_verifier: dupHistory.a_verifier ?? false,
    motif_verification: dupHistory.motif_verification
  };
  return { dupHistory, newHistory };
}

/** Fusionne sans régression les colonnes d'historique sur un contact existant. */
export function applyHistoryMergePatch(existing = {}, incoming = {}, merged = {}) {
  const nextRel = normalizeRelationHistory(incoming.historique_relation, { allowEmpty: true });
  if (nextRel) {
    const promoted = promoteRelationHistory(existing.historique_relation, nextRel);
    const prevNorm = normalizeRelationHistory(existing.historique_relation);
    if (promoted !== prevNorm || (!existing.historique_relation && promoted !== 'aucun')) {
      merged.historique_relation = promoted;
    }
  }
  const nextYears = normalizeHistoryYears(incoming.annees_historique);
  if (nextYears) {
    merged.annees_historique = mergeHistoryYears(existing.annees_historique, nextYears);
  }
  const nextTarif = normalizeTarifAmount(incoming.dernier_tarif_pratique, { allowEmpty: true });
  if (typeof nextTarif === 'number' && nextTarif > 0) {
    merged.dernier_tarif_pratique = nextTarif;
  }
  const nextVerify = normalizeBooleanFlag(incoming.a_verifier, { allowEmpty: true });
  if (typeof nextVerify === 'boolean') {
    merged.a_verifier = nextVerify;
  }
  const nextReason = String(incoming.motif_verification ?? '').trim();
  if (nextReason) {
    merged.motif_verification = nextReason;
  }
  return merged;
}
