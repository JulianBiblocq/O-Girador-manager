import { useState, useEffect, useMemo } from 'react';
import { doc, onSnapshot, collection, query, where } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { computeActiveDashboardLayout } from '../utils/dashboardLayoutResolver';
import {
  getCachedDashboardItem,
  setCachedDashboardItem,
  getCachedDashboardLayout,
  setCachedDashboardLayout
} from '../utils/dashboardCacheUtils';
import { isAnnouncementVisibleForUser } from '../utils/announcementUtils';

/**
 * Hook temps réel des données d'accueil du tableau de bord :
 * synchronise la mise en page des cartes, le mot du Mestre, la vidéo à la une,
 * les annonces actives ciblées et l'état des campagnes ouvertes avec cache local.
 */
export function useDashboardWidgetsData({
  user,
  profileData,
  currentProfile,
  effectiveUserTags,
  canUserPublishAnnonces,
  isSystemOrSuperAdminOrMestre,
  canEditFeaturedVideo = isSystemOrSuperAdminOrMestre
}) {
  const defaultLayout = useMemo(
    () => [
      'motMestre',
      'annonces',
      'agenda',
      'commandes',
      'forum',
      'documents',
      'tresorerie',
      'anniversaires'
    ],
    []
  );

  const groupId = profileData?.groupId;
  const [layout, setLayout] = useState(() => getCachedDashboardLayout(groupId, defaultLayout));
  const [associationDocData, setAssociationDocData] = useState(null);
  const [motDuMestre, setMotDuMestre] = useState(() => getCachedDashboardItem(groupId, 'mot_du_mestre', ''));
  const [videoALaUne, setVideoALaUne] = useState(() => getCachedDashboardItem(groupId, 'video_a_la_une', null));
  const [hasActiveAnnouncements, setHasActiveAnnouncements] = useState(() =>
    getCachedDashboardItem(groupId, 'has_active_announcements', false)
  );
  const [hasOpenCampaign, setHasOpenCampaign] = useState(() =>
    getCachedDashboardItem(groupId, 'has_open_campaign', false)
  );

  const hasAuthSession = Boolean(user?.uid || profileData?.uid || auth?.currentUser?.uid) || isDemoMode();

  // Abonnement temps réel au document de l'association (ordre des cartes, mot du Mestre, vidéo à la une)
  useEffect(() => {
    if (!groupId || !hasAuthSession) return undefined;

    const assocRef = doc(db, 'associations', groupId);
    const unsubscribe = onSnapshot(
      assocRef,
      (docSnap) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();
        setAssociationDocData({ id: docSnap.id, ...data });

        const activeLayout = computeActiveDashboardLayout(
          data,
          isSystemOrSuperAdminOrMestre,
          canEditFeaturedVideo
        );
        setLayout(activeLayout);
        setCachedDashboardLayout(groupId, activeLayout);

        const nextMot = data.motDuMestre || '';
        setMotDuMestre(nextMot);
        setCachedDashboardItem(groupId, 'mot_du_mestre', nextMot);

        const nextVideo = data.videoALaUne || null;
        setVideoALaUne(nextVideo);
        setCachedDashboardItem(groupId, 'video_a_la_une', nextVideo);
      },
      (error) => {
        console.error('Dashboard - Erreur onSnapshot association :', error);
      }
    );

    return () => unsubscribe();
  }, [groupId, isSystemOrSuperAdminOrMestre, canEditFeaturedVideo, hasAuthSession]);

  // Abonnement temps réel aux annonces actives visibles pour l'utilisateur courant
  useEffect(() => {
    if (!groupId || !hasAuthSession) return undefined;

    const announcementsRef = collection(db, 'announcements');
    const q = query(announcementsRef, where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const fetched = [];
        querySnapshot.forEach((snap) => {
          fetched.push({ id: snap.id, ...snap.data() });
        });

        const userRole = currentProfile?.role || 'membre';
        const visible = fetched.filter((ann) =>
          isAnnouncementVisibleForUser({
            announcement: ann,
            userId: user?.uid,
            userTags: effectiveUserTags,
            userRole,
            isSystemAdmin: currentProfile?.isSystemAdmin === true,
            canPublish: canUserPublishAnnonces
          })
        );
        const hasActive = visible.length > 0;
        setHasActiveAnnouncements(hasActive);
        setCachedDashboardItem(groupId, 'has_active_announcements', hasActive);
      },
      (error) => {
        console.error('Dashboard - Erreur onSnapshot announcements :', error);
      }
    );

    return () => unsubscribe();
  }, [
    groupId,
    effectiveUserTags,
    currentProfile?.role,
    currentProfile?.isSystemAdmin,
    user?.uid,
    canUserPublishAnnonces,
    hasAuthSession
  ]);

  // Abonnement temps réel aux campagnes de commandes ouvertes
  useEffect(() => {
    if (!groupId || !hasAuthSession) return undefined;

    const campaignsRef = collection(db, 'campaigns');
    const q = query(campaignsRef, where('groupId', '==', groupId), where('status', '==', 'open'));
    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const isOpen = !querySnapshot.empty;
        setHasOpenCampaign(isOpen);
        setCachedDashboardItem(groupId, 'has_open_campaign', isOpen);
      },
      (error) => {
        console.error('Dashboard - Erreur onSnapshot campaigns :', error);
      }
    );

    return () => unsubscribe();
  }, [groupId, hasAuthSession]);

  return {
    layout,
    associationDocData,
    motDuMestre,
    videoALaUne,
    hasActiveAnnouncements,
    hasOpenCampaign
  };
}
