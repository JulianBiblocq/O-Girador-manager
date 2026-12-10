/**
 * Utilitaire d'extraction de la Timeline des Signaux — Conducteur des signaux (<= 160 lignes utiles).
 * Lit sinaisDoMestre, expandedMeasures, measureBpms et bpm du preset Sequenciador,
 * regroupe les plages de mesures vides consécutives et sélectionne les leurres en priorité
 * parmi les vrais signaux illustrés du groupe.
 */

import { normalizeString } from './repertoireMatcher.js';

export const DEFAULT_MESTRE_SIGNALS = [
  { id: 'sig_depart', name: 'Appel de départ', labelKey: 'pedagogy.engine.appelDeDepart', gestureType: 'depart', imageUrl: null },
  { id: 'sig_virada_1', name: 'Appel Virada 1', labelKey: 'pedagogy.engine.appelVirada1', gestureType: 'virada', imageUrl: null },
  { id: 'sig_virada_2', name: 'Appel Virada 2', labelKey: 'pedagogy.engine.appelVirada2', gestureType: 'virada', imageUrl: null },
  { id: 'sig_parada', name: 'Parada / Break', labelKey: 'pedagogy.engine.paradaBreak', gestureType: 'parada', imageUrl: null },
  { id: 'sig_reprise', name: 'Reprise de Baque', labelKey: 'pedagogy.engine.repriseDeBaque', gestureType: 'reprise', imageUrl: null },
  { id: 'sig_arret', name: 'Coupure finale', labelKey: 'pedagogy.engine.coupureFinale', gestureType: 'arret', imageUrl: null },
  { id: 'sig_accel', name: 'Accélération', labelKey: 'pedagogy.engine.acceleration', gestureType: 'tempo', imageUrl: null },
  { id: 'sig_coro', name: 'Appel Voix / Toada', labelKey: 'pedagogy.engine.appelVoixToada', gestureType: 'voix', imageUrl: null }
];

export function shuffleArray(arr) {
  const result = [...(arr || [])];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Résout l'URL de miniature d'un signal depuis ses champs usuels (imageUrl, vignetteUrl, iconUrl). */
export function resolveSignalImage(sig) {
  if (!sig || typeof sig !== 'object') return null;
  const url = sig.imageUrl || sig.vignetteUrl || sig.iconUrl || '';
  return typeof url === 'string' && url.trim() ? url.trim() : null;
}

/**
 * Regroupe les suites de >= 2 mesures consécutives sans signal à placer en une tuile compacte
 * afin d'éliminer tout défilement horizontal inutile sur la frise.
 */
export function buildCompactTimelineSegments(totalMeasures = 16, slotsByMeasure = {}) {
  const safeTotal = Math.max(1, Number(totalMeasures) || 16);
  const segments = [];
  let emptyStart = null;

  const flushEmpty = (endMeasure) => {
    if (emptyStart === null) return;
    const count = endMeasure - emptyStart + 1;
    if (count >= 2) {
      segments.push({ type: 'gap', startMeasure: emptyStart, endMeasure, count });
    } else {
      segments.push({ type: 'measure', measure: emptyStart });
    }
    emptyStart = null;
  };

  for (let m = 1; m <= safeTotal; m++) {
    const slot = slotsByMeasure?.[m] || null;
    if (slot) {
      flushEmpty(m - 1);
      segments.push({ type: 'slot', measure: m, slot });
    } else if (emptyStart === null) {
      emptyStart = m;
    }
  }
  flushEmpty(safeTotal);
  return segments;
}

/** Sélectionne jusqu'à `count` leurres en priorisant les vrais signaux illustrés du groupe. */
function pickBestDistractors(groupCatalog, excludedIds, excludedNames, preferIllustrated, count = 3) {
  const isAvailable = (cand) => cand && !excludedIds.has(cand.id) && !excludedNames.has(normalizeString(cand.name));
  const picked = [];
  const usedIds = new Set(excludedIds);
  const usedNames = new Set(excludedNames);

  const takeFrom = (list) => {
    for (const cand of shuffleArray(list)) {
      if (picked.length >= count) break;
      const norm = normalizeString(cand.name);
      if (usedIds.has(cand.id) || usedNames.has(norm)) continue;
      picked.push(cand);
      usedIds.add(cand.id);
      usedNames.add(norm);
    }
  };

  const groupAvail = groupCatalog.filter(isAvailable);
  if (preferIllustrated) {
    takeFrom(groupAvail.filter((c) => Boolean(c.imageUrl)));
  }
  takeFrom(groupAvail);
  if (picked.length < count) {
    takeFrom(DEFAULT_MESTRE_SIGNALS.filter(isAvailable));
  }
  return picked;
}

/**
 * Construit le défi du Conducteur des signaux (slots, T_annonce, Bac à Signaux et leurres réalistes).
 */
export function buildSignalTimelineChallenge(pieceData = {}, presetData = null, allSignalsCatalog = []) {
  const rawSinais = (Array.isArray(presetData?.sinaisDoMestre) && presetData.sinaisDoMestre.length > 0)
    ? presetData.sinaisDoMestre
    : (presetData?.parsedData?.sinaisDoMestre || pieceData?.sinaisDoMestre || pieceData?.activeSinaisDoMestre || []);
  const safeSignals = (Array.isArray(rawSinais) ? rawSinais : []).filter((s) => s && s.active !== false && !s.deleted);

  const nominalBpm = Number(presetData?.bpm || presetData?.parsedData?.bpm || pieceData?.bpm || 120) || 120;
  const beatsPerMeasure = Number(presetData?.beatsPerMeasure || presetData?.parsedData?.beatsPerMeasure || 4) || 4;
  const measureBpms = presetData?.measureBpms || presetData?.parsedData?.measureBpms || {};
  const expandedMeasures = presetData?.expandedMeasures || presetData?.parsedData?.expandedMeasures || [];

  const getMeasureDuration = (measureNum1Based) => {
    const idx0 = measureNum1Based - 1;
    const rawBpm = Array.isArray(measureBpms) ? measureBpms[idx0] : (measureBpms[measureNum1Based] ?? measureBpms[idx0]);
    const mBpm = Number(rawBpm ?? expandedMeasures[idx0]?.bpm ?? nominalBpm) || nominalBpm;
    return (60 / mBpm) * beatsPerMeasure;
  };
  const getAnnouncementTime = (measureNum1Based) => {
    let totalSec = 0;
    for (let m = 1; m < measureNum1Based; m++) totalSec += getMeasureDuration(m);
    return Number(totalSec.toFixed(3));
  };

  const groupMap = new Map();
  (allSignalsCatalog || []).forEach((sig) => {
    if (sig && (sig.id || sig.name || sig.nom)) {
      const key = sig.id || normalizeString(sig.name || sig.nom);
      groupMap.set(key, { id: sig.id || key, name: sig.name || sig.nom || 'Signal', imageUrl: resolveSignalImage(sig) });
    }
  });
  const groupCatalog = Array.from(groupMap.values());
  const lookupCatalog = [...groupCatalog, ...DEFAULT_MESTRE_SIGNALS.filter((d) => !groupMap.has(d.id))];

  const signalsByMeasureMap = new Map();
  safeSignals.forEach((s, idx) => {
    const m = Math.max(1, parseInt(s.mesure ?? s.bar ?? s.barIndex ?? (idx + 1), 10));
    if (!signalsByMeasureMap.has(m)) {
      const sName = s.nom || s.name || s.signe || s.label || `Signal Mesure ${m}`;
      const normName = normalizeString(sName);
      const matched = lookupCatalog.find((cat) => (s.id && cat.id === s.id) || (s.signalId && cat.id === s.signalId) || normalizeString(cat.name) === normName);
      signalsByMeasureMap.set(m, {
        id: matched?.id || s.id || s.signalId || `sig_m${m}`,
        name: matched?.name || sName,
        imageUrl: matched?.imageUrl || resolveSignalImage(s)
      });
    }
  });

  const sortedMeasures = Array.from(signalsByMeasureMap.keys()).sort((a, b) => a - b);
  const slots = sortedMeasures.map((mesure) => {
    const targetSignal = signalsByMeasureMap.get(mesure);
    const announcementTime = getAnnouncementTime(mesure);
    const slotDistractors = pickBestDistractors(
      groupCatalog,
      new Set([targetSignal.id]),
      new Set([normalizeString(targetSignal.name)]),
      Boolean(targetSignal.imageUrl),
      3
    );
    return { slotId: `slot_m${mesure}`, mesure, announcementTime, timestamp: announcementTime, targetSignal, options: shuffleArray([targetSignal, ...slotDistractors]) };
  });

  const realSignalsMap = new Map();
  slots.forEach((sl) => realSignalsMap.set(sl.targetSignal.id, sl.targetSignal));
  const realSignals = Array.from(realSignalsMap.values());
  const preferIllustratedTray = realSignals.some((r) => Boolean(r.imageUrl));
  const distractors = pickBestDistractors(
    groupCatalog,
    new Set(realSignalsMap.keys()),
    new Set(realSignals.map((r) => normalizeString(r.name))),
    preferIllustratedTray,
    3
  );
  const signalTray = slots.length > 0 ? shuffleArray([...realSignals, ...distractors]) : [];

  const slotsByMeasure = {};
  slots.forEach((s) => { slotsByMeasure[s.mesure] = s; });

  const tracks = presetData?.tracks || presetData?.parsedData?.tracks || [];
  let trackMax = Array.isArray(expandedMeasures) ? expandedMeasures.length : 0;
  tracks.forEach((t) => {
    if (Array.isArray(t.patterns)) {
      t.patterns.forEach((p) => Object.keys(p?.measureAssignments || {}).forEach((idx) => { if (Number(idx) + 1 > trackMax) trackMax = Number(idx) + 1; }));
    }
    if (Array.isArray(t.measures) && t.measures.length > trackMax) trackMax = t.measures.length;
    if (Array.isArray(t.steps) && Math.ceil(t.steps.length / 16) > trackMax) trackMax = Math.ceil(t.steps.length / 16);
  });
  const maxSigM = sortedMeasures.length > 0 ? sortedMeasures[sortedMeasures.length - 1] : 0;
  const totalMeasures = Math.max(16, maxSigM > 0 ? maxSigM + 2 : 16, trackMax);

  const measureTimestamps = {};
  for (let m = 1; m <= totalMeasures; m++) measureTimestamps[m] = getAnnouncementTime(m);

  return {
    slots, slotsByMeasure, signalTray, distractors, totalMeasures, totalSignals: slots.length, nominalBpm, measureTimestamps,
    audioUrl: pieceData?.activeAudioUrl || pieceData?.audioUrl || pieceData?.preset?.audioUrl || presetData?.audioUrl || null
  };
}

export const extractConductorChallenge = buildSignalTimelineChallenge;
