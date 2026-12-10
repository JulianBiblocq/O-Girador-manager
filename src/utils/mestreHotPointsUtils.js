import { calculateToadaScore } from './toadaProgressEngine';
import { normalizePupitreName } from './secretariatMetrics';
import { isTestOrE2ESequence } from '../hooks/useSequencerFirestoreData';

/** Utilitaires d'analyse des pupitres et du Top 3 des Points Chauds branché sur Répertoire (< 160 lignes utiles). */
export function isDanseMember(u) {
  if (!u) return false;
  if (u.pratiqueDanse === true || (u.niveauDanse && u.niveauDanse !== 'aucun')) return true;
  const inst = (u.instrument || u.instrumentPrincipal || u.pupitre || '').toLowerCase().trim();
  const secInst = (u.instrumentSecondaire || '').toLowerCase().trim();
  if (inst.includes('danse') || secInst.includes('danse')) return true;
  if (Array.isArray(u.instrumentsJoues) && u.instrumentsJoues.some((i) => String(i).toLowerCase().includes('danse'))) return true;
  return Boolean(Array.isArray(u.voeuxInstruments) && u.voeuxInstruments.some((w) => String(w).toLowerCase().includes('danse')));
}

export function isPercuMember(u) {
  if (!u || u.pratiquePercussion === false) return false;
  if (u.pratiqueDanse === true && !u.instrument && !u.instrumentPrincipal && !u.pupitre && (!Array.isArray(u.voeuxInstruments) || u.voeuxInstruments.length === 0)) return false;
  const inst = (u.instrument || u.instrumentPrincipal || u.pupitre || '').toLowerCase().trim();
  return !(inst === 'danse' && u.pratiquePercussion !== true);
}

export function buildPupitresList(assocInstruments = [], percuUsers = []) {
  const set = new Set();
  (assocInstruments || []).forEach((inst) => {
    const clean = (inst || '').trim();
    if (clean && clean.toLowerCase() !== 'danse') set.add(clean);
  });
  percuUsers.forEach((u) => {
    const declared = normalizePupitreName(u.instrumentPrincipal || u.instrument || u.pupitre);
    if (declared && declared !== 'Non défini' && declared !== 'En attente' && declared.toLowerCase() !== 'danse') set.add(declared);
  });
  if (set.size === 0) ['Alfaia', 'Caixa', 'Tarol', 'Gonguê', 'Agbê', 'Mineiro'].forEach((i) => set.add(i));
  return Array.from(set);
}

export function buildUnifiedRhythms({ repertoire = [], sequencerRhythms = [], rhythmMetaList = [], evaluationsMap = {}, songs = [], fiches = [] }) {
  const map = new Map();
  const knownPieceKeys = new Set();
  (repertoire || []).filter((p) => p && !p.isArchived && p.statutSaison !== 'archive').forEach((p) => {
    const cleanTitle = p.titre || p.title || p.id;
    if (isTestOrE2ESequence({ id: p.id, title: cleanTitle })) return;
    knownPieceKeys.add(p.id);
    if (p.sequenceurId) knownPieceKeys.add(p.sequenceurId);
    if (p.presetId) knownPieceKeys.add(p.presetId);
    map.set(p.id, { ...p, id: p.id, pieceId: p.id, titre: cleanTitle, source: 'repertoire' });
  });
  (sequencerRhythms || []).forEach((r) => {
    const cleanTitle = r.title || r.titre || r.name || r.id;
    if (knownPieceKeys.has(r.id) || isTestOrE2ESequence(r) || isTestOrE2ESequence({ id: r.id, title: cleanTitle })) return;
    map.set(r.id, { id: r.id, pieceId: null, titre: cleanTitle, jsonUrl: r.jsonUrl || null, source: 'sequencer' });
  });
  (rhythmMetaList || []).forEach((m) => {
    const cleanTitle = m.titre || m.title || m.id;
    if (knownPieceKeys.has(m.id) || isTestOrE2ESequence({ id: m.id, title: cleanTitle })) return;
    const existing = map.get(m.id);
    map.set(m.id, { id: m.id, pieceId: null, titre: existing?.titre || cleanTitle, jsonUrl: m.jsonUrl || existing?.jsonUrl || null, source: 'metadata', ...m });
  });
  Object.values(evaluationsMap || {}).forEach((userEvals) => {
    Object.keys(userEvals || {}).forEach((key) => {
      if (knownPieceKeys.has(key) || map.has(key) || isTestOrE2ESequence({ id: key, title: key })) return;
      if (!songs.find((s) => s.id === key) && !fiches.find((f) => f.id === key) && key !== 'entretien_global' && !key.endsWith('_chant') && !key.startsWith('danse_')) {
        map.set(key, { id: key, pieceId: null, titre: key.replace(/_/g, ' '), source: 'evaluations' });
      }
    });
  });
  return Array.from(map.values()).sort((a, b) => a.titre.localeCompare(b.titre));
}

function formatHotPointDetail(reqCount, stats, t) {
  if (reqCount > 0) {
    return t ? t('mestre.pedagogy.hotPointRequestsDetail', { count: reqCount, pct: stats.pct }) : `🙋 ${reqCount} • ${stats.pct}%`;
  }
  if (stats.total > 0) return t ? t('pedagogy.masteryRate', { rate: stats.pct }) : `${stats.pct}%`;
  return t ? t('mestre.pedagogy.notEvaluatedYet') : '—';
}

export function computeTopHotPoints({
  pupitres = [], percuUsers = [], danseUsers = [], repertoire = [], dancadorChoreos = [],
  dancadorSteps = [], unifiedRhythms = [], songs = [], usersData = [], evaluationsMap = {}, revisionsCountMap = {}, t
}) {
  const list = [];
  const seenKeys = new Set();

  const getStats = (keys, filteredUsers) => {
    let total = 0;
    let okCount = 0;
    filteredUsers.forEach((u) => {
      const uEvals = evaluationsMap[u.id] || {};
      const e = keys.map((k) => uEvals[k]).find(Boolean);
      if (e) {
        total++;
        if (e === 'alaise' || e === 'referent' || e === 'oui') okCount++;
      }
    });
    return { total, pct: total > 0 ? Math.round((okCount / total) * 100) : 0 };
  };

  // 1. Percussion : priorité aux fiches Répertoire + repli legacy hors Répertoire
  const percuSources = (repertoire || []).length > 0
    ? [
      ...(repertoire || []).filter((p) => p && !p.isArchived && p.statutSaison !== 'archive').map((p) => ({
        id: p.id, pieceId: p.id, titre: p.titre || p.title || p.id,
        evalKeys: [p.id, p.sequenceurId, p.presetId].filter(Boolean), rawItem: p
      })),
      ...(unifiedRhythms || []).filter((r) => r.source !== 'repertoire').map((r) => ({
        id: r.id, pieceId: null, titre: r.titre, evalKeys: [r.id], rawItem: r
      }))
    ]
    : (unifiedRhythms || []).map((r) => ({ id: r.id, pieceId: r.pieceId || null, titre: r.titre, evalKeys: [r.id], rawItem: r }));

  const percuLabel = t ? t('mestre.pedagogy.disciplinePercussion') : 'Percussion';
  pupitres.forEach((pupitre) => {
    const target = pupitre.toLowerCase().trim();
    const matched = percuUsers.filter((u) => {
      const uInst = (u.instrument || u.instrumentPrincipal || u.pupitre || '').toLowerCase();
      return uInst.includes(target) || target.includes(uInst);
    });
    const pUsers = matched.length > 0 ? matched : percuUsers;
    if (pUsers.length === 0) return;

    percuSources.forEach((src) => {
      const stats = getStats(src.evalKeys, pUsers);
      const reqCount = src.evalKeys.reduce((acc, k) => Math.max(acc, revisionsCountMap[k] || 0), 0);
      if ((stats.total > 0 && stats.pct < 60) || reqCount > 0) {
        const itemKey = `percu_${pupitre}_${src.id}`;
        if (!seenKeys.has(itemKey)) {
          seenKeys.add(itemKey);
          list.push({
            id: itemKey, pieceId: src.pieceId, itemId: src.id, itemType: 'percussion', type: 'percussion',
            rawTitle: src.titre, titre: src.titre, discipline: `🥁 ${percuLabel} [${pupitre}]`, pupitre,
            pct: stats.pct, requestCount: reqCount,
            urgencyScore: (reqCount * 30) + (100 - (stats.total > 0 ? stats.pct : 0)),
            detail: formatHotPointDetail(reqCount, stats, t), rawItem: src.rawItem
          });
        }
      }
    });
  });

  // 2. Danse : aligné sur Répertoire + Chorégraphies & Pas Dançador
  if (danseUsers.length > 0) {
    const danseLabel = t ? t('pedagogy.tabDanse') : 'Danse';
    const danseSources = [];
    (repertoire || []).filter((p) => p && !p.isArchived && p.statutSaison !== 'archive').forEach((p) => {
      const hasDance = Boolean(p.hasDanse || p.inclutDanse || p.danse || (p.discipline || '').toLowerCase().includes('danse') || danseUsers.some((u) => evaluationsMap[u.id]?.[`danse_${p.id}`] || revisionsCountMap[`danse_${p.id}`]));
      if (hasDance) danseSources.push({ id: p.id, pieceId: p.id, itemId: `danse_${p.id}`, titre: p.titre || p.title || p.id, evalKeys: [`danse_${p.id}`, p.id], rawItem: p });
    });
    (dancadorChoreos || []).forEach((c) => danseSources.push({ id: c.id, pieceId: null, itemId: `danse_${c.id}`, titre: c.titre || c.nom || c.id, evalKeys: [`danse_${c.id}`, c.id], rawItem: c }));
    (dancadorSteps || []).forEach((s) => danseSources.push({ id: s.id, pieceId: null, itemId: `danse_${s.id}`, titre: s.nom || s.name || s.id, evalKeys: [`danse_${s.id}`, s.id], rawItem: s }));

    danseSources.forEach((src) => {
      const stats = getStats(src.evalKeys, danseUsers);
      const reqCount = Math.max(revisionsCountMap[`danse_${src.id}`] || 0, revisionsCountMap[src.id] || 0);
      if ((stats.total > 0 && stats.pct < 60) || reqCount > 0) {
        list.push({
          id: `danse_${src.id}`, pieceId: src.pieceId, itemId: src.itemId, itemType: 'danse', type: 'danse',
          rawTitle: src.titre, titre: src.titre, discipline: `💃 ${danseLabel}`, pupitre: danseLabel,
          pct: stats.pct, requestCount: reqCount,
          urgencyScore: (reqCount * 30) + (100 - (stats.total > 0 ? stats.pct : 0)),
          detail: formatHotPointDetail(reqCount, stats, t), rawItem: src.rawItem
        });
      }
    });
  }

  // 3. Chants & Toadas
  const chantLabel = t ? t('mestre.pedagogy.disciplineChantsToadas') : 'Chants & Toadas';
  (songs || []).filter((s) => !s.isArchived).forEach((song) => {
    const linkedPiece = (repertoire || []).find((p) => p.toadaDocId === song.id || p.toadaId === song.id || p.id === song.id);
    let totalScore = 0;
    let evaluatedCount = 0;
    usersData.forEach((u) => {
      const toadaSessions = (u.quizHistory || []).filter((e) => e.toadaId === song.id);
      if (toadaSessions.length > 0) {
        totalScore += calculateToadaScore(song.id, u.quizHistory || []).score;
        evaluatedCount++;
      } else if (evaluationsMap[u.id]?.[song.id]) {
        const m = evaluationsMap[u.id][song.id];
        evaluatedCount++;
        totalScore += m === 'referent' ? 100 : (m === 'alaise' || m === 'oui') ? 75 : m === 'pratique' ? 50 : 25;
      }
    });
    const avg = evaluatedCount > 0 ? Math.round(totalScore / evaluatedCount) : 0;
    const reqCount = (revisionsCountMap[song.id] || 0) + (linkedPiece && linkedPiece.id !== song.id ? (revisionsCountMap[linkedPiece.id] || 0) : 0);
    if ((evaluatedCount > 0 && avg < 60) || reqCount > 0) {
      list.push({
        id: `song_${song.id}`, pieceId: linkedPiece?.id || null, itemId: song.id, itemType: 'song', type: 'song',
        rawTitle: song.titre, titre: song.titre, discipline: `📜 ${chantLabel}`, pupitre: chantLabel,
        pct: avg, requestCount: reqCount, urgencyScore: (reqCount * 30) + (100 - avg),
        detail: formatHotPointDetail(reqCount, { total: evaluatedCount, pct: avg }, t), rawItem: song
      });
    }
  });

  return list.sort((a, b) => b.urgencyScore - a.urgencyScore).slice(0, 3);
}
