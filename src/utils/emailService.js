/**
 * Service Mail & Routeur Dynamique Côté Client (Multi-Fournisseurs & Marque Blanche).
 * Injecte le jeton Firebase Auth (Bearer), vérifie l'étanchéité Mode Démo,
 * échappe le texte brut en HTML sûr et contrôle le plafond des pièces jointes Base64.
 */

import { auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';

export const MAX_ATTACHMENT_BASE64_CHARS = 14 * 1024 * 1024;

/**
 * Échappe les caractères spéciaux HTML d'un corps de message texte brut.
 */
export function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Convertit un texte brut en HTML échappé avec retours à la ligne `<br/>`.
 */
export function formatPlainTextToHtml(text) {
  return escapeHtml(String(text || '')).replace(/\r?\n/g, '<br/>');
}

/**
 * Prépare et formate le payload d'un e-mail transactionnel en injectant les paramètres SaaS de l'association.
 */
export function formatAssociationEmailPayload(params, associationSettings = {}) {
  const assocNom = associationSettings.nom || associationSettings.associationName || 'O GIRADOR';
  const senderName = (associationSettings.emailSenderName && associationSettings.emailSenderName.trim())
    ? associationSettings.emailSenderName.trim()
    : assocNom;

  const replyToEmail = (associationSettings.emailReplyTo && associationSettings.emailReplyTo.trim())
    ? associationSettings.emailReplyTo.trim()
    : (associationSettings.email || associationSettings.emailOfficiel || associationSettings.publicContactEmail || 'contact@o-girador.com');

  const resolvedGroupId = String(
    params.groupId || associationSettings.groupId || associationSettings.id || ''
  ).trim();

  const htmlContent = typeof params.messageBody === 'string' && params.messageBody.trim()
    ? formatPlainTextToHtml(params.messageBody)
    : params.htmlContent;

  return {
    groupId: resolvedGroupId,
    sender: {
      name: senderName,
      email: params.senderEmail || replyToEmail
    },
    replyTo: {
      name: senderName,
      email: replyToEmail
    },
    to: Array.isArray(params.to) ? params.to : [{ email: params.to, name: params.recipientName || params.to }],
    subject: params.subject,
    messageBody: typeof params.messageBody === 'string' ? params.messageBody : undefined,
    htmlContent,
    attachment: params.attachment || [],
    deliveryConfig: {
      deliveryMode: associationSettings.emailDeliveryMode || 'ogirador',
      connectionType: associationSettings.emailConnectionType || 'api',
      apiProvider: associationSettings.emailApiProvider || 'brevo',
      customDomain: associationSettings.customEmailDomain || '',
      smtpHost: associationSettings.smtpHost || '',
      smtpPort: associationSettings.smtpPort || 587,
      smtpUser: associationSettings.smtpUser || '',
      smtpSecure: associationSettings.smtpSecure || 'tls'
    }
  };
}

/**
 * Envoie un e-mail transactionnel authentifié (Bearer ID Token) via `sendAssociationEmail`.
 * Court-circuite totalement le réseau en Mode Démo (`isDemoMode()`).
 */
export async function sendAssociationEmail(emailParams, associationSettings = {}) {
  if (isDemoMode()) {
    return {
      success: true,
      demo: true,
      messageId: `demo_msg_${Date.now()}`
    };
  }

  const payload = formatAssociationEmailPayload(emailParams, associationSettings);
  const totalBase64 = (payload.attachment || []).reduce(
    (sum, att) => sum + (typeof att?.content === 'string' ? att.content.length : 0),
    0
  );
  if (totalBase64 > MAX_ATTACHMENT_BASE64_CHARS) {
    throw new Error('La taille totale des pièces jointes dépasse la limite autorisée (10 Mo).');
  }

  const currentUser = auth.currentUser;
  const idToken = currentUser ? await currentUser.getIdToken() : '';
  if (!idToken) {
    throw new Error('Session expirée : veuillez vous reconnecter pour envoyer un e-mail.');
  }

  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const functionUrl = import.meta.env.VITE_FIREBASE_FUNCTIONS_URL || `https://us-central1-${projectId}.cloudfunctions.net/sendAssociationEmail`;

  const response = await fetch(functionUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`
    },
    body: JSON.stringify(payload)
  });

  const resData = await response.json().catch(() => ({}));
  if (response.ok && resData.success) {
    return { success: true, messageId: resData.messageId || `msg_${Date.now()}` };
  }
  throw new Error(resData.error || `Erreur du serveur de messagerie (Code HTTP ${response.status})`);
}
