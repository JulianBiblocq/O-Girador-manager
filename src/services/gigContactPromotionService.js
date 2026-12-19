/**
 * Service de promotion d'un organisateur de prestation (`gigs_pipeline`) vers le Carnet de prospection
 * (`associations/{groupId}/contacts_diffusion`) avec détection anti-doublon par e-mail ou (structure, ville).
 */

import { collection, doc, addDoc, getDocs, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db as defaultDb } from '../firebase.js';
import { isGigConfirmedStatus } from '../utils/diffusionUtils.js';
import {
  findExistingContactForGigPromotion,
  buildContactDraftFromGig
} from '../utils/gigPipelinePassAUtils.js';
import { syncConfirmedGigToContactHistory } from './gigContactHistorySyncService.js';

export { findExistingContactForGigPromotion, buildContactDraftFromGig };

/**
 * Lie un dossier `gigs_pipeline` à une fiche `contacts_diffusion` existante ou crée la fiche sans doublon.
 */
export async function promoteGigOrganizerToContacts(
  groupId,
  gig,
  existingContacts = null,
  { dbInstance = defaultDb, currency = 'EUR' } = {}
) {
  const cleanGroupId = String(groupId || gig?.groupId || '').trim();
  if (!cleanGroupId || !gig?.id) {
    throw new Error('Dossier ou association introuvable.');
  }

  const contactsRef = collection(dbInstance, 'associations', cleanGroupId, 'contacts_diffusion');
  let contactsList = Array.isArray(existingContacts) ? existingContacts : null;
  if (!contactsList) {
    const snap = await getDocs(contactsRef);
    contactsList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  const existing = findExistingContactForGigPromotion(gig, contactsList);
  let targetContactId = existing?.id || '';
  let action = 'linked';

  if (!targetContactId) {
    const draft = buildContactDraftFromGig(gig, currency);
    const createdRef = await addDoc(contactsRef, {
      ...draft,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    targetContactId = createdRef.id;
    action = 'created';
  }

  await updateDoc(doc(dbInstance, 'gigs_pipeline', gig.id), {
    contactId: targetContactId,
    updatedAt: serverTimestamp()
  });

  if (isGigConfirmedStatus(gig.status)) {
    await syncConfirmedGigToContactHistory(dbInstance, {
      gig: { ...gig, contactId: targetContactId },
      groupId: cleanGroupId,
      currency
    });
  }

  return { action, contactId: targetContactId };
}
