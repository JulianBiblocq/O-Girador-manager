import { doc, updateDoc, collection, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { PROSPECT_STATUSES } from './diffusionProspectUtils';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Normalise les paramètres d'appel tout en conservant la rétrocompatibilité
 * avec la signature historique `updateContactLastDate(groupId, contactIdOrEmail)`.
 */
function resolveUpdateParams(targetOrOptions, extraOptions = {}) {
  if (targetOrOptions && typeof targetOrOptions === 'object') {
    return {
      contactId: String(targetOrOptions.contactId || '').trim(),
      email: String(targetOrOptions.email || '').trim(),
      nextRelanceDate: String(targetOrOptions.nextRelanceDate || '').trim(),
      prospectStatus: String(targetOrOptions.prospectStatus || '').trim()
    };
  }
  const raw = String(targetOrOptions || '').trim();
  const isEmail = raw.includes('@');
  return {
    contactId: isEmail ? '' : raw,
    email: isEmail ? raw : String(extraOptions?.email || '').trim(),
    nextRelanceDate: String(extraOptions?.nextRelanceDate || '').trim(),
    prospectStatus: String(extraOptions?.prospectStatus || '').trim()
  };
}

/**
 * Mise à jour automatique de `date_dernier_contact` (et optionnellement `date_prochaine_relance`
 * et `statut_prospection`) dans `associations/{groupId}/contacts_diffusion`.
 */
export async function updateContactLastDate(groupId, targetOrOptions, extraOptions = {}) {
  if (!groupId || !targetOrOptions) return;

  try {
    const { contactId, email, nextRelanceDate, prospectStatus } = resolveUpdateParams(targetOrOptions, extraOptions);
    const todayStr = new Date().toISOString().split('T')[0];
    const updates = {
      date_dernier_contact: todayStr,
      updatedAt: serverTimestamp()
    };
    if (ISO_DATE_RE.test(nextRelanceDate)) {
      updates.date_prochaine_relance = nextRelanceDate;
    }
    if (PROSPECT_STATUSES.includes(prospectStatus)) {
      updates.statut_prospection = prospectStatus;
    }

    // Cas 1 : identifiant explicite du contact CRM (sans heuristique de longueur)
    if (contactId) {
      const contactRef = doc(db, 'associations', groupId, 'contacts_diffusion', contactId);
      await updateDoc(contactRef, updates);
      return;
    }

    // Cas 2 : recherche par adresse e-mail du contact
    if (email && email.includes('@')) {
      const contactsRef = collection(db, 'associations', groupId, 'contacts_diffusion');
      const q = query(contactsRef, where('email', '==', email));
      const snap = await getDocs(q);

      if (!snap.empty) {
        await Promise.all(snap.docs.map((docSnap) => updateDoc(docSnap.ref, updates)));
      }
    }
  } catch (err) {
    console.warn('updateContactLastDate - Note : La mise à jour de la date de contact a échoué silencieusement :', err);
  }
}
