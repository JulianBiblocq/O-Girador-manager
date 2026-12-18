/**
 * Service coffre-fort privé de signatures officielles « à l'aveugle ».
 * Garanties :
 * - Stockage isolé : `associations/{groupId}/private_signatures/{roleKey}/{holderUid}_signature.png`
 * - Zéro `downloadUrl` généré ou persisté (lecture exclusivement via `storagePath` + `getBlob()`).
 * - Nettoyage automatique (`deleteField()`) de tout ancien champ `signaturePresidentUrl` / `signatureTresorierUrl`.
 */

import { doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, serverTimestamp } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, deleteObject } from 'firebase/storage';
import { db, storage, auth } from '../firebase.js';
import { loadPdfImageSafe } from '../utils/pdfImageLoader.js';
import { isDemoMode } from '../demo/demoManager.js';
import {
  SIGNER_ROLES,
  findOfficialSignerCandidateUids,
  formatSignerRoleLabel
} from '../utils/officialSigners.js';
import {
  NOTIFICATION_TYPES,
  getActiveGroupMembers,
  dispatchBulkInAppAndPushNotification
} from '../utils/inAppNotificationService.js';

const MAX_SIGNATURE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

/** Construit le chemin Storage privé encodant `{holderUid}` pour les règles Storage `<= 2` get. */
export function buildPrivateSignatureStoragePath(groupId, roleKey, holderUid) {
  const cleanGroup = String(groupId || '').trim();
  const cleanRole = SIGNER_ROLES.includes(roleKey) ? roleKey : 'president';
  const cleanUid = String(holderUid || '').trim();
  return `associations/${cleanGroup}/private_signatures/${cleanRole}/${cleanUid}_signature.png`;
}

/** Normalise une image PNG/JPG/WebP en Blob PNG redimensionné (<= 800px) côté navigateur. */
async function normalizeSignatureToPngBlob(file) {
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 800;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width || 1, bitmap.height || 1));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return blob || file;
  } catch (err) {
    console.warn('signatureVaultService - Repli fichier brut sans re-encodage PNG :', err);
    return file;
  }
}

/** Valide le fichier image sélectionné par le signataire. */
function validateSignatureFile(file) {
  if (!file) throw new Error('Aucun fichier sélectionné.');
  const mime = String(file.type || '').toLowerCase();
  const extOk = /\.(png|jpe?g|webp)$/i.test(String(file.name || ''));
  if (!ALLOWED_IMAGE_TYPES.has(mime) && !extOk) {
    throw new Error('Format non pris en charge (PNG, JPG ou WebP uniquement).');
  }
  if (file.size > MAX_SIGNATURE_BYTES) {
    throw new Error('Fichier trop volumineux (maximum 5 Mo).');
  }
}

/** Met à jour uniquement `officialSignaturesMeta.{roleKey}` et purge les anciens champs URL publics. */
async function syncPublicSignatureMeta(groupId, roleKey, metaEntry) {
  const assocRef = doc(db, 'associations', groupId);
  await updateDoc(assocRef, {
    [`officialSignaturesMeta.${roleKey}`]: metaEntry,
    signaturePresidentUrl: deleteField(),
    signatureTresorierUrl: deleteField()
  });
}

/**
 * Dépose ou remplace la signature officielle du titulaire connecté (« à l'aveugle », zéro `downloadUrl`).
 */
export async function uploadPersonalSignature({ groupId, roleKey, file, user, profileData, holderTitle = '' }) {
  const holderUid = String(user?.uid || auth?.currentUser?.uid || '').trim();
  if (!groupId || !holderUid || !SIGNER_ROLES.includes(roleKey)) {
    throw new Error('Contexte de signature invalide.');
  }
  validateSignatureFile(file);

  const holderName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim()
    || user?.displayName
    || user?.email
    || 'Dirigeant';
  const resolvedTitle = holderTitle || (roleKey === 'president' ? 'Présidence' : 'Trésorerie');
  const storagePath = buildPrivateSignatureStoragePath(groupId, roleKey, holderUid);
  const pngBlob = await normalizeSignatureToPngBlob(file);

  const targetRef = storageRef(storage, storagePath);
  await uploadBytes(targetRef, pngBlob, { contentType: 'image/png' });

  const privateDocRef = doc(db, 'associations', groupId, 'private_signatures', roleKey);
  await setDoc(privateDocRef, {
    groupId,
    roleKey,
    storagePath,
    holderUid,
    holderName,
    holderTitle: resolvedTitle,
    updatedAt: serverTimestamp()
  });

  await syncPublicSignatureMeta(groupId, roleKey, {
    isConfigured: true,
    holderUid,
    holderName,
    holderTitle: resolvedTitle,
    updatedAt: serverTimestamp()
  });

  return { storagePath, holderUid, holderName, holderTitle: resolvedTitle };
}

/**
 * Révoque la signature du titulaire connecté (suppression Storage + doc privé + métadonnées publiques).
 */
export async function revokePersonalSignature({ groupId, roleKey, holderUid }) {
  const activeUid = String(holderUid || auth?.currentUser?.uid || '').trim();
  if (!groupId || !activeUid || !SIGNER_ROLES.includes(roleKey)) {
    throw new Error('Contexte de révocation invalide.');
  }

  const storagePath = buildPrivateSignatureStoragePath(groupId, roleKey, activeUid);
  try {
    await deleteObject(storageRef(storage, storagePath));
  } catch (err) {
    if (err?.code !== 'storage/object-not-found') {
      console.warn('signatureVaultService - Suppression Storage ignorée :', err?.code || err?.message);
    }
  }

  await deleteDoc(doc(db, 'associations', groupId, 'private_signatures', roleKey));
  await syncPublicSignatureMeta(groupId, roleKey, {
    isConfigured: false,
    holderUid: null,
    holderName: null,
    holderTitle: null,
    updatedAt: serverTimestamp()
  });
}

/**
 * Purge de maintenance par un Admin / Mestre lors d'un changement de bureau après AG.
 * Ne lit jamais le document privé ni l'image de l'ancien titulaire.
 */
export async function resetRoleSignatureForBureauChange({ groupId, roleKey, currentHolderUid = null }) {
  if (!groupId || !SIGNER_ROLES.includes(roleKey)) {
    throw new Error('Contexte de réinitialisation invalide.');
  }

  if (currentHolderUid) {
    const path = buildPrivateSignatureStoragePath(groupId, roleKey, currentHolderUid);
    try {
      await deleteObject(storageRef(storage, path));
    } catch (err) {
      if (err?.code !== 'storage/object-not-found') {
        console.warn('signatureVaultService - Purge Storage changement de bureau :', err?.code || err?.message);
      }
    }
  }

  try {
    await deleteDoc(doc(db, 'associations', groupId, 'private_signatures', roleKey));
  } catch (err) {
    console.warn('signatureVaultService - Suppression doc privé changement de bureau :', err?.code || err?.message);
  }

  await syncPublicSignatureMeta(groupId, roleKey, {
    isConfigured: false,
    holderUid: null,
    holderName: null,
    holderTitle: null,
    updatedAt: serverTimestamp()
  });
}

/**
 * Charge à la volée l'image de signature privée du titulaire connecté exclusivement via `storagePath` (`getBlob()`).
 */
export async function loadHolderPrivateSignatureImage({ groupId, roleKey, holderUid }) {
  const sessionUid = String(auth?.currentUser?.uid || holderUid || '').trim();
  if (!groupId || !sessionUid || !SIGNER_ROLES.includes(roleKey)) return null;
  if (holderUid && !isDemoMode() && sessionUid !== holderUid) return null;

  const snap = await getDoc(doc(db, 'associations', groupId, 'private_signatures', roleKey));
  if (!snap.exists()) return null;
  const data = snap.data() || {};
  if (data.holderUid && data.holderUid !== sessionUid) return null;

  const targetPath = data.storagePath || buildPrivateSignatureStoragePath(groupId, roleKey, sessionUid);
  const loaded = await loadPdfImageSafe(targetPath);
  if (!loaded) return null;

  return {
    image: loaded,
    holderName: data.holderName || '',
    holderTitle: data.holderTitle || (roleKey === 'president' ? 'Présidence' : 'Trésorerie')
  };
}

/** Envoie une notification interne (+ push) aux titulaires du poste pour les inviter à déposer leur signature. */
export async function inviteRoleHoldersToConfigureSignature({ groupId, roleKey, associationData, senderName = '', t = null }) {
  if (!groupId || !SIGNER_ROLES.includes(roleKey)) return { notifiedCount: 0 };
  const members = await getActiveGroupMembers(groupId);
  const recipientIds = findOfficialSignerCandidateUids(members, roleKey, associationData);
  if (recipientIds.length === 0) return { notifiedCount: 0 };

  const roleLabel = formatSignerRoleLabel(roleKey, t);
  const title = typeof t === 'function'
    ? t('signaturesVault.inviteNotifTitle', { role: roleLabel })
    : `Dépôt de signature officielle (${roleLabel})`;
  const message = typeof t === 'function'
    ? t('signaturesVault.inviteNotifBody', { sender: senderName || 'Le Bureau', role: roleLabel })
    : `${senderName || 'Le Bureau'} vous invite à déposer votre signature officielle (${roleLabel}) dans votre espace privé Mon Profil.`;

  await dispatchBulkInAppAndPushNotification({
    recipientIds,
    groupId,
    type: NOTIFICATION_TYPES.SIGNATURE_INVITE,
    title,
    message,
    targetUrl: '/profil?tab=signatures',
    icon: '✍️'
  });
  return { notifiedCount: recipientIds.length };
}
