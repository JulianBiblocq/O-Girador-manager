/**
 * Utilitaires d'analyse de pistes Sequenciador et de génération de leurres de motifs rythmiques (< 120 lignes).
 * Empêche la fabrication de fausses questions Alfaia sans piste active et garantit 3 leurres visuellement distincts.
 */

const isStepActive = (step) => {
  if (step == null || step === '' || step === 0 || step === '0' || step === '-') return false;
  if (Array.isArray(step)) return step.some(isStepActive);
  if (typeof step === 'string') return step.replace(/[-0\s]/g, '').length > 0;
  return true;
};

const extractTrackRawSteps = (track) => {
  if (!track || typeof track !== 'object') return null;
  if (track.activeSteps) return track.activeSteps;
  if (track.steps) return track.steps;
  if (Array.isArray(track.patterns)) {
    const first = track.patterns.find((p) => p && (p.activeSteps || p.steps));
    if (first) return first.activeSteps || first.steps;
  }
  if (Array.isArray(track.measures) && track.measures.length > 0) {
    const first = track.measures.find((m) => m && (m.activeSteps || m.steps || Array.isArray(m)));
    if (first) return first.activeSteps || first.steps || first;
  }
  return null;
};

/** Formate une séquence brute de pas en tableau de 16 symboles ('-' pour silence). */
export function normalizePatternSteps(rawSteps) {
  if (!rawSteps) return [];
  const arr = Array.isArray(rawSteps) ? rawSteps : String(rawSteps).split('');
  return arr.map((s) => (s === 0 || s === '0' || s === '' || s == null ? '-' : String(s))).slice(0, 16);
}

/** Vérifie que des données décompressées Sequenciador contiennent réellement une piste Alfaia active. */
export function hasActiveAlfaiaTrack(parsedSeqData) {
  if (!parsedSeqData || typeof parsedSeqData !== 'object') return false;
  const tracks = Array.isArray(parsedSeqData.tracks)
    ? parsedSeqData.tracks
    : (Array.isArray(parsedSeqData.parsedData?.tracks) ? parsedSeqData.parsedData.tracks : null);

  if (Array.isArray(tracks) && tracks.length > 0) {
    const alfaiaTracks = tracks.filter((tr) => {
      const label = String(tr?.name || tr?.instrument || tr?.customName || tr?.instrumentId || '').toLowerCase();
      return label.includes('alfaia');
    });
    if (alfaiaTracks.some((tr) => isStepActive(extractTrackRawSteps(tr)) || (typeof tr.notation === 'string' && isStepActive(tr.notation)))) {
      return true;
    }
  }

  const expMeasures = parsedSeqData.expandedMeasures || parsedSeqData.parsedData?.expandedMeasures;
  if (Array.isArray(expMeasures)) {
    for (const measure of expMeasures) {
      const mTracks = measure?.tracks;
      if (mTracks && typeof mTracks === 'object' && !Array.isArray(mTracks)) {
        for (const [k, val] of Object.entries(mTracks)) {
          if (k.toLowerCase().includes('alfaia') && isStepActive(val?.activeSteps || val?.steps || val)) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

const countStepDifferences = (a, b) => {
  const len = Math.max(a.length, b.length);
  let diffs = 0;
  for (let i = 0; i < len; i++) {
    if ((a[i] || '-') !== (b[i] || '-')) diffs++;
  }
  return diffs;
};

/**
 * Construit 3 leurres visuellement distincts pour un motif rythmique :
 * 1. Puise d'abord dans les autres presets du groupe pour le même pupitre.
 * 2. Complète par des mutations d'au moins 2 à 3 pas distincts.
 */
export function buildDistinctPatternDistractors(formatted, userInst = 'alfaia', allPresets = [], currentSeqId = null) {
  const patText = formatted.join(' ');
  const distractors = [];
  const seen = new Set([patText]);
  const normInst = String(userInst || '').toLowerCase();

  const tryPush = (candidate, minDiff = 2) => {
    if (!Array.isArray(candidate) || candidate.length === 0) return false;
    const key = candidate.join(' ');
    if (seen.has(key) || !candidate.some((s) => s !== '-')) return false;
    if (countStepDifferences(formatted, candidate) < minDiff) return false;
    if (distractors.some((d) => countStepDifferences(d, candidate) < 2)) return false;
    seen.add(key);
    distractors.push(candidate);
    return true;
  };

  // 1. Puiser dans les autres morceaux pour le même pupitre
  const otherPresets = [...(Array.isArray(allPresets) ? allPresets : [])]
    .filter((p) => p && p.id !== currentSeqId && p.presetId !== currentSeqId)
    .sort(() => Math.random() - 0.5);

  for (const preset of otherPresets) {
    if (distractors.length >= 3) break;
    const tracks = preset.parsedData?.tracks || preset.tracks || [];
    if (!Array.isArray(tracks)) continue;
    const matched = tracks.find((tr) => String(tr?.name || tr?.instrument || '').toLowerCase().includes(normInst));
    if (!matched) continue;
    const normSteps = normalizePatternSteps(extractTrackRawSteps(matched));
    if (normSteps.length === formatted.length) {
      tryPush(normSteps, 2);
    }
  }

  // 2. Compléter par mutations de 2 à 3 pas distincts
  const hitSymbol = formatted.find((s) => s !== '-') || 'X';
  const altSymbol = formatted.includes('I') ? 'I' : hitSymbol;
  for (let att = 0; distractors.length < 3 && att < 60; att++) {
    const fake = [...formatted];
    const mutations = fake.length >= 6 ? (att % 2 === 0 ? 3 : 2) : Math.min(2, fake.length);
    const chosenIndices = new Set();
    while (chosenIndices.size < mutations && chosenIndices.size < fake.length) {
      chosenIndices.add(Math.floor(Math.random() * fake.length));
    }
    for (const idx of chosenIndices) {
      fake[idx] = fake[idx] === '-' ? (idx % 2 === 0 ? hitSymbol : altSymbol) : '-';
    }
    tryPush(fake, Math.min(2, fake.length));
  }

  // Repli ultime si le motif est très court
  for (let att = 0; distractors.length < 3 && att < 30; att++) {
    const fake = [...formatted];
    const idx = Math.floor(Math.random() * fake.length);
    fake[idx] = fake[idx] === '-' ? hitSymbol : '-';
    tryPush(fake, 1);
  }

  return distractors.slice(0, 3);
}
