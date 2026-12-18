/**
 * Client de soumission collaborative et d'hydratation par `?threadId=`
 * pour le Studio Social (`StudioSocial.jsx`).
 * Utilise le chemin Storage `documents/{groupId}/forum/studio_canvas_...` compatible `isMemberDeposit`.
 */

import { doc, getDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase';
import { submitStudioValidation } from '../services/commsStudioVitrineService';
import { foldValidationTag } from './studioValidationPolicyUtils';
import {
  resolveFacebookLayout,
  sanitizeFacebookLayout
} from '../components/studio/preview/facebookLayoutCatalog';

/** Exporte et téléverse le visuel Canvas dans `documents/{groupId}/forum/studio_canvas_...png`. */
export async function uploadStudioCanvasForValidation({ canvas, groupId, title = 'publication' }) {
  if (!canvas || !groupId) return '';
  try {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return '';
    const cleanTitle = String(title || 'publication').toLowerCase().replace(/[^a-z0-9]/g, '_');
    const storagePath = `documents/${groupId}/forum/studio_canvas_${cleanTitle}_${Date.now()}.png`;
    const snap = await uploadBytes(ref(storage, storagePath), blob);
    return await getDownloadURL(snap.ref);
  } catch (canvasErr) {
    console.warn('StudioSocial - Image canvas non exportable, repli sur image existante :', canvasErr);
    return '';
  }
}

/** Soumet ou met à jour sans doublon la publication Studio Social via la callable RBAC. */
export async function submitStudioSocialValidation({
  canvas,
  groupId,
  selectedEvent = null,
  mediaList = [],
  publicationText = '',
  currentPostTitle = 'Publication réseaux sociaux',
  existingThreadId = null,
  facebookLayout = null
}) {
  if (!groupId) {
    throw new Error('Association introuvable : impossible de soumettre la publication.');
  }

  const uploadedVisualUrl = await uploadStudioCanvasForValidation({
    canvas,
    groupId,
    title: currentPostTitle
  });
  const mediaUrls = (Array.isArray(mediaList) ? mediaList : [])
    .map((m) => m?.url)
    .filter(Boolean);
  const visuelUrl = uploadedVisualUrl || mediaUrls[0] || selectedEvent?.imageUrl || '';
  const resolvedFacebookLayout = mediaUrls.length >= 2
    ? resolveFacebookLayout(mediaUrls.length, facebookLayout)
    : null;

  return submitStudioValidation({
    groupId,
    eventId: selectedEvent?.id || null,
    titre: currentPostTitle,
    texte: publicationText,
    mediaUrls,
    visuelUrl,
    facebookLayout: resolvedFacebookLayout,
    existingThreadId: existingThreadId || selectedEvent?.publicationValidationThreadId || null
  });
}

/** Recharge le brouillon (texte + photos) d'un sujet Porte-Voix pour retouche dans le Studio Social. */
export async function loadStudioValidationThreadDraft({ threadId, groupId, savedNameFn }) {
  const cleanThreadId = String(threadId || '').trim();
  if (!cleanThreadId) return null;

  const snap = await getDoc(doc(db, 'forum', cleanThreadId));
  if (!snap.exists()) return null;
  const threadData = snap.data() || {};
  if (groupId && threadData.groupId && foldValidationTag(threadData.groupId) !== foldValidationTag(groupId)) {
    return null;
  }

  const vd = threadData.validationData;
  if (!vd || typeof vd !== 'object') return null;

  const rawUrls = Array.isArray(vd.mediaUrls) && vd.mediaUrls.length > 0
    ? vd.mediaUrls.filter(Boolean)
    : (vd.visuelUrl ? [vd.visuelUrl] : []);

  const nameBuilder = typeof savedNameFn === 'function' ? savedNameFn : (idx) => `Photo ${idx}`;
  const restoredMedia = rawUrls.map((url, idx) => ({
    id: `thread_${cleanThreadId}_${idx}`,
    url,
    name: nameBuilder(idx + 1),
    source: 'saved',
    isCover: idx === 0,
    isUploading: false
  }));

  return {
    threadId: snap.id,
    eventId: vd.eventId || null,
    eventTitre: vd.eventTitre || threadData.titre || '',
    texte: vd.texte || '',
    mediaList: restoredMedia,
    facebookLayout: sanitizeFacebookLayout(vd.facebookLayout),
    statut: vd.statut || 'en_attente',
    retoucheMessage: vd.retoucheMessage || ''
  };
}
