/**
 * Hook React de gestion temps réel et CRUD du carnet CRM Diffusion (`contacts_diffusion`) :
 * abonnement Firestore, sauvegarde complète avec historique relationnel, suppression,
 * cycle au clic du voyant, blocage `ne_pas_relancer` et validation unitaire `a_verifier`.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  DEFAULT_SCHEDULE_FIELDS,
  DEFAULT_FOLLOWUP_AND_BREVO_FIELDS,
  DEFAULT_HISTORY_FIELDS,
  getNextProspectStatus,
  getUnblockConfirmationKey
} from '../utils/diffusionProspectUtils';
import { buildDiffusionContactPayload } from '../utils/diffusionContactUtils';

/** Abonne et expose les actions CRUD sécurisées du carnet de contacts organisateurs. */
export function useDiffusionContactsData({ groupId, readOnly = false, confirm, showFeedback, t }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!groupId) return undefined;
    setLoading(true);
    const unsubscribe = onSnapshot(
      collection(db, 'associations', groupId, 'contacts_diffusion'),
      (snapshot) => {
        setContacts(snapshot.docs.map((docSnap) => ({ ...DEFAULT_HISTORY_FIELDS, id: docSnap.id, ...docSnap.data() })));
        setLoading(false);
      },
      (err) => {
        console.error('useDiffusionContactsData - Erreur écoute contacts :', err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [groupId]);

  const patchContact = useCallback(async (contactId, fields, logLabel, successKey = '') => {
    if (readOnly || !groupId || !contactId) return false;
    try {
      await updateDoc(doc(db, 'associations', groupId, 'contacts_diffusion', contactId), {
        ...fields,
        updatedAt: serverTimestamp()
      });
      if (successKey) showFeedback(t(successKey), 'success');
      return true;
    } catch (err) {
      console.error(`useDiffusionContactsData - ${logLabel} :`, err);
      showFeedback(t('diffusion.crm.errorSave', { message: err.message || String(err) }), 'error');
      return false;
    }
  }, [groupId, readOnly, showFeedback, t]);

  const saveContact = useCallback(async (form, editingContact = null, defaultCurrency = 'EUR') => {
    if (readOnly || !groupId) return false;
    if (!String(form.nom_structure || '').trim() && !String(form.nom_contact || '').trim()) {
      showFeedback(t('diffusion.crm.errorNoName'), 'error');
      return false;
    }
    setSaving(true);
    try {
      const payload = { ...buildDiffusionContactPayload(form, defaultCurrency), updatedAt: serverTimestamp() };
      if (editingContact?.id) {
        await updateDoc(doc(db, 'associations', groupId, 'contacts_diffusion', editingContact.id), payload);
      } else {
        await addDoc(collection(db, 'associations', groupId, 'contacts_diffusion'), {
          ...DEFAULT_SCHEDULE_FIELDS,
          ...DEFAULT_FOLLOWUP_AND_BREVO_FIELDS,
          ...DEFAULT_HISTORY_FIELDS,
          ...payload,
          createdAt: serverTimestamp()
        });
      }
      return true;
    } catch (err) {
      console.error('useDiffusionContactsData - Erreur de sauvegarde :', err);
      showFeedback(t('diffusion.crm.errorSave', { message: err.message || String(err) }), 'error');
      return false;
    } finally {
      setSaving(false);
    }
  }, [groupId, readOnly, showFeedback, t]);

  const deleteContact = useCallback(async (contactId) => {
    if (readOnly || !groupId || !contactId) return false;
    if (!(await confirm(t('diffusion.crm.confirmDelete')))) return false;
    try {
      await deleteDoc(doc(db, 'associations', groupId, 'contacts_diffusion', contactId));
      return true;
    } catch (err) {
      console.error('useDiffusionContactsData - Erreur suppression contact :', err);
      showFeedback(t('diffusion.crm.errorDelete', { message: err.message || String(err) }), 'error');
      return false;
    }
  }, [confirm, groupId, readOnly, showFeedback, t]);

  const cycleProspectStatus = useCallback((contact) => (
    patchContact(contact?.id, { statut_prospection: getNextProspectStatus(contact?.statut_prospection) }, 'Erreur cycle statut')
  ), [patchContact]);

  const toggleDoNotFollowUp = useCallback(async (contact) => {
    if (readOnly || !groupId || !contact?.id) return;
    const nextBlocked = !contact.ne_pas_relancer;
    const confirmKey = !nextBlocked ? getUnblockConfirmationKey(contact) : '';
    if (confirmKey && !(await confirm(t(confirmKey)))) return;
    await patchContact(contact.id, { ne_pas_relancer: nextBlocked, brevo_raison_blocage: nextBlocked ? 'manual' : '' }, 'Erreur bascule ne_pas_relancer');
  }, [confirm, groupId, patchContact, readOnly, t]);

  const markContactVerified = useCallback((contactId) => (
    patchContact(contactId, { a_verifier: false, motif_verification: '' }, 'Erreur validation fiche', 'diffusion.crm.markedVerifiedToast')
  ), [patchContact]);

  return { contacts, loading, saving, saveContact, deleteContact, cycleProspectStatus, toggleDoNotFollowUp, markContactVerified };
}
