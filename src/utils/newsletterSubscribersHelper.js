/**
 * Lecture gardée (`uid || isDemoMode()`) des statistiques d'abonnés newsletter
 * sous `newsletter_subscribers` pour `TabCommunication`.
 */

import { collection, query, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';

/** Retourne `{ total, synced }` si une session authentifiée (ou Mode Démo) et un `groupId` sont actifs. */
export async function fetchNewsletterSubscribersStats(groupId) {
  const hasAuthSession = Boolean(auth?.currentUser?.uid) || isDemoMode();
  if (!groupId || !hasAuthSession) return null;

  const subscribersRef = collection(db, 'newsletter_subscribers');
  const q = query(subscribersRef, where('groupId', '==', groupId));
  const snapshot = await getDocs(q);
  const synced = snapshot.docs.filter((docSnap) => docSnap.data().brevoStatus === 'synced').length;
  return { total: snapshot.size, synced };
}
