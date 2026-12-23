/**
 * toadaScorePackFetcher.js
 * Chargeur à la demande (lazy) du pack mélodique `/toada_packs` depuis Organizador (< 115 lignes).
 * Interroge `/toada_packs/{cantadorToadaId}` ou `where('documentId', '==', doc.id)` borné au `groupId` actif,
 * et synthétise un projet rythmique de repli depuis `rawTxtCode` si aucun pack mélodique n'existe encore.
 */
import { doc, getDoc, collection, query, where, limit, getDocs } from 'firebase/firestore';
import { db } from '../firebase.js';
import { DEFAULT_REFERENCE_PITCH_HZ, sanitizePitchHz } from './pitchHzContract.js';
import { resolveOfficialToadaMeta } from './resolveOfficialToadaMeta.js';
import { cleanReferenceLyricsText } from './vocal-score/choralSyllabicHelper.js';
import { enrichPackWithToadaDocLyrics } from './vocal-score/toadaLyricsRefResolver.js';

function parseRawTxtFallbackPatterns(rawTxtCode = '', bpm = 88) {
  const lines = String(rawTxtCode || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^\[sig:/i.test(l));
  const patterns = [], slots = [];
  let idx = 0;

  for (const line of lines) {
    const pauseMatch = line.match(/^\[PAUSE\s+(\d+)\s*M\]$/i);
    if (pauseMatch) {
      slots.push({ slotId: `slot-pause-${slots.length + 1}`, puxadorPatternId: null, coroPatternId: null, advanceMeasures: Math.max(1, Number(pauseMatch[1]) || 1) });
      continue;
    }
    const isTutti = /^\*{3}[\s\S]+\*{3}$/.test(line), isPux = !isTutti && /^\*[\s\S]+\*$/.test(line);
    const beatMatches = [...line.replace(/^\*+|\*+$/g, '').trim().matchAll(/\[(\d+)\]([^[]*)/g)];
    if (beatMatches.length === 0) continue;

    const hasAnacrusis = (Number(beatMatches[0][1]) || 1) > 1;
    const t1Idx = hasAnacrusis ? beatMatches.findIndex((m) => Number(m[1]) === 1) : 0;
    const effMain = hasAnacrusis && t1Idx >= 0 ? beatMatches.slice(t1Idx) : beatMatches;
    const measuresCount = Math.max(1, Math.min(4, Math.ceil(effMain.length / 4)));
    const mkEmpty = (len) => Array.from({ length: len }, (_, s) => ({ stepIndex: s, active: false, note: '', midiNumber: 0 }));
    const anacrusisSteps = mkEmpty(hasAnacrusis ? 16 : 0), mainSteps = mkEmpty(measuresCount * 16);

    const fillBeatSlice = (targetArr, beatZeroIdx, textSlice) => {
      const cleaned = String(textSlice || '').trim();
      if (!cleaned || cleaned === '0' || cleaned === '𝄽') return;
      const tokens = cleaned.split(/\s+/).filter(Boolean);
      tokens.slice(0, 4).forEach((tok, tIdx) => {
        if (tok === '0' || tok === '𝄽') return;
        const stepPos = beatZeroIdx * 4 + (tokens.length === 1 ? 0 : tokens.length === 2 ? tIdx * 2 : tIdx);
        if (stepPos >= targetArr.length) return;
        const isHold = tok === '_' || /^_+$/.test(tok);
        targetArr[stepPos] = { stepIndex: stepPos, active: true, isTie: isHold, isMelisma: tok === '_', note: isHold ? '───' : 'C4', midiNumber: 60, syllable: isHold ? '_' : tok, syllableAttack: !isHold };
        const dur = tokens.length === 1 ? 4 : tokens.length === 2 ? 2 : 1;
        for (let k = 1; k < dur && stepPos + k < targetArr.length; k++) {
          targetArr[stepPos + k] = { stepIndex: stepPos + k, active: true, isTie: true, note: '───', midiNumber: 60, syllable: '───' };
        }
      });
    };

    if (hasAnacrusis && t1Idx > 0) {
      beatMatches.slice(0, t1Idx).forEach((m) => fillBeatSlice(anacrusisSteps, Math.max(0, Math.min(3, (Number(m[1]) || 4) - 1)), m[2]));
    }
    effMain.forEach((m, bPos) => fillBeatSlice(mainSteps, bPos, m[2]));

    const mkPat = (role, suffix = '') => ({
      id: `fallback_pat_${++idx}${suffix}`, name: `Phrase ${idx}`, role, bpm, measuresCount,
      hasAnacrusis, hasTailBeat: false, foldNotesView: true, rhythmOnlyMode: true,
      stepsInTroupeKey: true, anacrusisSteps: [...anacrusisSteps], mainSteps: [...mainSteps],
      rawLineCode: line, lyrics: cleanReferenceLyricsText(line),
    });

    if (isTutti) {
      const pPat = mkPat('puxador', '_p'), cPat = mkPat('coro', '_c');
      patterns.push(pPat, cPat);
      slots.push({ slotId: `slot-${slots.length + 1}`, puxadorPatternId: pPat.id, coroPatternId: cPat.id, advanceMeasures: measuresCount });
    } else {
      const pat = mkPat(isPux ? 'puxador' : 'coro');
      patterns.push(pat);
      slots.push({ slotId: `slot-${slots.length + 1}`, puxadorPatternId: isPux ? pat.id : null, coroPatternId: isPux ? null : pat.id, advanceMeasures: measuresCount });
    }
  }
  return { patterns, slots };
}

/**
 * Résout le diapason effectif (`[415, 466]` Hz) selon la cascade non destructive :
 * `options > vocalPack > toadaDoc > piece > troupeBatuqueTuningHz > 440`.
 */
export function resolveEffectiveReferencePitchHz({
  options = null,
  vocalPack = null,
  toadaDoc = null,
  piece = null,
  troupeBatuqueTuningHz = null,
} = {}) {
  return sanitizePitchHz(
    options?.referencePitchHz ??
      vocalPack?.referencePitchHz ??
      vocalPack?.toadaMeta?.referencePitchHz ??
      toadaDoc?.referencePitchHz ??
      piece?.referencePitchHz ??
      troupeBatuqueTuningHz ??
      DEFAULT_REFERENCE_PITCH_HZ
  );
}

/**
 * Lit le diapason Cloud `batuqueTuning` de la troupe si disponible (tolérant aux absences et mode démo).
 */
export async function fetchTroupeBatuqueTuningHz(groupId) {
  const cleanGroupId = String(groupId || '').trim().toLowerCase();
  if (!cleanGroupId) return null;
  try {
    const snap = await getDoc(doc(db, 'groups', cleanGroupId, 'config', 'batuqueTuning'));
    if (!snap.exists()) return null;
    const raw = snap.data()?.referencePitchHz;
    return raw !== undefined && raw !== null && Number.isFinite(Number(raw))
      ? sanitizePitchHz(raw)
      : null;
  } catch {
    return null;
  }
}

export function buildFallbackProjectFromRawTxtCode(toadaDoc = {}, piece = {}, troupeBatuqueTuningHz = null) {
  const rawTxt = toadaDoc?.rawTxtCode || piece?.activeToada?.rawTxtCode || piece?.rawTxtCode || '';
  const { officialBpm, officialTonality } = resolveOfficialToadaMeta({ toadaDoc, piece });
  const bpm = officialBpm || 88;
  const troupeKey = officialTonality || 'Do Majeur';
  const { patterns, slots } = parseRawTxtFallbackPatterns(rawTxt, bpm);
  return {
    id: toadaDoc?.id || piece?.id || 'fallback_toada', title: toadaDoc?.titre || piece?.titre || 'Toada', bpm,
    timeSignature: toadaDoc?.signature || toadaDoc?.timeSignature || '4/4', troupeKey,
    sungKey: toadaDoc?.tonaliteChanteeOrigine || troupeKey, transpositionSemitones: 0,
    referencePitchHz: resolveEffectiveReferencePitchHz({ toadaDoc, piece, troupeBatuqueTuningHz }),
    harmonyGrid: toadaDoc?.harmonyGrid || toadaDoc?.globalHarmonyGrid || null, isRhythmFallbackOnly: true, patterns, slots,
  };
}

function alignPackWithOfficialMeta(rawPack, toadaDoc, piece, options = null, troupeBatuqueTuningHz = null) {
  if (!rawPack) return rawPack;
  const { officialBpm, officialTonality } = resolveOfficialToadaMeta({
    toadaDoc,
    piece,
    cantadorPacks: [rawPack]
  });
  const docSource = toadaDoc || piece?.activeToada || piece || null;
  return enrichPackWithToadaDocLyrics({
    ...rawPack,
    bpm: officialBpm || rawPack.bpm || 88,
    troupeKey: officialTonality || rawPack.troupeKey || 'Do Majeur',
    referencePitchHz: resolveEffectiveReferencePitchHz({
      options,
      vocalPack: rawPack,
      toadaDoc,
      piece,
      troupeBatuqueTuningHz,
    }),
  }, docSource);
}

export async function fetchToadaScorePackOnDemand({ piece = null, toadaDoc = null, groupId = null, options = null, troupeBatuqueTuningHz = null } = {}) {
  const docObj = toadaDoc || piece?.activeToada || null, memPack = piece?.activeCantadorPack;
  const cleanGroupId = String(groupId || docObj?.groupId || piece?.groupId || '').trim().toLowerCase();
  const hasExplicitPitch =
    options?.referencePitchHz !== undefined && options?.referencePitchHz !== null ||
    docObj?.referencePitchHz !== undefined && docObj?.referencePitchHz !== null ||
    piece?.referencePitchHz !== undefined && piece?.referencePitchHz !== null;
  const resolveFallbackTroupeHz = async (packCandidate = null) => {
    if (troupeBatuqueTuningHz !== null && troupeBatuqueTuningHz !== undefined) return troupeBatuqueTuningHz;
    if (hasExplicitPitch || packCandidate?.referencePitchHz !== undefined && packCandidate?.referencePitchHz !== null) {
      return null;
    }
    return fetchTroupeBatuqueTuningHz(cleanGroupId);
  };

  if (memPack && Array.isArray(memPack.patterns) && memPack.patterns.length > 0) {
    const troupeHz = await resolveFallbackTroupeHz(memPack);
    return { pack: alignPackWithOfficialMeta(memPack, docObj, piece, options, troupeHz), hasMelodicPack: true, source: 'memory' };
  }

  const targetToadaId = piece?.cantadorToadaId || docObj?.cantadorToadaId || '';
  if (targetToadaId) {
    try {
      const snap = await getDoc(doc(db, 'toada_packs', targetToadaId));
      if (snap.exists()) {
        const rawPack = { id: snap.id, ...snap.data() };
        const troupeHz = await resolveFallbackTroupeHz(rawPack);
        return { pack: alignPackWithOfficialMeta(rawPack, docObj, piece, options, troupeHz), hasMelodicPack: true, source: 'firestore_id' };
      }
    } catch {}
  }

  const docId = docObj?.id || piece?.toadaDocId || '';
  if (docId && cleanGroupId) {
    try {
      const snap = await getDocs(query(collection(db, 'toada_packs'), where('groupId', '==', cleanGroupId), where('documentId', '==', docId), limit(1)));
      if (!snap.empty) {
        const rawPack = { id: snap.docs[0].id, ...snap.docs[0].data() };
        const troupeHz = await resolveFallbackTroupeHz(rawPack);
        return { pack: alignPackWithOfficialMeta(rawPack, docObj, piece, options, troupeHz), hasMelodicPack: true, source: 'firestore_query' };
      }
    } catch {}
  }

  const troupeHz = await resolveFallbackTroupeHz(null);
  const fallback = buildFallbackProjectFromRawTxtCode(docObj, piece, troupeHz);
  return { pack: fallback, hasMelodicPack: false, hasRhythmFallback: fallback.patterns.length > 0, source: 'raw_txt_fallback' };
}
