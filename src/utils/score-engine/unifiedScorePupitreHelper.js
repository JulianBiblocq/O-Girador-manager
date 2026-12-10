/**
 * Résolution pure des pupitres disponibles sur un morceau (`vocal` + pistes percussives Sequenciador),
 * pré-sélection intelligente (Chant + instrument principal de l'adhérent, ou tous les pupitres)
 * et regroupement optionnel `alfaiasMode: 'auto_unison'`. Module pur (0 dépendance React/DOM).
 */
import {
  ALFAIA_INSTRUMENT_IDS,
  isTrackPalmasOnly,
} from '../percussion-score/percussionInstrumentConfig.js';

const USER_INSTRUMENT_MATCHERS = [
  [/marcante/, ['marcante']],
  [/meiao/, ['meiao']],
  [/repique/, ['repique']],
  [/alfaia/, ['marcante', 'meiao', 'repique']],
  [/tarol/, ['tarol']],
  [/caixa/, ['caixa']],
  [/gongue|campana/, ['gongue']],
  [/agbe|xequere|shekere|\babe\b/, ['agbe']],
  [/mineiro|ganza/, ['mineiro']],
  [/timbal|timbau|palma/, ['timbal']],
  [/apito/, ['apito']],
  [/chant|canto|puxador|coro|toada|voix|voz|vocal/, ['vocal']],
];

function normalizeInstrumentText(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function collectTrackEvents(trackId, measures = []) {
  const all = [];
  for (const m of measures) {
    const evts = m?.trackBars?.[trackId]?.events;
    if (Array.isArray(evts) && evts.length > 0) all.push(...evts);
  }
  return all;
}

/**
 * Liste les pupitres disponibles pour un morceau (Chant si pack vocal actif + pistes percussives actives).
 */
export function listAvailableScorePupitres({ vocalPack = null, decodedPreset = null, lang = 'fr' } = {}) {
  const normLang = lang === 'pt' || lang === 'br' ? 'pt' : 'fr';
  const pupitres = [];

  const hasVocal = Boolean(vocalPack && Array.isArray(vocalPack.patterns) && vocalPack.patterns.length > 0);
  if (hasVocal) {
    pupitres.push({
      id: 'vocal',
      kind: 'vocal',
      instrumentId: 'vocal',
      role: 'voice',
      displayName: normLang === 'pt' ? 'Canto (Puxador & Coro)' : 'Chant (Puxador & Coro)',
      isPalmasOnly: false,
    });
  }

  const percTracks = (decodedPreset?.tracks || []).filter(
    (t) => t && (t.family === 'percussion' || t.family === 'apito')
  );
  const measures = decodedPreset?.measures || [];
  const activeUnmuted = percTracks.filter((t) => !t.muted && collectTrackEvents(t.id, measures).length > 0);
  const effectiveTracks =
    activeUnmuted.length > 0
      ? activeUnmuted
      : percTracks.filter((t) => collectTrackEvents(t.id, measures).length > 0);

  for (const track of effectiveTracks) {
    const events = collectTrackEvents(track.id, measures);
    const palmasOnly = isTrackPalmasOnly(track.instrumentId, events);
    const displayName =
      palmasOnly && !track.customName ? 'Palmas' : (track.displayName || track.instrumentName || track.instrumentId);
    pupitres.push({
      id: String(track.id),
      kind: 'percussion',
      trackId: track.id,
      instrumentId: track.instrumentId,
      role: track.role,
      displayName,
      customName: track.customName || null,
      preRollActiveSteps: track.preRollActiveSteps || [],
      isPalmasOnly: palmasOnly,
    });
  }

  return pupitres;
}

function resolveTargetInstrumentIds(userInstrument, userProfile) {
  const candidates = [
    userInstrument,
    userProfile?.instrumentPrincipal,
    userProfile?.instrument,
    ...(Array.isArray(userProfile?.instruments) ? userProfile.instruments : []),
    ...(Array.isArray(userProfile?.tags) ? userProfile.tags : []),
  ];
  for (const raw of candidates) {
    const norm = normalizeInstrumentText(raw);
    if (!norm) continue;
    for (const [regex, ids] of USER_INSTRUMENT_MATCHERS) {
      if (regex.test(norm)) return ids;
    }
  }
  return [];
}

/**
 * Résout la sélection par défaut des pupitres :
 * Chant (si disponible) + instrument principal de l'adhérent ; sinon tous les pupitres disponibles.
 */
export function resolveDefaultSelectedPupitres(
  availablePupitres = [],
  { userInstrument = '', userProfile = null } = {}
) {
  if (!Array.isArray(availablePupitres) || availablePupitres.length === 0) return [];
  const targetIds = resolveTargetInstrumentIds(userInstrument, userProfile);
  if (targetIds.length === 0) return availablePupitres.map((p) => p.id);

  const targetSet = new Set(targetIds);
  const vocalPupitre = availablePupitres.find((p) => p.kind === 'vocal');
  const matched = availablePupitres.filter((p) => targetSet.has(p.instrumentId));

  if (matched.length === 0) return availablePupitres.map((p) => p.id);

  const selectedIds = [];
  if (vocalPupitre) selectedIds.push(vocalPupitre.id);
  for (const item of matched) {
    if (!selectedIds.includes(item.id)) selectedIds.push(item.id);
  }
  return selectedIds;
}

function trackBarEventsSignature(trackId, measures) {
  return measures
    .map((m) => {
      const evts = m?.trackBars?.[trackId]?.events || [];
      return evts.map((e) => `${e.symbol}@${e.startDiv}:${e.durationDiv}`).join(',');
    })
    .join('|');
}

/**
 * Regroupe les pistes Alfaia actives en une seule portée `Alfaias (Unisson)` lorsque
 * `alfaiasMode === 'auto_unison'` et qu'elles jouent strictement à l'unisson sur tout le morceau.
 */
export function resolveAlfaiaUnisonGrouping(
  selectedPercPupitres = [],
  decodedMeasures = [],
  alfaiasMode = 'separate'
) {
  if (alfaiasMode !== 'auto_unison') return selectedPercPupitres;
  const alfaias = selectedPercPupitres.filter((p) => ALFAIA_INSTRUMENT_IDS.has(p.instrumentId));
  if (alfaias.length < 2) return selectedPercPupitres;

  const firstSig = trackBarEventsSignature(alfaias[0].trackId, decodedMeasures);
  const allStrictUnison = alfaias
    .slice(1)
    .every((a) => trackBarEventsSignature(a.trackId, decodedMeasures) === firstSig);

  if (!allStrictUnison) return selectedPercPupitres;

  const firstId = alfaias[0].id;
  const mergedSet = new Set(alfaias.map((a) => a.id));
  const out = [];
  for (const pupitre of selectedPercPupitres) {
    if (!mergedSet.has(pupitre.id)) {
      out.push(pupitre);
    } else if (pupitre.id === firstId) {
      out.push({
        ...pupitre,
        id: 'alfaias_unison',
        displayName: 'Alfaias (Unisson)',
        mergedTrackIds: alfaias.map((a) => a.trackId),
        isUnisonGroup: true,
      });
    }
  }
  return out;
}
