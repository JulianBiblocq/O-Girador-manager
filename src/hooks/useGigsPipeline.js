import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  addDoc,
  deleteDoc,
  updateDoc,
  serverTimestamp
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { notifyMembersByTag } from '../utils/inAppNotificationService';
import {
  syncGigToLinkedEvent,
  getLinkedEventForGig,
  cleanupLinkedEventOnGigDelete
} from '../services/gigAgendaSyncService';
import { isGigConfirmedStatus } from '../utils/diffusionUtils';
import { notifyTroupePrestationConfirmed } from '../utils/prestationConfirmNotifyService';
import { syncConfirmedGigToContactHistory } from '../services/gigContactHistorySyncService';
import { promoteGigOrganizerToContacts } from '../services/gigContactPromotionService';
import { markGigInvoicePaidTransaction } from '../utils/treasuryAtomicWrites';
import {
  getTodayIsoDate,
  shouldNotifyOnGigCreate,
  buildNewGigDocument,
  buildGigUpdatePlan
} from '../utils/gigPaymentDateUtils';

/**
 * Hook React pour la gestion en temps réel du pipeline de prestations (Pôle Diffusion).
 * Synchronise automatiquement l'événement Agenda lié lors des mises à jour, confirmations, annulations et suppressions.
 */
export function useGigsPipeline(groupId) {
  const [gigs, setGigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [currentUser, setCurrentUser] = useState(auth.currentUser);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setCurrentUser(u);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!groupId || !currentUser) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const qGigs = query(collection(db, 'gigs_pipeline'), where('groupId', '==', groupId));

    const unsub = onSnapshot(
      qGigs,
      (snap) => {
        const list = snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
        list.sort((a, b) => {
          const dateA = a.date ? new Date(a.date) : new Date(0);
          const dateB = b.date ? new Date(b.date) : new Date(0);
          return dateA - dateB;
        });
        setGigs(list);
        setLoading(false);
      },
      (err) => {
        console.error("useGigsPipeline - Erreur lors de l'écoute Firestore :", err);
        setError("Impossible de charger les dossiers de prestations.");
        setLoading(false);
      }
    );

    return () => unsub();
  }, [groupId, currentUser?.uid]);

  /**
   * Créer un nouveau dossier de prestation.
   */
  const createGig = async (gigForm) => {
    if (!groupId) return;
    setSaving(true);
    try {
      const todayIso = getTodayIsoDate();
      const { newDoc, paymentDate, shouldSettleAfterCreate, requestedStatus } = buildNewGigDocument(gigForm, groupId, todayIso);
      const docRef = await addDoc(collection(db, 'gigs_pipeline'), {
        ...newDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      const savedGig = { ...newDoc, id: docRef.id, status: requestedStatus };

      if (gigForm.autoPromoteContact === true && !newDoc.contactId && newDoc.organizer) {
        try {
          const promoted = await promoteGigOrganizerToContacts(groupId, savedGig, null, { dbInstance: db });
          if (promoted?.contactId) savedGig.contactId = promoted.contactId;
        } catch (promoteErr) {
          console.warn('useGigsPipeline - Liaison contact ignorée :', promoteErr);
        }
      } else {
        await syncConfirmedGigToContactHistory(db, { gig: savedGig, groupId });
      }

      if (shouldSettleAfterCreate) {
        await markGigInvoicePaidTransaction(db, {
          gig: savedGig,
          groupId,
          amountEur: savedGig.amount,
          paymentKind: 'solde',
          paymentDate,
          accountingMode: 'treasury'
        });
      }

      if (shouldNotifyOnGigCreate({ ...newDoc, status: requestedStatus }, todayIso)) {
        try {
          notifyMembersByTag({
            groupId,
            tags: ['Diffusion', 'diffusion', 'Booking', 'booking'],
            title: '📅 Nouveau dossier de prestation',
            message: `${newDoc.organizer || 'Organisateur'} pour ${newDoc.eventName}`,
            targetUrl: '/app?pole=diffusion&tab=gigs-pipeline',
            icon: '📅'
          }).catch((err) => console.warn('useGigsPipeline - Notif diffusion ignorée :', err));
        } catch (notifErr) {
          console.warn('useGigsPipeline - Erreur notification diffusion :', notifErr);
        }
      }

      return docRef.id;
    } catch (err) {
      console.error('useGigsPipeline - Erreur création prestation :', err);
      throw new Error('Erreur lors de la création de la prestation.');
    } finally {
      setSaving(false);
    }
  };

  const maybeNotifyLinkedPrestation = async (mergedGig, effectiveGroupId, options = {}) => {
    if (!options?.notifyTroupe || !isGigConfirmedStatus(mergedGig?.status)) return;
    const linked = await getLinkedEventForGig(db, { gig: mergedGig, groupId: effectiveGroupId });
    if (!linked?.eventId || linked.eventData?.troupeConfirmNotified === true) return;
    await notifyTroupePrestationConfirmed({
      groupId: effectiveGroupId,
      eventId: linked.eventId,
      event: linked.eventData,
      actorUid: currentUser?.uid || null,
      locale: options.locale || 'fr',
      markNotified: true
    });
  };

  /**
   * Mettre à jour un dossier de prestation et répercuter les changements sur l'événement Agenda lié.
   */
  const updateGig = async (gigId, updates, options = {}) => {
    setSaving(true);
    try {
      const existing = gigs.find((g) => g.id === gigId) || { id: gigId, groupId };
      const { sanitized, finalStatus, finalAmount, paymentDate, shouldSettleNow } = buildGigUpdatePlan(existing, updates, getTodayIsoDate());
      const gigRef = doc(db, 'gigs_pipeline', gigId);
      await updateDoc(gigRef, { ...sanitized, updatedAt: serverTimestamp() });
      const effectiveGroupId = existing.groupId || groupId;
      const mergedGig = { ...existing, ...sanitized, id: gigId, status: finalStatus };

      if (shouldSettleNow) {
        await markGigInvoicePaidTransaction(db, {
          gig: mergedGig,
          groupId: effectiveGroupId,
          invoiceId: mergedGig.invoiceId || null,
          amountEur: finalAmount,
          paymentKind: 'solde',
          paymentDate,
          accountingMode: 'treasury'
        });
      }

      await syncGigToLinkedEvent(db, { gig: mergedGig, groupId: effectiveGroupId });
      await maybeNotifyLinkedPrestation(mergedGig, effectiveGroupId, options);
      await syncConfirmedGigToContactHistory(db, { gig: mergedGig, groupId: effectiveGroupId });
    } catch (err) {
      console.error('useGigsPipeline - Erreur mise à jour prestation :', err);
      throw new Error('Erreur lors de la mise à jour de la prestation.');
    } finally {
      setSaving(false);
    }
  };

  /**
   * Changer le statut d'un dossier (lève `[OPTION]` à la confirmation, passe l'événement en `annule` si `7_annule`).
   */
  const updateGigStatus = async (gigId, newStatus, options = {}) => {
    setSaving(true);
    try {
      const gigRef = doc(db, 'gigs_pipeline', gigId);
      await updateDoc(gigRef, { status: newStatus, updatedAt: serverTimestamp() });

      const existing = gigs.find((g) => g.id === gigId) || { id: gigId, groupId };
      const effectiveGroupId = existing.groupId || groupId;
      const mergedGig = { ...existing, status: newStatus, id: gigId };
      await syncGigToLinkedEvent(db, { gig: mergedGig, groupId: effectiveGroupId });
      await maybeNotifyLinkedPrestation(mergedGig, effectiveGroupId, options);
      await syncConfirmedGigToContactHistory(db, { gig: mergedGig, groupId: effectiveGroupId });
    } catch (err) {
      console.error('useGigsPipeline - Erreur changement statut :', err);
      throw new Error("Erreur lors du changement d'étape.");
    } finally {
      setSaving(false);
    }
  };

  /**
   * Supprimer un dossier de prestation et nettoyer l'événement Agenda lié (suppression option ou annulation).
   */
  const deleteGig = async (gigId) => {
    setSaving(true);
    try {
      const existing = gigs.find((g) => g.id === gigId) || { id: gigId, groupId };
      await cleanupLinkedEventOnGigDelete(db, { gig: existing, groupId: existing.groupId || groupId });
      await deleteDoc(doc(db, 'gigs_pipeline', gigId));
    } catch (err) {
      console.error('useGigsPipeline - Erreur suppression prestation :', err);
      throw new Error('Erreur lors de la suppression du dossier.');
    } finally {
      setSaving(false);
    }
  };

  return {
    gigs,
    loading,
    error,
    saving,
    createGig,
    updateGig,
    updateGigStatus,
    deleteGig
  };
}
