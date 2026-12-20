/**
 * Utilitaires d'export CSV (UTF-8 avec BOM) et de synchronisation Brevo
 * des abonnés à la newsletter vitrine.
 */

import { collection, query, where, getDocs } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../firebase';

/** Formate la date d'inscription d'un abonné selon la locale active. */
function formatSubscriberDate(sub, dateLocale) {
  if (sub.dateInscription) {
    return new Date(sub.dateInscription).toLocaleString(dateLocale);
  }
  if (sub.createdAt?.toDate) {
    return sub.createdAt.toDate().toLocaleString(dateLocale);
  }
  return '';
}

/**
 * Récupère les abonnés newsletter d'un groupe et déclenche le téléchargement CSV.
 *
 * @returns {Promise<{ count: number }>} Nombre d'abonnés exportés
 */
export async function exportNewsletterSubscribersCsv({ groupId, locale, t }) {
  const subscribersRef = collection(db, 'newsletter_subscribers');
  const q = query(subscribersRef, where('groupId', '==', groupId));
  const snapshot = await getDocs(q);
  const subscribers = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));

  if (subscribers.length === 0) {
    return { count: 0 };
  }

  subscribers.sort((a, b) => new Date(b.dateInscription || 0) - new Date(a.dateInscription || 0));
  const dateLocale = locale?.startsWith('pt') ? 'pt-BR' : 'fr-FR';
  const headers = [
    t('studioVaralUi.csvColEmail'),
    t('studioVaralUi.csvColSignupDate'),
    t('studioVaralUi.csvColSource')
  ];
  const rows = subscribers.map((sub) =>
    [
      `"${(sub.email || '').replace(/"/g, '""')}"`,
      `"${formatSubscriberDate(sub, dateLocale)}"`,
      `"${(sub.source || 'vitrine').replace(/"/g, '""')}"`
    ].join(';')
  );

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStr = new Date().toISOString().split('T')[0];

  link.setAttribute('href', url);
  link.setAttribute('download', `Abonnes_Newsletter_${groupId || 'Vitrine'}_${dateStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { count: subscribers.length };
}

/** Synchronise les abonnés newsletter vers Brevo (Cloud Function avec repli middleware local). */
export async function syncNewsletterSubscribersWithBrevo({ groupId, count = 0 }) {
  try {
    const syncFn = httpsCallable(functions, 'syncNewsletterSubscribersToBrevo');
    const res = await syncFn({ groupId });
    return res?.data || null;
  } catch (callErr) {
    console.warn('Appel Cloud Function distant indisponible, utilisation du middleware local :', callErr);
    const localRes = await fetch('/api/newsletter/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ groupId, count })
    });
    if (!localRes.ok) throw callErr;
    return localRes.json();
  }
}
