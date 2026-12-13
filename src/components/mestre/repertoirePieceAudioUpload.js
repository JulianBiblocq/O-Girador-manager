/**
 * Hook d'upload d'un fichier audio autonome (MP3/WAV) vers Firebase Storage et toast Cordel associé
 * pour `RepertoirePieceModal.jsx` (<= 145 lignes utiles).
 */
import { useState } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../firebase';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';

export { AgendaToastBanner as RepertoirePieceToast };

const MAX_AUDIO_SIZE_BYTES = 25 * 1024 * 1024;

/**
 * Valide la taille puis téléverse un fichier audio autonome vers Storage.
 *
 * @param {File} file - Fichier sélectionné par le Mestre
 * @param {string} groupId - Identifiant de l'association
 * @returns {Promise<{ ok: boolean, url?: string, errorCode?: 'too_large' | 'upload_failed' }>}
 */
export async function uploadRepertoireAudioFile(file, groupId) {
  if (!file) return { ok: false };
  if (file.size > MAX_AUDIO_SIZE_BYTES) {
    return { ok: false, errorCode: 'too_large' };
  }
  try {
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `associations/${groupId}/repertoire/audio_${Date.now()}_${cleanFileName}`;
    const audioRef = ref(storage, storagePath);
    const snapshot = await uploadBytes(audioRef, file);
    const downloadUrl = await getDownloadURL(snapshot.ref);
    return { ok: true, url: downloadUrl };
  } catch (err) {
    console.error('Erreur lors du téléversement audio :', err);
    return { ok: false, errorCode: 'upload_failed' };
  }
}

/**
 * Gère le téléversement audio autonome et le toast Cordel non bloquant dans la modale morceau.
 */
export function useRepertoirePieceAudioUpload({ groupId, setCustomAudioUrl, t }) {
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const { toast, showToast, clearToast } = useAgendaToast();

  const handleAudioFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    const result = await uploadRepertoireAudioFile(file, groupId);
    if (result.ok && result.url) {
      setCustomAudioUrl(result.url);
    } else if (result.errorCode === 'too_large') {
      showToast(t('mestre.repertoire.errAudioTooLarge'), 'error');
    } else if (result.errorCode === 'upload_failed') {
      showToast(t('mestre.repertoire.errUploadAudio'), 'error');
    }
    setUploadingAudio(false);
    e.target.value = '';
  };

  return { uploadingAudio, handleAudioFileUpload, toast, showToast, clearToast };
}
