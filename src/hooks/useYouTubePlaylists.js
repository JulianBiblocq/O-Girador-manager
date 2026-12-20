import { useState, useEffect, useContext } from 'react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { TenantContext } from '../context/TenantContext';
import { isDemoMode } from '../demo/demoManager';

/**
 * Hook réactif pour charger les playlists YouTube configurées pour l'association.
 * Peut effectuer en mode opt-in (`includeCredentials: true`) une lecture silencieuse
 * de la clé YouTube dans `private_settings/credentials` hors Mode Démo.
 *
 * @param {string|null} customGroupId - Identifiant optionnel d'association
 * @param {{ includeCredentials?: boolean }} [options] - Options de lecture opt-in
 * @returns {{ playlists: Array<{ id: string, label: string, playlistId: string }>, apiKey: string, loading: boolean }}
 */
export function useYouTubePlaylists(customGroupId = null, options = { includeCredentials: false }) {
  const tenantCtx = useContext(TenantContext);
  const contextGroupId = tenantCtx?.groupId || null;
  const includeCredentials = Boolean(options?.includeCredentials);

  const effectiveGroupId = customGroupId || contextGroupId;
  const [playlists, setPlaylists] = useState([]);
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!effectiveGroupId) {
      setPlaylists([]);
      setApiKey('');
      setLoading(false);
      return undefined;
    }

    let isMounted = true;

    const readPrivateApiKey = async () => {
      if (!includeCredentials || isDemoMode()) return;
      try {
        const credRef = doc(db, 'associations', effectiveGroupId, 'private_settings', 'credentials');
        const credSnap = await getDoc(credRef);
        if (!isMounted || !credSnap.exists()) return;
        const privateKey = (credSnap.data()?.youtubeApiKey || '').trim();
        if (privateKey) {
          setApiKey(privateKey);
        }
      } catch {
        // Repli silencieux si le profil délégué n'a pas accès aux secrets privés
      }
    };

    const docRef = doc(db, 'associations', effectiveGroupId);
    const unsubscribe = onSnapshot(
      docRef,
      (snapshot) => {
        if (!isMounted) return;
        if (snapshot.exists()) {
          const data = snapshot.data();
          const list = Array.isArray(data.youtubePlaylists) ? data.youtubePlaylists : [];
          const publicKey = (data.youtubeApiKey || '').trim();
          setPlaylists(list);
          if (publicKey) {
            setApiKey(publicKey);
          } else {
            setApiKey('');
            readPrivateApiKey();
          }
        } else {
          setPlaylists([]);
          setApiKey('');
        }
        setLoading(false);
      },
      (error) => {
        console.warn('useYouTubePlaylists - Erreur de lecture des playlists :', error);
        if (isMounted) setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [effectiveGroupId, includeCredentials]);

  return { playlists, apiKey, loading };
}
