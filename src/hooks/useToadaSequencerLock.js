import { useState, useEffect, useMemo } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { decompressSequencerData, extractSequencerPresetMeta } from '../utils/sequencerPresetMetaHelper';
import { resolveOfficialToadaMeta } from '../utils/resolveOfficialToadaMeta';

function normalizePresetSnap(docSnap) {
  if (!docSnap || !docSnap.exists()) return null;
  const data = docSnap.data() || {};
  const parsedData = (data.data ? decompressSequencerData(data.data) : null) || data;
  return { id: docSnap.id, ...data, ...extractSequencerPresetMeta(data, parsedData), parsedData };
}

/**
 * Détecte en temps réel si une Toada éditée est liée à un morceau Sequenciador
 * (via `lienSequenceurId`, `repertoire` ou `presets.toadaDocId`) et expose son verrou SSOT (< 75 L utiles).
 */
export function useToadaSequencerLock({ docId = null, lienSequenceurId = '', groupId = null, toadaDoc = null, enabled = true } = {}) {
  const [matchedPiece, setMatchedPiece] = useState(null);
  const [linkedPreset, setLinkedPreset] = useState(null);

  const cleanDocId = typeof docId === 'string' ? docId.trim() : '';
  const cleanSeqId = typeof lienSequenceurId === 'string' ? lienSequenceurId.trim() : '';
  const isActive = Boolean(enabled && (cleanDocId || cleanSeqId));

  useEffect(() => {
    if (!isActive || !groupId) {
      setMatchedPiece(null);
      return undefined;
    }
    const unsub = onSnapshot(collection(db, 'associations', groupId, 'repertoire'), (snap) => {
      let found = null;
      snap.forEach((d) => {
        if (found) return;
        const p = { id: d.id, ...d.data() };
        if ((cleanDocId && p.toadaDocId === cleanDocId) || (cleanSeqId && p.sequenceurId === cleanSeqId)) found = p;
      });
      setMatchedPiece(found);
    }, () => {});
    return () => unsub();
  }, [isActive, groupId, cleanDocId, cleanSeqId]);

  const targetSeqId = cleanSeqId || matchedPiece?.sequenceurId || toadaDoc?.lienSequenceurId || '';

  useEffect(() => {
    if (!isActive || (!targetSeqId && !cleanDocId)) {
      setLinkedPreset(null);
      return undefined;
    }
    if (targetSeqId) {
      return onSnapshot(doc(db, 'presets', targetSeqId), (snap) => setLinkedPreset(normalizePresetSnap(snap)), () => {});
    }
    const qPresets = query(collection(db, 'presets'), where('toadaDocId', '==', cleanDocId));
    return onSnapshot(qPresets, (snap) => setLinkedPreset(!snap.empty ? normalizePresetSnap(snap.docs[0]) : null), () => {});
  }, [isActive, targetSeqId, cleanDocId]);

  return useMemo(() => {
    const resolved = resolveOfficialToadaMeta({ toadaDoc, piece: matchedPiece, presetsList: linkedPreset ? [linkedPreset] : [] });
    return {
      isLockedBySequenciador: isActive ? resolved.isLockedBySequenciador : false,
      officialBpm: resolved.officialBpm,
      officialTonality: resolved.officialTonality,
      linkedSequenceurId: resolved.linkedSequenceurId,
      linkedPreset: resolved.linkedPreset,
      linkedPiece: matchedPiece
    };
  }, [isActive, toadaDoc, matchedPiece, linkedPreset]);
}
