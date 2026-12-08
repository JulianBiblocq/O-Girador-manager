/**
 * resolveOfficialToadaMeta.js
 * Résolveur pur et déterministe du BPM officiel, de la Tonalité Troupe officielle
 * et du statut de verrouillage Sequenciador (< 95 L utiles).
 */

function parseValidBpm(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  return rounded >= 30 && rounded <= 240 ? rounded : null;
}

function firstValidBpm(...values) {
  for (const val of values) {
    const parsed = parseValidBpm(val);
    if (parsed !== null) return parsed;
  }
  return null;
}

function cleanNonEmptyStr(val) {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function firstNonEmptyStr(...values) {
  for (const val of values) {
    const cleaned = cleanNonEmptyStr(val);
    if (cleaned !== null) return cleaned;
  }
  return null;
}

function getPresetsList(presetsById, presetsList) {
  if (Array.isArray(presetsList) && presetsList.length > 0) return presetsList;
  if (presetsById instanceof Map) return Array.from(presetsById.values());
  if (presetsById && typeof presetsById === 'object') return Object.values(presetsById);
  return [];
}

function findPresetById(id, presetsById, presetsList) {
  const cleanId = cleanNonEmptyStr(id);
  if (!cleanId) return null;
  if (presetsById instanceof Map && presetsById.has(cleanId)) return presetsById.get(cleanId);
  if (presetsById && typeof presetsById === 'object' && !(presetsById instanceof Map) && presetsById[cleanId]) {
    return presetsById[cleanId];
  }
  return Array.isArray(presetsList) ? presetsList.find((p) => p && p.id === cleanId) || null : null;
}

/**
 * Résout de manière unifiée les métadonnées musicales officielles d'une Toada (SSOT).
 * Priorité : Sequenciador (preset) > Cantador (toada_packs) > Document Varal / Répertoire.
 */
export function resolveOfficialToadaMeta({
  toadaDoc = null, piece = null, presetsById = null, presetsList = null, cantadorPacks = null, repertoireList = null
} = {}) {
  const docId = firstNonEmptyStr(toadaDoc?.id, piece?.toadaDocId);
  const effectivePiece = piece || (docId && Array.isArray(repertoireList) ? repertoireList.find((p) => p?.toadaDocId === docId) || null : null);
  const presetCandidateId = firstNonEmptyStr(effectivePiece?.sequenceurId, toadaDoc?.lienSequenceurId);

  let linkedPreset =
    (effectivePiece?.preset && typeof effectivePiece.preset === 'object' ? effectivePiece.preset : null) ||
    findPresetById(presetCandidateId, presetsById, presetsList);
  if (!linkedPreset && docId) {
    linkedPreset = getPresetsList(presetsById, presetsList).find(
      (p) => p && (p.toadaDocId === docId || p.parsedData?.metadata?.toadaDocId === docId)
    ) || null;
  }

  const allPacks = Array.isArray(cantadorPacks) ? cantadorPacks : cantadorPacks instanceof Map ? Array.from(cantadorPacks.values()) : [];
  const packCandidateId = firstNonEmptyStr(
    effectivePiece?.cantadorToadaId, toadaDoc?.cantadorToadaId, linkedPreset?.toadaPackId, linkedPreset?.parsedData?.metadata?.toadaPackId
  );
  let linkedPack =
    (effectivePiece?.activeCantadorPack && typeof effectivePiece.activeCantadorPack === 'object' ? effectivePiece.activeCantadorPack : null) ||
    (packCandidateId ? allPacks.find((pk) => pk?.id === packCandidateId) || null : null);
  if (!linkedPack && docId) {
    linkedPack = allPacks.find((pk) => pk && (pk.documentId === docId || pk.toadaDocId === docId)) || null;
  }

  const isLockedBySequenciador = Boolean(linkedPreset || firstNonEmptyStr(toadaDoc?.lienSequenceurId, effectivePiece?.sequenceurId));
  const officialBpm = firstValidBpm(
    linkedPreset?.parsedData?.metadata?.officialBpm, linkedPreset?.parsedData?.bpm, linkedPreset?.parsedData?.metadata?.bpm, linkedPreset?.bpm,
    isLockedBySequenciador || effectivePiece?.hasSequencer ? effectivePiece?.activeBpm : null,
    linkedPack?.bpm, linkedPack?.project?.bpm, linkedPack?.metadata?.bpm,
    toadaDoc?.bpmDefaut, toadaDoc?.bpm, effectivePiece?.bpm, effectivePiece?.activeBpm
  );
  const officialTonality = firstNonEmptyStr(
    linkedPreset?.troupeKey, linkedPreset?.parsedData?.metadata?.troupeKey,
    linkedPack?.troupeKey, linkedPack?.project?.troupeKey, linkedPack?.metadata?.troupeKey, linkedPack?.toadaMeta?.tonaliteDefaut,
    toadaDoc?.tonaliteDefaut, toadaDoc?.tonalite, effectivePiece?.tonaliteDefaut, effectivePiece?.tonalite
  );
  const linkedSequenceurId = firstNonEmptyStr(linkedPreset?.id, effectivePiece?.sequenceurId, toadaDoc?.lienSequenceurId);

  return { linkedPreset, linkedPack, resolvedPiece: effectivePiece, officialBpm, officialTonality, isLockedBySequenciador, linkedSequenceurId };
}
