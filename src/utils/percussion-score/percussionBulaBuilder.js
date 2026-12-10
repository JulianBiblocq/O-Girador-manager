/**
 * Constructeur pur de la Légende (Bula) dynamique bilingue (FR / PT-BR) d'un `ScoreDocumentIR`.
 * Fusionne automatiquement les familles multi-pistes (`Caixa / Tarol`, `Alfaias`) pour éviter
 * toute redondance et n'inclut que les frappes réellement rencontrées dans les pupitres cochés.
 */
import {
  ALFAIA_INSTRUMENT_IDS,
  CAIXA_INSTRUMENT_IDS,
  getPercussionStaffSpec,
} from './percussionInstrumentConfig.js';
import {
  getAlfaiaEquipmentLabel,
  getTechniqueBulaLabel,
  getTimbalHandLegend,
} from './percussionBulaLabels.js';

function resolvePartEquipment(part, alfaiaEquipment) {
  if (!ALFAIA_INSTRUMENT_IDS.has(part.instrumentId) && !part.isUnisonGroup) return null;
  if (part.alfaiaEquipment) return part.alfaiaEquipment;
  if (part.trackId && alfaiaEquipment?.byTrackId?.[part.trackId]?.equipment) {
    return alfaiaEquipment.byTrackId[part.trackId].equipment;
  }
  if (alfaiaEquipment?.byRole?.[part.instrumentId]) {
    return alfaiaEquipment.byRole[part.instrumentId];
  }
  return alfaiaEquipment?.global || 'macaneta';
}

function buildStrokeDedupKey(note) {
  return [
    note.techniqueId || 'generic',
    note.displayStep || 'E',
    note.displayOctave ?? 4,
    note.lineOffset ?? 0,
    note.notehead || 'normal',
    note.svgNotehead || '',
    note.svgFilled ?? note.noteheadFilled ?? '',
    note.ghost ? 'g' : '',
    note.hasGraceFlam ? 'f' : '',
    note.tremoloMarks || 0,
    note.staccato ? 's' : '',
  ].join('|');
}

function resolveBulaFamilyKey(part) {
  if (ALFAIA_INSTRUMENT_IDS.has(part.instrumentId) || part.isUnisonGroup) return 'alfaias';
  if (CAIXA_INSTRUMENT_IDS.has(part.instrumentId)) return 'caixa_tarol';
  return part.isPalmasMode ? 'palmas' : part.instrumentId;
}

function resolveGroupEquipmentInfo(familyKey, groupParts, alfaiaEquipment, normLang) {
  if (familyKey !== 'alfaias') return { alfaiaEquipment: null, equipmentLabel: null };
  const eqPairs = groupParts.map((p) => ({
    name: p.displayName,
    eq: resolvePartEquipment(p, alfaiaEquipment),
  }));
  const uniqueEqs = [...new Set(eqPairs.map((e) => e.eq).filter(Boolean))];
  if (uniqueEqs.length === 0) return { alfaiaEquipment: null, equipmentLabel: null };
  if (uniqueEqs.length === 1) {
    return {
      alfaiaEquipment: uniqueEqs[0],
      equipmentLabel: getAlfaiaEquipmentLabel(uniqueEqs[0], normLang),
    };
  }
  return {
    alfaiaEquipment: uniqueEqs[0],
    equipmentLabel: eqPairs.map((e) => `${e.name} : ${getAlfaiaEquipmentLabel(e.eq, normLang)}`).join(' · '),
  };
}

function resolveGroupIdentity(familyKey, groupParts) {
  const first = groupParts[0];
  if (groupParts.length > 1 && familyKey === 'caixa_tarol') {
    return { partId: 'bula_caixa_tarol', instrumentId: 'caixa_tarol', displayName: 'Caixa / Tarol' };
  }
  if (groupParts.length > 1 && familyKey === 'alfaias') {
    return { partId: 'bula_alfaias', instrumentId: 'alfaias', displayName: 'Alfaias' };
  }
  return { partId: first.id, instrumentId: first.instrumentId, displayName: first.displayName };
}

/**
 * Construit le modèle pur de la Bula (légende) dédoublonné par famille pour le graveur SVG A4.
 */
export function buildScoreBulaModel(scoreIR, { lang = 'fr' } = {}) {
  const normLang = lang === 'pt' || lang === 'br' ? 'pt' : 'fr';
  const parts = Array.isArray(scoreIR?.parts) ? scoreIR.parts : [];
  const hasVocal = parts.some((p) => p.kind === 'vocal');
  const familyBuckets = new Map();

  for (const part of parts) {
    if (part.kind !== 'percussion') continue;
    const famKey = resolveBulaFamilyKey(part);
    if (!familyBuckets.has(famKey)) familyBuckets.set(famKey, []);
    familyBuckets.get(famKey).push(part);
  }

  const bulaParts = [];
  for (const [familyKey, groupParts] of familyBuckets.entries()) {
    const entryMap = new Map();
    for (const part of groupParts) {
      for (const measure of part.measures || []) {
        for (const note of measure.notes || []) {
          if (note.isRest || note.isGrace) continue;
          const key = buildStrokeDedupKey(note);
          if (!entryMap.has(key)) {
            entryMap.set(key, {
              techniqueId: note.techniqueId || 'generic',
              symbols: note.symbol ? [note.symbol] : [],
              displayStep: note.displayStep,
              displayOctave: note.displayOctave,
              lineOffset: note.lineOffset ?? 0,
              notehead: note.notehead || 'normal',
              noteheadFilled: note.noteheadFilled ?? null,
              svgNotehead: note.svgNotehead || null,
              svgFilled: note.svgFilled ?? null,
              isOpen: note.techniqueId === 'apito_long',
              ghost: Boolean(note.ghost),
              accent: Boolean(note.accent),
              hasGraceFlam: Boolean(note.hasGraceFlam),
              graceDisplayStep: note.graceDisplayStep || null,
              graceDisplayOctave: note.graceDisplayOctave ?? null,
              tremoloMarks: note.tremoloMarks || 0,
              staccato: Boolean(note.staccato),
              label: getTechniqueBulaLabel(note.techniqueId, normLang),
            });
          } else if (note.symbol) {
            const existing = entryMap.get(key);
            if (!existing.symbols.includes(note.symbol)) existing.symbols.push(note.symbol);
          }
        }
      }
    }

    const first = groupParts[0];
    const staffLines = first.staffLines || 1;
    const defaultStem = first.defaultStem || getPercussionStaffSpec(first.instrumentId, { isPalmasOnly: Boolean(first.isPalmasMode) }).defaultStem;
    const identity = resolveGroupIdentity(familyKey, groupParts);
    const eqInfo = resolveGroupEquipmentInfo(familyKey, groupParts, scoreIR?.alfaiaEquipment, normLang);

    bulaParts.push({
      ...identity,
      memberInstrumentIds: [...new Set(groupParts.map((p) => p.instrumentId))],
      staffLines,
      defaultStem,
      isPalmasMode: Boolean(first.isPalmasMode),
      handLegend: staffLines === 5 ? getTimbalHandLegend(normLang) : null,
      ...eqInfo,
      entries: Array.from(entryMap.values()),
    });
  }

  return { lang: normLang, hasVocal, alfaiaEquipment: scoreIR?.alfaiaEquipment || null, parts: bulaParts };
}
