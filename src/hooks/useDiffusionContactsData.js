/**
 * Hook React de gestion temps réel et CRUD du carnet CRM Diffusion (`contacts_diffusion`) :
 * abonnement Firestore, sauvegarde complète avec attributs de prospection, suppression,
 * cycle au clic du voyant `statut_prospection` et bascule explicite `ne_pas_relancer`.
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
  normalizeProspectStatus,
  normalizeTargetMonth,
  getNextProspectStatus
} from '../utils/diffusionProspectUtils';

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
        setContacts(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
        setLoading(false);
      },
      (err) => {
        console.error('useDiffusionContactsData - Erreur écoute contacts :', err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [groupId]);

  const saveContact = useCallback(async (form, editingContact = null) => {
    if (readOnly || !groupId) return false;
    if (!String(form.nom_structure || '').trim() && !String(form.nom_contact || '').trim()) {
      showFeedback(t('diffusion.crm.errorNoName'), 'error');
      return false;
    }
    setSaving(true);
    try {
      const payload = {
        nom_structure: String(form.nom_structure || '').trim(),
        nom_contact: String(form.nom_contact || '').trim(),
        email: String(form.email || '').trim(),
        telephone: String(form.telephone || '').trim(),
        ville: String(form.ville || '').trim(),
        type: form.type || 'Festival',
        notes: String(form.notes || '').trim(),
        date_dernier_contact: form.date_dernier_contact || '',
        date_prochaine_relance: form.date_prochaine_relance || '',
        relation_directe: Boolean(form.relation_directe),
        statut_prospection: normalizeProspectStatus(form.statut_prospection),
        mois_cible: normalizeTargetMonth(form.mois_cible),
        ne_pas_relancer: Boolean(form.ne_pas_relancer),
        updatedAt: serverTimestamp()
      };
      if (editingContact?.id) {
        await updateDoc(doc(db, 'associations', groupId, 'contacts_diffusion', editingContact.id), payload);
      } else {
        await addDoc(collection(db, 'associations', groupId, 'contacts_diffusion'), {
          ...DEFAULT_SCHEDULE_FIELDS,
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

  const cycleProspectStatus = useCallback(async (contact) => {
    if (readOnly || !groupId || !contact?.id) return;
    const nextStatus = getNextProspectStatus(contact.statut_prospection);
    try {
      await updateDoc(doc(db, 'associations', groupId, 'contacts_diffusion', contact.id), {
        statut_prospection: nextStatus,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error('useDiffusionContactsData - Erreur cycle statut :', err);
      showFeedback(t('diffusion.crm.errorSave', { message: err.message || String(err) }), 'error');
    }
  }, [groupId, readOnly, showFeedback, t]);

  const toggleDoNotFollowUp = useCallback(async (contact) => {
    if (readOnly || !groupId || !contact?.id) return;
    const nextBlocked = !contact.ne_pas_relancer;
    try {
      await updateDoc(doc(db, 'associations', groupId, 'contacts_diffusion', contact.id), {
        ne_pas_relancer: nextBlocked,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error('useDiffusionContactsData - Erreur bascule ne_pas_relancer :', err);
      showFeedback(t('diffusion.crm.errorSave', { message: err.message || String(err) }), 'error');
    }
  }, [groupId, readOnly, showFeedback, t]);

  return { contacts, loading, saving, saveContact, deleteContact, cycleProspectStatus, toggleDoNotFollowUp };
}
