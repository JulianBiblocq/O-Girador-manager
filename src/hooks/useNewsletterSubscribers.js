import { useState, useEffect, useCallback } from 'react';
import { auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { fetchNewsletterSubscribersStats } from '../utils/newsletterSubscribersHelper';
import {
  exportNewsletterSubscribersCsv,
  syncNewsletterSubscribersWithBrevo
} from '../utils/newsletterExportHelper';

/**
 * Hook de gestion des abonnés newsletter dans le pôle Studio
 * (lecture des compteurs, export CSV UTF-8 et synchronisation Brevo).
 */
export function useNewsletterSubscribers({ groupId, locale, t }) {
  const [subscriberCount, setSubscriberCount] = useState(null);
  const [syncedBrevoCount, setSyncedBrevoCount] = useState(null);
  const [exportingNewsletter, setExportingNewsletter] = useState(false);
  const [syncingBrevo, setSyncingBrevo] = useState(false);
  const [newsletterStatusMsg, setNewsletterStatusMsg] = useState('');

  const refreshSubscribersStats = useCallback(
    async (checkMounted = () => true) => {
      const hasAuthSession = Boolean(auth?.currentUser?.uid) || isDemoMode();
      if (!groupId || !hasAuthSession) return;
      try {
        const stats = await fetchNewsletterSubscribersStats(groupId);
        if (stats && checkMounted()) {
          setSubscriberCount(stats.total);
          setSyncedBrevoCount(stats.synced);
        }
      } catch (err) {
        console.error("Erreur lors de la lecture du nombre d'abonnés newsletter :", err);
      }
    },
    [groupId]
  );

  useEffect(() => {
    let isMounted = true;
    refreshSubscribersStats(() => isMounted);
    return () => {
      isMounted = false;
    };
  }, [refreshSubscribersStats]);

  const handleSyncBrevo = async () => {
    setSyncingBrevo(true);
    setNewsletterStatusMsg('');
    try {
      const syncedResult = await syncNewsletterSubscribersWithBrevo({
        groupId,
        count: subscriberCount || 0
      });
      await refreshSubscribersStats();
      setNewsletterStatusMsg(syncedResult?.message || '✓ Synchronisation Brevo effectuée avec succès.');
    } catch (err) {
      console.error('Erreur lors de la synchronisation Brevo :', err);
      setNewsletterStatusMsg(`❌ ${err?.message || 'Erreur lors de la synchronisation avec Brevo.'}`);
    } finally {
      setSyncingBrevo(false);
    }
  };

  const handleExportNewsletterCSV = async () => {
    const hasAuthSession = Boolean(auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthSession) return;
    setExportingNewsletter(true);
    setNewsletterStatusMsg('');
    try {
      const { count } = await exportNewsletterSubscribersCsv({ groupId, locale, t });
      setNewsletterStatusMsg(
        count === 0
          ? t('studio.communication.aucunAbonneALaNewsletter')
          : t('studio.newsletter.abonnesExportes', { count })
      );
    } catch (err) {
      console.error("Erreur lors de l'exportation CSV des abonnés newsletter :", err);
      setNewsletterStatusMsg(t('studio.communication.erreurLorsDeLaGeneration'));
    } finally {
      setExportingNewsletter(false);
    }
  };

  return {
    subscriberCount,
    syncedBrevoCount,
    exportingNewsletter,
    syncingBrevo,
    newsletterStatusMsg,
    handleSyncBrevo,
    handleExportNewsletterCSV
  };
}
