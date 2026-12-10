/**
 * Chargeur Firestore à la demande d'un preset Sequenciador lorsqu'un morceau n'a pas encore
 * `piece.preset.parsedData` hydraté en mémoire vive (pendant de `toadaScorePackFetcher.js`).
 */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase.js';
import { processSequencerDoc } from './sequencerDocProcessor.js';

/**
 * Résout le preset Sequenciador d'un morceau (mémoire vive prioritaire, sinon lecture Firestore ciblée).
 */
export async function resolveSequencerPresetOnDemand(piece, signalsCatalog = []) {
  if (piece?.preset?.parsedData) return piece.preset;
  const seqId = piece?.sequenceurId;
  if (!seqId) return null;

  const collections = piece?.sequenceurType
    ? [piece.sequenceurType, 'presets', 'sections']
    : ['presets', 'sections'];
  const tried = new Set();

  for (const colName of collections) {
    if (!colName || tried.has(colName)) continue;
    tried.add(colName);
    try {
      const snap = await getDoc(doc(db, colName, seqId));
      if (snap.exists()) return processSequencerDoc(snap, colName, { signalsCatalog });
    } catch {}
  }
  return null;
}
