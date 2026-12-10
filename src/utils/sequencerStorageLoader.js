/**
 * Chargement des fichiers physiques Sequenciador (.json et pistes audio)
 * stockés dans Firebase Storage sous `documents/${groupId}/sequencer`.
 */
import { ref, listAll, getDownloadURL } from 'firebase/storage';
import { storage } from '../firebase';

const AUDIO_FILE_RE = /\.(mp3|wav|ogg|m4a|aac)$/i;
const JSON_FILE_RE = /\.json$/i;
const STRIP_EXT_RE = /\.(json|mp3|wav|ogg|m4a|aac)$/i;

/**
 * Liste les fichiers physiques Sequenciador dans Firebase Storage pour une association
 * (identifiant brut et identifiant canonique) et fusionne les entrées absentes de `itemsMap`.
 *
 * @param {Object} params
 * @param {string} params.groupId - Identifiant brut du groupe
 * @param {string} params.canonicalGroup - Identifiant canonique du groupe
 * @param {Map} params.itemsMap - Dictionnaire partagé des séquences déjà indexées
 * @returns {Promise<void>}
 */
export async function loadSequencerStorageFiles({ groupId, canonicalGroup, itemsMap }) {
  const candidatePaths = [
    `documents/${groupId}/sequencer`,
    canonicalGroup && canonicalGroup !== groupId ? `documents/${canonicalGroup}/sequencer` : null
  ].filter(Boolean);

  for (const storagePath of candidatePaths) {
    try {
      const folderRef = ref(storage, storagePath);
      const res = await listAll(folderRef);
      for (const itemRef of res.items) {
        try {
          const url = await getDownloadURL(itemRef);
          const rawName = itemRef.name;
          const cleanName = rawName.replace(/^\d+_/, '').replace(STRIP_EXT_RE, '');
          const isAudio = AUDIO_FILE_RE.test(rawName);
          const isJson = JSON_FILE_RE.test(rawName);

          if (!itemsMap.has(rawName)) {
            itemsMap.set(rawName, {
              id: rawName,
              _collection: 'storage',
              source: 'storage',
              isJson,
              isAudio,
              titre: cleanName,
              displayTitle: cleanName,
              jsonUrl: url,
              fileName: rawName,
              audioUrl: isAudio ? url : null
            });
          }
        } catch {
          // Ignorer les fichiers dont l'URL de téléchargement est inaccessible
        }
      }
    } catch {
      // Dossier Storage inexistant ou vide pour cette association
    }
  }
}
