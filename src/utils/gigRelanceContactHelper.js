/**
 * Synchronisation Firestore dédiée à `GigRelanceEmailModal` (résolution fiche CRM & `nextRelanceDate`).
 */

import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { resolveRelanceContactGuard } from './gigPipelinePassAUtils.js';
import { fetchMatchingContactForGig } from '../services/gigContactHistorySyncService.js';

export { resolveRelanceContactGuard };

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Charge la fiche contact liée pour un dossier réel (`gig.id` présent). */
export async function loadLinkedContactForRelance(db, { gig, groupId } = {}) {
  if (!db || !gig?.id || !groupId) return null;
  try {
    return await fetchMatchingContactForGig(db, { gig, groupId });
  } catch (err) {
    console.warn('gigRelanceContactHelper - Résolution contact ignorée :', err);
    return null;
  }
}

/** Met à jour `nextRelanceDate` sur `gigs_pipeline/{gigId}` lorsqu'une date de suivi est planifiée. */
export async function syncGigNextRelanceDate(db, gigId, nextRelanceDate) {
  if (!db || !gigId || !ISO_DATE_RE.test(String(nextRelanceDate || '').trim())) return;
  try {
    await updateDoc(doc(db, 'gigs_pipeline', gigId), {
      nextRelanceDate: String(nextRelanceDate).trim(),
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    console.warn('gigRelanceContactHelper - Mise à jour nextRelanceDate ignorée :', err);
  }
}
