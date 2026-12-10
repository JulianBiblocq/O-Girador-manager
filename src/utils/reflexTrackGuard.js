/**
 * Garde-fous de pistes réelles Sequenciador et définitions de pupitres pour le Défi Réflexe (< 95 lignes).
 * Empêche le repli silencieux sur des motifs canoniques inventés lorsque la piste du morceau est absente.
 */

import { normalizeString } from './repertoireMatcher.js';
import { findExplicitTrackSteps } from './reflexPatternCatalog.js';

export const PUPITRE_DEFINITIONS = [
  { key: 'caixa', defaultLabel: 'Caixa', labelKey: null },
  { key: 'tarol', defaultLabel: 'Tarol', labelKey: null },
  { key: 'gongue', defaultLabel: 'Gonguê', labelKey: 'pedagogy.reflex.gongue' },
  { key: 'alfaia', defaultLabel: 'Alfaia', labelKey: null },
  { key: 'marcante', defaultLabel: 'Alfaia Marcante', labelKey: 'pedagogy.reflex.alfaiaMarcante' },
  { key: 'agbe', defaultLabel: 'Agbe / Shekere', labelKey: 'pedagogy.reflex.agbeShekere' },
  { key: 'mineiro', defaultLabel: 'Mineiro / Ganzá', labelKey: 'pedagogy.reflex.mineiroGanza' },
  { key: 'timbal', defaultLabel: 'Timbal', labelKey: 'pedagogy.reflex.timbal' }
];

const hasNonSilentStep = (val) => {
  if (val == null || val === 0 || val === '0' || val === '' || val === '-') return false;
  if (Array.isArray(val)) return val.some(hasNonSilentStep);
  if (typeof val === 'string') return val.replace(/[-0\s]/g, '').length > 0;
  if (typeof val === 'object') {
    return hasNonSilentStep(val.activeSteps || val.steps || val.patterns || val.measures);
  }
  return true;
};

/** Vérifie si le preset décompressé possède au moins une piste percussive réelle avec des frappes actives. */
export function hasPresetPercussionTracks(presetData) {
  if (!presetData || typeof presetData !== 'object') return false;
  const parsed = presetData.parsedData || presetData;

  const tracks = Array.isArray(parsed.tracks) ? parsed.tracks : [];
  if (tracks.some((tr) => tr && hasNonSilentStep(tr.activeSteps || tr.steps || tr.patterns || tr.measures))) {
    return true;
  }

  const expMeasures = Array.isArray(parsed.expandedMeasures) ? parsed.expandedMeasures : [];
  for (const measure of expMeasures) {
    const mTracks = measure?.tracks;
    if (Array.isArray(mTracks) && mTracks.some((tr) => hasNonSilentStep(tr))) return true;
    if (mTracks && typeof mTracks === 'object' && Object.values(mTracks).some((tr) => hasNonSilentStep(tr))) {
      return true;
    }
  }
  return false;
}

/** Vérifie si un pupitre précis dispose d'une piste explicite dans le preset du morceau. */
export function hasExplicitPupitreTrack(presetData, instrumentKey = 'caixa') {
  if (!presetData || !instrumentKey) return false;
  const parsed = presetData.parsedData || presetData;
  const normKey = normalizeString(instrumentKey);

  const expMeasures = Array.isArray(parsed.expandedMeasures) ? parsed.expandedMeasures : [];
  for (let mIdx = 0; mIdx < expMeasures.length; mIdx++) {
    const { hasTrack, steps } = findExplicitTrackSteps(parsed, instrumentKey, mIdx);
    if (hasTrack && Array.isArray(steps) && steps.some((s) => s !== '-')) return true;
  }

  const tracks = Array.isArray(parsed.tracks) ? parsed.tracks : [];
  const matched = tracks.find((tr) => {
    const tName = normalizeString(tr?.name || tr?.customName || tr?.instrument);
    const tId = normalizeString(tr?.instrumentId || tr?.id);
    return (tName && tName.includes(normKey)) || (tId && tId.includes(normKey));
  });
  return Boolean(matched && hasNonSilentStep(matched.activeSteps || matched.steps || matched.patterns || matched.measures));
}

/** Filtre les définitions de pupitres pour ne proposer que ceux présents dans le preset du morceau. */
export function getAvailablePresetPupitres(presetData, definitions = PUPITRE_DEFINITIONS) {
  if (!hasPresetPercussionTracks(presetData)) return [];
  return (definitions || []).filter((def) => hasExplicitPupitreTrack(presetData, def.key));
}

/** Détermine le pupitre initial de l'élève parmi les pupitres disponibles du preset. */
export function resolveInitialReflexPupitre(profileData, availableDefs = []) {
  const raw = String(
    profileData?.instrument || profileData?.instrumentPrincipal || profileData?.instrumentsJoues?.[0] || 'caixa'
  ).toLowerCase();
  const userMatch = PUPITRE_DEFINITIONS.find((p) => raw.includes(p.key))?.key || 'caixa';
  if (!Array.isArray(availableDefs) || availableDefs.length === 0) return userMatch;
  return availableDefs.some((p) => p.key === userMatch) ? userMatch : availableDefs[0].key;
}

/** Retourne un pupitre valide parmi ceux disponibles dans le preset. */
export function pickEffectiveReflexPupitre(selectedPupitre, availableDefs = []) {
  if (!Array.isArray(availableDefs) || availableDefs.length === 0) return selectedPupitre;
  return availableDefs.some((p) => p.key === selectedPupitre) ? selectedPupitre : availableDefs[0].key;
}

/** Extrait la liste des signaux résolus d'un morceau et détermine s'il existe au moins un signal interactif. */
export function resolvePieceSignalsMeta(piece, presetData = null) {
  const parsed = presetData?.parsedData || presetData || piece?.preset?.parsedData || null;
  const rawSignals = (Array.isArray(piece?.sinaisDoMestre) && piece.sinaisDoMestre.length > 0)
    ? piece.sinaisDoMestre
    : (Array.isArray(piece?.activeSinaisDoMestre) && piece.activeSinaisDoMestre.length > 0)
      ? piece.activeSinaisDoMestre
      : (Array.isArray(piece?.preset?.sinaisDoMestre) && piece.preset.sinaisDoMestre.length > 0)
        ? piece.preset.sinaisDoMestre
        : (Array.isArray(parsed?.sinaisDoMestre) ? parsed.sinaisDoMestre : []);

  const overrides = piece?.signalOverrides || {};
  const interactiveCount = rawSignals.filter((sig, idx) => {
    const mesureNum = Math.max(1, parseInt(sig?.mesure ?? sig?.bar ?? sig?.barIndex ?? (idx + 1), 10));
    const sigId = sig?.id || sig?.signalId || `mesure_${mesureNum}`;
    const altId = sig?.signalId || sig?.id || `sig_${idx}`;
    const ov = overrides[sigId] || overrides[altId] || null;
    return !(ov && (ov.mode === 'cueOnly' || ov.mode === 'repere' || ov.isInteractive === false));
  }).length;

  const hasAudio = Boolean(piece?.activeAudioUrl);
  const hasDecompressedTracks = Boolean(piece?.preset?.parsedData) && hasPresetPercussionTracks(piece.preset.parsedData);

  return {
    rawSignals,
    hasSignals: rawSignals.length > 0,
    interactiveCount,
    canPlayReflex: hasAudio && hasDecompressedTracks && interactiveCount > 0
  };
}
