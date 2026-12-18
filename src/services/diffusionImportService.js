/**
 * Persistance par lots Firestore (`writeBatch` <= 400 opérations) pour l'import CSV
 * des contacts organisateurs sous `associations/{groupId}/contacts_diffusion`.
 */

import { collection, doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { buildMergedContactUpdate } from '../utils/diffusionCsvUtils';

const MAX_BATCH_OPS = 400;

/** Enregistre les nouveaux contacts et (en mode `merge`) complète les doublons existants par lots <= 400. */
export async function commitDiffusionContactsImport({ groupId, parsed, duplicateMode = 'skip' }) {
  if (!groupId || !parsed) return { created: 0, updated: 0 };
  const contactsCol = collection(db, 'associations', groupId, 'contacts_diffusion');
  const ops = [];

  parsed.validNew.forEach(({ contact }) => {
    ops.push({
      type: 'create',
      ref: doc(contactsCol),
      data: { ...contact, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
    });
  });

  if (duplicateMode === 'merge') {
    parsed.duplicates.forEach((dup) => {
      if (dup.intraFile || !dup.existingId) return;
      const patch = buildMergedContactUpdate(dup.existingContact, dup.contact);
      if (Object.keys(patch).length > 0) {
        ops.push({
          type: 'update',
          ref: doc(db, 'associations', groupId, 'contacts_diffusion', dup.existingId),
          data: { ...patch, updatedAt: serverTimestamp() }
        });
      }
    });
  }

  for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
    const batch = writeBatch(db);
    ops.slice(i, i + MAX_BATCH_OPS).forEach((op) => {
      if (op.type === 'create') batch.set(op.ref, op.data);
      else batch.update(op.ref, op.data);
    });
    await batch.commit();
  }

  return {
    created: ops.filter((o) => o.type === 'create').length,
    updated: ops.filter((o) => o.type === 'update').length
  };
}
