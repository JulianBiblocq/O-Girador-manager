/**
 * Résolution exacte de l'équipement Alfaia (`macaneta`, `fina`, `bacalhau`) global et par rôle
 * (`marcante`, `meiao`, `repique`), et extraction de la structure globale (sections, marqueurs, boucle).
 */
import { migrateSequencerPreset } from './sequencerVersionMigrator.js';
import { expandSequencerTimeline } from './sequencerTimelineExpander.js';

const EQUIPMENT_RANK = { macaneta: 0, fina: 1, bacalhau: 2 };
const ALFAIA_ROLES = new Set(['marcante', 'meiao', 'repique']);

function normalizeEquipmentKey(value) {
  const low = String(value || '').trim().toLowerCase();
  if (low === 'bacalhau') return 'bacalhau';
  if (low === 'fina') return 'fina';
  if (low === 'macaneta' || low === 'maçaneta') return 'macaneta';
  return null;
}

function pickHigherEquipment(a, b) {
  const normA = normalizeEquipmentKey(a) || 'macaneta';
  const normB = normalizeEquipmentKey(b) || 'macaneta';
  return EQUIPMENT_RANK[normA] >= EQUIPMENT_RANK[normB] ? normA : normB;
}

function scanStepsForFlags(steps, flags) {
  if (!steps) return;
  if (typeof steps === 'string') {
    if (/[Ii]/.test(steps)) flags.hasBacalhau = true;
    if (/[Aa]/.test(steps)) flags.hasFina = true;
    return;
  }
  if (Array.isArray(steps)) {
    steps.forEach((item) => scanStepsForFlags(item, flags));
  }
}

/**
 * Résout l'équipement Alfaia (`macaneta`, `fina`, `bacalhau`) en combinant `alfaiaEquipment`
 * déclaré et l'analyse réelle des frappes (héritage Maître/Esclave, pré-roll et variations).
 * Priorité stricte : `I`/`i` -> `bacalhau` > `A`/`a` -> `fina` > défaut `macaneta`.
 */
export function resolveAlfaiaEquipment(presetOrParsedData, existingTimeline = null) {
  const parsedData = presetOrParsedData?.parsedData || presetOrParsedData || {};
  const declaredRaw = presetOrParsedData?.alfaiaEquipment ?? parsedData?.alfaiaEquipment ?? null;
  const migrated = migrateSequencerPreset(presetOrParsedData);
  const timeline = existingTimeline || expandSequencerTimeline(migrated, parsedData);

  const byRole = { marcante: null, meiao: null, repique: null };
  const byTrackId = {};
  let globalEq =
    normalizeEquipmentKey(typeof declaredRaw === 'string' ? declaredRaw : declaredRaw?.global) ||
    'macaneta';

  for (const track of migrated.rawTracks) {
    const isAlfaia = ALFAIA_ROLES.has(track.instrumentId) || /alfaia/i.test(track.displayName || '');
    if (!isAlfaia || track.isBusFolder || track.isLinkFolder || track.isToadaBus) continue;

    const flags = { hasBacalhau: false, hasFina: false };
    scanStepsForFlags(track.preRollActiveSteps, flags);

    const activePatternIds = new Set();
    let hadSilencedOverride = false;
    for (const measure of timeline.measures) {
      const bar = measure.trackBars?.[track.id];
      if (bar?.source === 'override_silence') hadSilencedOverride = true;
      if (bar?.patternId != null) activePatternIds.add(String(bar.patternId));
      for (const evt of bar?.events || []) {
        scanStepsForFlags(evt.symbol, flags);
      }
    }

    const patternsToScan =
      activePatternIds.size > 0
        ? (track.patterns || []).filter((p) => activePatternIds.has(String(p.id)))
        : (hadSilencedOverride ? [] : (track.patterns || []));

    for (const pat of patternsToScan) {
      if (activePatternIds.size === 0) scanStepsForFlags(pat.activeSteps, flags);
      for (const variation of pat.variations || []) {
        scanStepsForFlags(variation.steps, flags);
      }
    }

    const detected = flags.hasBacalhau ? 'bacalhau' : flags.hasFina ? 'fina' : 'macaneta';
    const configuredRole =
      declaredRaw && typeof declaredRaw === 'object'
        ? (declaredRaw[track.instrumentId] ??
          declaredRaw.byRole?.[track.instrumentId] ??
          declaredRaw[track.id])
        : (typeof declaredRaw === 'string' ? declaredRaw : null);
    const resolvedEq = pickHigherEquipment(detected, configuredRole);

    byTrackId[track.id] = {
      role: track.instrumentId,
      equipment: resolvedEq,
      hasBacalhau: resolvedEq === 'bacalhau',
      hasFina: resolvedEq === 'fina'
    };

    if (ALFAIA_ROLES.has(track.instrumentId)) {
      byRole[track.instrumentId] = byRole[track.instrumentId]
        ? pickHigherEquipment(byRole[track.instrumentId], resolvedEq)
        : resolvedEq;
    }
    globalEq = pickHigherEquipment(globalEq, resolvedEq);
  }

  return {
    global: globalEq,
    byRole,
    byTrackId,
    hasBacalhau: globalEq === 'bacalhau',
    hasFina: globalEq === 'fina'
  };
}

/**
 * Extrait la structure globale du morceau : sections (niveaux 0 et 1), marqueurs et zone de boucle.
 */
export function extractSequencerStructure(presetOrParsedData) {
  const data = presetOrParsedData?.parsedData || presetOrParsedData || {};
  const songSections = Array.isArray(data.songSections)
    ? data.songSections.map((sec, idx) => ({
        id: sec?.id ?? `sec_${idx}`,
        name: String(sec?.name || sec?.label || '').trim(),
        level: Number(sec?.level ?? sec?.depth ?? 0) === 1 ? 1 : 0,
        startMeasure: Math.max(0, Math.trunc(Number(sec?.startMeasure) || 0)),
        endMeasure: Math.max(0, Math.trunc(Number(sec?.endMeasure ?? sec?.startMeasure) || 0)),
        color: sec?.color || null
      }))
    : [];

  const songMarkers = Array.isArray(data.songMarkers)
    ? data.songMarkers.map((mk, idx) => ({
        id: mk?.id ?? `mk_${idx}`,
        name: String(mk?.name || mk?.label || '').trim(),
        measure: Math.max(0, Math.trunc(Number(mk?.measure ?? mk?.measureIndex) || 0)),
        color: mk?.color || null
      }))
    : [];

  const loopRegion = {
    isLoopRegionActive: Boolean(data.isLoopRegionActive),
    loopStartMeasure: data.loopStartMeasure ?? null,
    loopEndMeasure: data.loopEndMeasure ?? null,
    loopMode: data.loopMode || null
  };

  return { songSections, songMarkers, loopRegion };
}
