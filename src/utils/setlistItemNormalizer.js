import { extractPieceDisplayTitle } from './repertoirePreviewHelpers.js';
import { normalizeString } from './repertoireMatcher.js';

const isSyntheticSetlistId = (id) => typeof id === 'string' && id.startsWith('morceau_');

const resolveRealPieceId = (piece) => {
  if (!piece) return null;
  const candidate = piece.pieceId || piece.repertoireId;
  if (candidate && !isSyntheticSetlistId(candidate)) return candidate;
  if (piece.id && !isSyntheticSetlistId(piece.id)) return piece.id;
  return null;
};

/**
 * Construit un élément de setlist normalisé, homogène et garanti sans aucune clé `undefined`.
 * Préserve l'ensemble des liaisons pédagogiques (dont `cantadorToadaId`) entre formulaire, setlist et modales.
 */
export function buildNormalizedSetlistItem(piece, customNotes) {
  const safePiece = piece || {};
  const repertoirePieceId = resolveRealPieceId(safePiece);
  const itemId = repertoirePieceId || safePiece.id || `morceau_${Date.now()}`;
  const rawNotes = customNotes !== undefined && customNotes !== null ? customNotes : (safePiece.notes ?? '');
  const cultureDocIds = Array.isArray(safePiece.cultureDocIds)
    ? safePiece.cultureDocIds.filter(Boolean)
    : (safePiece.cultureDocId ? [safePiece.cultureDocId] : []);
  const seqUrl = safePiece.sequenceurFileUrl || safePiece.jsonUrl || null;

  return {
    id: itemId,
    pieceId: repertoirePieceId,
    repertoireId: repertoirePieceId,
    titre: extractPieceDisplayTitle(safePiece, ''),
    notes: String(rawNotes).trim(),
    cantadorToadaId: safePiece.cantadorToadaId || null,
    sequenceurId: safePiece.sequenceurId || null,
    sequenceurType: safePiece.sequenceurType || null,
    sequenceurFileUrl: seqUrl,
    jsonUrl: seqUrl,
    audioUrl: safePiece.audioUrl || null,
    toadaDocId: safePiece.toadaDocId || null,
    cultureDocId: safePiece.cultureDocId || cultureDocIds[0] || null,
    cultureDocIds,
    dancadorChoreoId: safePiece.dancadorChoreoId || null,
    videos: Array.isArray(safePiece.videos) ? safePiece.videos : [],
    signalIds: Array.isArray(safePiece.signalIds) ? safePiece.signalIds : []
  };
}

/**
 * Normalise un tableau complet d'éléments de setlist avant sauvegarde Firestore.
 */
export function normalizeSetlistArray(list = []) {
  return Array.isArray(list) ? list.map((item) => buildNormalizedSetlistItem(item)) : [];
}

/**
 * Vérifie si un élément de setlist correspond à un identifiant de fiche Répertoire donné.
 */
export function isSameSetlistPiece(item, pieceId) {
  return Boolean(item && pieceId && (item.pieceId === pieceId || item.repertoireId === pieceId || item.id === pieceId));
}

/**
 * Retrouve la fiche Répertoire vivante associée à un élément de setlist (par ID réel ou titre normalisé).
 */
export function findMatchingRepertoirePiece(item, repertoirePieces = []) {
  if (!item || !Array.isArray(repertoirePieces) || repertoirePieces.length === 0) return null;
  const directIds = [item.pieceId, item.repertoireId, isSyntheticSetlistId(item.id) ? null : item.id].filter(Boolean);
  for (const id of directIds) {
    const match = repertoirePieces.find((rp) => rp?.id === id);
    if (match) return match;
  }
  const normTitle = normalizeString(extractPieceDisplayTitle(item, ''));
  if (!normTitle) return null;
  return repertoirePieces.find((rp) => normalizeString(extractPieceDisplayTitle(rp, '')) === normTitle) || null;
}

/**
 * Insère ou met à jour sans doublon un morceau du Répertoire dans une setlist existante.
 */
export function upsertPieceInSetlist(currentSetlist = [], piece, customNotes) {
  const safeList = Array.isArray(currentSetlist) ? currentSetlist : [];
  const item = buildNormalizedSetlistItem(piece, customNotes);
  const targetId = item.pieceId || item.id;
  const existingIdx = safeList.findIndex((entry) => isSameSetlistPiece(entry, targetId));

  if (existingIdx !== -1) {
    const nextSetlist = safeList.map((entry, idx) => (idx === existingIdx ? item : entry));
    return { nextSetlist, alreadyPresent: true, item };
  }

  return { nextSetlist: [...safeList, item], alreadyPresent: false, item };
}
