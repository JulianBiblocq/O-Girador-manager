/**
 * Service d'envoi des retours utilisateurs vers le Hub O Girador.
 * Court-circuite tout appel réseau externe (`fetch`) lorsque le Mode Démo est actif.
 */

import { isDemoMode } from '../demo/demoManager';

/**
 * Transmet un ticket de retour (bug, idée, aide) au Hub, ou simule l'envoi en Mode Démo.
 */
export async function submitFeedbackTicket({ type, subject, description, profileData, associationName }) {
  if (isDemoMode()) {
    return { ok: true, demo: true };
  }

  const hubUrl = import.meta.env.VITE_OGIRADOR_HUB_URL;
  const apiKey = import.meta.env.VITE_OGIRADOR_HUB_API_KEY || '';
  if (!hubUrl) {
    throw new Error("L'URL du Hub n'est pas configurée.");
  }

  const payload = {
    type,
    subject: subject.trim(),
    description: description.trim(),
    userId: profileData?.uid || 'N/A',
    context: {
      groupId: profileData?.groupId || 'N/A',
      associationName: associationName || 'N/A',
      userRole: profileData?.role || 'N/A',
      userEmail: profileData?.email || 'N/A',
      userId: profileData?.uid || 'N/A',
      pageUrl: window.location.href,
      appVersion: import.meta.env.VITE_APP_VERSION || 'N/A',
      userAgent: navigator.userAgent
    },
    timestamp: new Date().toISOString()
  };

  const response = await fetch(hubUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey
    },
    body: JSON.stringify({
      collectionType: 'ticket',
      data: {
        ...payload,
        appSource: 'organizador'
      }
    })
  });

  if (!response.ok) {
    throw new Error('Hub API request failed');
  }

  return { ok: true };
}
