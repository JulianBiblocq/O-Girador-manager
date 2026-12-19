import { doc, getDoc, updateDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { buildNonRegressiveContactPatch } from './gigPipelinePassAUtils.js';

/**
 * Normalise les paramètres d'appel tout en conservant la rétrocompatibilité
 * avec la signature historique `updateContactLastDate(groupId, contactIdOrEmail)`.
 */
function resolveUpdateParams(targetOrOptions, extraOptions = {}) {
  if (targetOrOptions && typeof targetOrOptions === 'object') {
    return {
      contactId: String(targetOrOptions.contactId || '').trim(),
      email: String(targetOrOptions.email || '').trim().toLowerCase(),
      nextRelanceDate: String(targetOrOptions.nextRelanceDate || '').trim(),
      prospectStatus: String(targetOrOptions.prospectStatus || '').trim(),
      onlyAdvanceFromNonContacted: Boolean(targetOrOptions.onlyAdvanceFromNonContacted)
    };
  }
  const raw = String(targetOrOptions || '').trim();
  const isEmail = raw.includes('@');
  return {
    contactId: isEmail ? '' : raw,
    email: isEmail ? raw.toLowerCase() : String(extraOptions?.email || '').trim().toLowerCase(),
    nextRelanceDate: String(extraOptions?.nextRelanceDate || '').trim(),
    prospectStatus: String(extraOptions?.prospectStatus || '').trim(),
    onlyAdvanceFromNonContacted: Boolean(extraOptions?.onlyAdvanceFromNonContacted)
  };
}

export function buildNonRegressiveContactUpdate(existingData = {}, options = {}) {
  return {
    ...buildNonRegressiveContactPatch(existingData, options),
    updatedAt: serverTimestamp()
  };
}

/**
 * Mise à jour automatique de `date_dernier_contact` (et optionnellement `date_prochaine_relance`
 * et `statut_prospection` non régressif) dans `associations/{groupId}/contacts_diffusion`.
 */
export async function updateContactLastDate(groupId, targetOrOptions, extraOptions = {}) {
  if (!groupId || !targetOrOptions) return;

  try {
    const params = resolveUpdateParams(targetOrOptions, extraOptions);
    const todayStr = new Date().toISOString().split('T')[0];

    // Cas 1 : identifiant explicite du contact CRM (avec repli e-mail si fiche absente)
    if (params.contactId) {
      const contactRef = doc(db, 'associations', groupId, 'contacts_diffusion', params.contactId);
      const snap = await getDoc(contactRef);
      if (snap.exists()) {
        const updates = buildNonRegressiveContactUpdate(snap.data(), { ...params, todayStr });
        await updateDoc(contactRef, updates);
        return;
      }
    }

    // Cas 2 : recherche insensible à la casse par adresse e-mail normalisée
    if (params.email && params.email.includes('@')) {
      const contactsRef = collection(db, 'associations', groupId, 'contacts_diffusion');
      const snap = await getDocs(contactsRef);
      const matchingDocs = snap.docs.filter(
        (docSnap) => String(docSnap.data()?.email || '').trim().toLowerCase() === params.email
      );

      if (matchingDocs.length > 0) {
        await Promise.all(
          matchingDocs.map((docSnap) => {
            const updates = buildNonRegressiveContactUpdate(docSnap.data(), { ...params, todayStr });
            return updateDoc(docSnap.ref, updates);
          })
        );
      }
    }
  } catch (err) {
    console.warn('updateContactLastDate - Note : La mise à jour de la date de contact a échoué silencieusement :', err);
  }
}
