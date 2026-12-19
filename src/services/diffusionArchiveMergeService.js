/**
 * Persistance par lots Firestore (`writeBatch <= 400`) pour la fusion non destructive
 * des archives mail (`.mbox` ou `.json` enrichi) dans `associations/{groupId}/contacts_diffusion`.
 * Aucun import top-level de `../firebase.js` afin de rester testable directement sous Node.
 */

import {
  buildArchiveMergedContactUpdate,
  buildArchiveNewContactDoc
} from '../utils/mbox/mboxArchiveMergePatch.js';

export { buildArchiveMergedContactUpdate, buildArchiveNewContactDoc };

const MAX_BATCH_OPS = 400;

/** Valide en lots Firestore `writeBatch <= 400` la fusion des candidats sélectionnés. */
export async function commitDiffusionArchiveMerge({
  groupId,
  selectedCandidates = [],
  defaultCurrency = 'EUR',
  lang = 'fr',
  firestoreDb = null
}) {
  if (!groupId || !Array.isArray(selectedCandidates) || selectedCandidates.length === 0) {
    return { created: 0, updated: 0, skipped: 0 };
  }
  const { collection, doc, writeBatch, serverTimestamp } = await import('firebase/firestore');
  const targetDb = firestoreDb || (await import('../firebase.js')).db;
  const contactsCol = collection(targetDb, 'associations', groupId, 'contacts_diffusion');
  const ops = [];

  for (const cand of selectedCandidates) {
    if (!cand?.contact) continue;
    if (cand.action === 'update' && cand.existingId) {
      const patch = buildArchiveMergedContactUpdate(cand.existingContact || {}, cand.contact, { defaultCurrency, lang });
      if (Object.keys(patch).length > 0) {
        ops.push({ type: 'update', ref: doc(contactsCol, cand.existingId), data: { ...patch, updatedAt: serverTimestamp() } });
      }
    } else {
      ops.push({
        type: 'create',
        ref: doc(contactsCol),
        data: { ...buildArchiveNewContactDoc(cand.contact, defaultCurrency), createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
      });
    }
  }

  for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
    const batch = writeBatch(targetDb);
    ops.slice(i, i + MAX_BATCH_OPS).forEach((op) => {
      if (op.type === 'create') batch.set(op.ref, op.data);
      else batch.update(op.ref, op.data);
    });
    await batch.commit();
  }

  const created = ops.filter((o) => o.type === 'create').length;
  const updated = ops.filter((o) => o.type === 'update').length;
  return { created, updated, skipped: Math.max(0, selectedCandidates.length - created - updated) };
}
