/**
 * Alignement temporel pur entre la timeline vocale (Cantador) et la timeline percussive
 * (Sequenciador) : synchronisation d'anacrouse M0 (pré-roll ou silences exacts), bouclage
 * d'ostinato percussif sous une Toada plus longue, sections et arbitrage des Signes du Mestre.
 */
import { expandMeasureBarEvents } from '../sequencer-decoder/sequencerStepExpander.js';

/**
 * Calcule l'index de mesure percussive (0-indexé) correspondant à `mainMeasureIndex`
 * en bouclant proprement sur `loopRegion` (ou hors intro bornée) si la Toada est plus longue.
 */
export function resolvePercussionMeasureSourceIndex(mainMeasureIndex, totalPercMeasures, decodedPreset = null) {
  if (totalPercMeasures <= 0) return -1;
  if (mainMeasureIndex < totalPercMeasures) return mainMeasureIndex;

  const loop = decodedPreset?.loopRegion;
  if (loop?.isLoopRegionActive && loop.loopStartMeasure != null && loop.loopEndMeasure != null) {
    const start = Math.max(0, Math.min(totalPercMeasures - 1, Math.trunc(Number(loop.loopStartMeasure))));
    const end = Math.max(start, Math.min(totalPercMeasures - 1, Math.trunc(Number(loop.loopEndMeasure))));
    const span = end - start + 1;
    if (mainMeasureIndex >= start && span > 0) {
      return start + ((mainMeasureIndex - start) % span);
    }
  }

  const introSec = (decodedPreset?.songSections || []).find(
    (s) => s.startMeasure === 0 && s.endMeasure < totalPercMeasures - 1 && /intro|appel|chamada/i.test(s.name || '')
  );
  if (introSec) {
    const loopStart = introSec.endMeasure + 1;
    const span = totalPercMeasures - loopStart;
    if (span > 0) return loopStart + ((mainMeasureIndex - loopStart) % span);
  }

  return mainMeasureIndex % totalPercMeasures;
}

/**
 * Extrait la tranche de fin du `preRollActiveSteps` percussif alignée sur la durée exacte
 * `pickupDivisions` d'une anacrouse vocale M0 (ou retourne `[]` pour combler en silences).
 */
export function extractPercussionPickupEvents(pupitre, pickupDivisions, baseGeometry, preRollEnabled = false) {
  const preSteps = pupitre?.preRollActiveSteps;
  if (!preRollEnabled || !Array.isArray(preSteps) || preSteps.length === 0 || !baseGeometry) return [];

  const expanded = expandMeasureBarEvents(
    { pattern: { id: 'preroll', stepCount: preSteps.length }, activeSteps: preSteps, blockOffset: 0 },
    baseGeometry
  );
  const fullDiv = baseGeometry.measureDivisions || 576;
  const sliceStart = Math.max(0, fullDiv - pickupDivisions);

  return expanded.events
    .filter((evt) => evt.startDiv >= sliceStart && evt.startDiv < fullDiv)
    .map((evt) => ({
      ...evt,
      startDiv: evt.startDiv - sliceStart,
      durationDiv: Math.min(evt.durationDiv, fullDiv - evt.startDiv),
    }));
}

/**
 * Résout la table des Signes du Mestre indexés par numéro de mesure (1-indexé, `0` pour pré-roll)
 * en respectant la priorité absolue des arbitrages Mestre (`piece.sinaisDoMestre`).
 */
export function buildMeasureSignalsMap(piece = null, decodedPreset = null) {
  const rawList =
    (Array.isArray(piece?.sinaisDoMestre) && piece.sinaisDoMestre.length > 0 && piece.sinaisDoMestre) ||
    (Array.isArray(piece?.activeSinaisDoMestre) && piece.activeSinaisDoMestre.length > 0 && piece.activeSinaisDoMestre) ||
    (Array.isArray(decodedPreset?.signals) ? decodedPreset.signals : []);

  const byMeasure = new Map();
  for (const sig of rawList) {
    if (!sig) continue;
    const mNum = sig.isPreRoll ? 0 : Math.max(1, Number(sig.mesure || sig.measure || 1));
    const list = byMeasure.get(mNum) || [];
    list.push({
      signalId: sig.signalId || sig.id || '',
      name: String(sig.name || sig.nom || sig.label || sig.signalId || '').trim(),
      description: String(sig.description || sig.consigne || '').trim(),
      isPreRoll: Boolean(sig.isPreRoll),
    });
    byMeasure.set(mNum, list);
  }
  return byMeasure;
}

/**
 * Indexe les sections (`songSections`) et marqueurs (`songMarkers`) par index de mesure principal (0-indexé).
 */
export function buildMeasureSectionsMap(decodedPreset = null) {
  const byMainIdx = new Map();
  for (const sec of decodedPreset?.songSections || []) {
    if (!sec?.name) continue;
    const idx = Math.max(0, Math.trunc(Number(sec.startMeasure) || 0));
    const prev = byMainIdx.get(idx);
    if (!prev || sec.level === 0) byMainIdx.set(idx, sec.name);
  }
  for (const mk of decodedPreset?.songMarkers || []) {
    if (!mk?.name) continue;
    const idx = Math.max(0, Math.trunc(Number(mk.measure) || 0));
    if (!byMainIdx.has(idx)) byMainIdx.set(idx, mk.name);
  }
  return byMainIdx;
}
