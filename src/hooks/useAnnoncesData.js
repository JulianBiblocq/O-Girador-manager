import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, deleteDoc, doc, limit } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { setCachedAnnouncements } from '../utils/dashboardCacheUtils';
import { deleteAnnouncement } from '../services/commsStudioVitrineService';
import { dispatchBulkInAppAndPushNotification } from '../utils/inAppNotificationService';
import { showCordelToast } from '../utils/cordelToastBus';
import useConfirm from './useConfirm';

/** Persiste localement une annonce et ses alertes en Mode Démo sans appel Cloud Function. */
export async function persistDemoAnnouncement({ payload, groupId, recipientIds, targetUrl }) {
  if (payload.publishToDashboard !== false) {
    await addDoc(collection(db, 'announcements'), payload);
  }
  if (payload.sendPushNotification && recipientIds.length > 0) {
    await dispatchBulkInAppAndPushNotification({
      recipientIds,
      groupId,
      titre: payload.titre,
      message: payload.message,
      targetUrl,
      sendPush: true
    });
  }
}

/** Retourne un message d'erreur localisé détaillé (permission-denied, hors-ligne ou générique). */
export function resolveAnnouncementErrorMessage(err, t, fallbackKey = 'lot9Ui.announcementPublishError') {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '').toLowerCase();
  if (code.includes('permission-denied') || msg.includes('permission-denied') || msg.includes('droits')) {
    return t('lot9Ui.announcementPermissionDeniedError');
  }
  const isOffline = (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    code.includes('unavailable') ||
    code.includes('network') ||
    msg.includes('network') ||
    msg.includes('offline');
  if (isOffline) {
    return t('lot9Ui.announcementOfflineError');
  }
  return t(fallbackKey);
}

/**
 * Hook personnalisé : useAnnoncesData
 * 
 * Centralise les abonnements temps réel Firestore pour les annonces,
 * les tags d'association et les membres du groupe.
 */
export function useAnnoncesData(groupId, t, announcements, setAnnouncements) {
  const { confirm } = useConfirm();
  const [tagsDisponibles, setTagsDisponibles] = useState([]);
  const [assocPermissionsMatrice, setAssocPermissionsMatrice] = useState(null);
  const [allMembers, setAllMembers] = useState([]);
  const [loading, setLoading] = useState(() => announcements.length === 0);

  // Synchronisation Firestore des annonces du groupe
  useEffect(() => {
    const hasAuthSession = Boolean(auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthSession) {
      setAnnouncements([]);
      setLoading(false);
      return;
    }
    if (announcements.length === 0) setLoading(true);

    const q = query(collection(db, 'announcements'), where('groupId', '==', groupId), limit(15));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      fetched.sort((a, b) => new Date(b.dateCreation) - new Date(a.dateCreation));
      setAnnouncements(fetched);
      setCachedAnnouncements(groupId, fetched);
      setLoading(false);
    }, (error) => {
      console.error('useAnnoncesData - Erreur onSnapshot announcements :', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId]);

  // Écoute des tags et de la matrice de permissions
  useEffect(() => {
    const hasAuthSession = Boolean(auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthSession) {
      setTagsDisponibles([]);
      return;
    }
    return onSnapshot(doc(db, 'associations', groupId), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setTagsDisponibles(d.tagsDisponibles || []);
        if (d.permissionsMatrice) setAssocPermissionsMatrice(d.permissionsMatrice);
      }
    }, (err) => {
      console.warn('useAnnoncesData - Erreur onSnapshot association :', err);
    });
  }, [groupId]);

  // Écoute des membres pour le ciblage et les accusés
  useEffect(() => {
    const hasAuthSession = Boolean(auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthSession) {
      setAllMembers([]);
      return;
    }
    const q = query(collection(db, 'users'), where('groupId', '==', groupId));
    return onSnapshot(q, (snapshot) => {
      setAllMembers(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, (err) => {
      console.warn('useAnnoncesData - Erreur onSnapshot users :', err);
    });
  }, [groupId]);

  const handleDeleteAnnouncement = async (annId, annTitre) => {
    const ok = await confirm({
      title: "Supprimer l'annonce",
      message: `${t('widgetAnnonces.deleteConfirm') || 'Voulez-vous supprimer'} "${annTitre}" ?`,
      confirmText: 'Oui, supprimer',
      cancelText: 'Annuler',
      variant: 'danger'
    });
    if (ok) {
      try {
        if (isDemoMode()) {
          await deleteDoc(doc(db, 'announcements', annId));
        } else {
          await deleteAnnouncement({ groupId, announcementId: annId });
        }
      } catch (err) {
        console.error('[WidgetAnnonces]', err);
        showCordelToast(resolveAnnouncementErrorMessage(err, t, 'lot9Ui.announcementDeleteError'), 'error');
      }
    }
  };

  return {
    tagsDisponibles,
    assocPermissionsMatrice,
    allMembers,
    loading,
    handleDeleteAnnouncement
  };
}
