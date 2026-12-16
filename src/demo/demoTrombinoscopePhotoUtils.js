/**
 * Utilitaires purs pour le miroir Mode Démo `demoTrombinoscopePhotoHandler.js`.
 */

import { getDemoDoc, getDemoCollection, addDemoDoc } from './demoManager.js';
import { makeDemoError } from './demoLutherieSimulatorHelper.js';
import { normalizeTrombiToken } from '../utils/trombiPhotoPermissions.js';

const MAX_DEMO_PHOTO_BYTES = Math.floor(1.5 * 1024 * 1024);

/** Valide le format JPEG/WebP et la taille (< 1.5 Mo) d'une data-URL en Mode Démo. */
export function validateDemoImageBase64(imageBase64) {
  const raw = typeof imageBase64 === 'string' ? imageBase64.trim() : '';
  const match = raw.match(/^data:(image\/(?:jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw makeDemoError('invalid-argument', 'Format image invalide : JPEG ou WebP requis (Mode Démo).');
  }
  const cleanB64 = match[2].replace(/\s+/g, '');
  const padding = cleanB64.endsWith('==') ? 2 : (cleanB64.endsWith('=') ? 1 : 0);
  const byteSize = Math.floor((cleanB64.length * 3) / 4) - padding;
  if (byteSize <= 0 || byteSize >= MAX_DEMO_PHOTO_BYTES) {
    throw makeDemoError('invalid-argument', "L'image décodée doit peser moins de 1.5 Mo (Mode Démo).");
  }
  return raw;
}

/** Résout le document d'association démo de manière insensible à la casse. */
export function findDemoAssociation(groupId) {
  const clean = normalizeTrombiToken(groupId);
  if (!clean) return {};
  const list = getDemoCollection('associations') || [];
  return list.find((a) => normalizeTrombiToken(a.id) === clean) || getDemoDoc('associations', groupId) || {};
}

/** Envoie une notification interne simulée au membre ou au parent de l'enfant rattaché. */
export function createDemoPhotoNotification({ callerUid, caller, targetUid, target, groupId }) {
  const isChild = target?.isDependent === true && Boolean(target?.managedBy);
  const recipientUid = isChild ? String(target.managedBy).trim() : targetUid;
  if (!recipientUid || recipientUid === callerUid) return null;

  const actorName = `${caller?.prenom || ''} ${caller?.nom || ''}`.trim() || 'Un photographe du groupe';
  const childName = String(target?.prenom || 'votre enfant').trim();
  const titre = '📸 Portrait ajouté au trombinoscope';
  const subject = isChild ? `le portrait de ${childName}` : 'votre portrait';

  return addDemoDoc(
    'in_app_notifications',
    {
      groupId: groupId || null,
      type: 'system',
      titre,
      title: titre,
      message: `${actorName} a ajouté ${subject} au trombinoscope du groupe. Vous pouvez le retirer ou activer « Rester sans photo » en un clic.`,
      targetUrl: '/app?tab=trombinoscope',
      link: '/app?tab=trombinoscope',
      icon: '📸',
      read: false,
      isRead: false,
      dateCreation: new Date().toISOString()
    },
    `users/${recipientUid}/in_app_notifications`
  );
}
