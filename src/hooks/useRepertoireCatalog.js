// Hook partagé du Répertoire (Adhérent & Mestria) centralisant l'écoute Firestore et la résolution vivante.
import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { useSequencerFirestoreData } from './useSequencerFirestoreData';
import { useDancadorChoreographies } from './useDancadorData';
import { useRepertoireVaralDocs } from './useRepertoireVaralDocs';
import { useCantadorToadas } from './useCantadorToadas';
import useMestreSignals from './useMestreSignals';
import { subscribeGroupTrainings } from '../services/aisanceService';
import {
  buildResolutionDictionaries,
  resolvePieceLiveTechnicalData
} from '../utils/repertoireMatcher';
import {
  computeRepertoireSeasonCounts,
  filterRepertoirePieces
} from '../utils/repertoireCatalogFilterUtils';

/**
 * Charge et résout en direct le catalogue du Répertoire d'une association.
 *
 * @param {Object} params - Paramètres du hook
 * @param {string|null} params.groupId - Identifiant de l'association active
 * @param {'member'|'mestre'} [params.mode='member'] - Contexte de vue (filtre saison pour 'member')
 * @param {boolean} [params.onlySeason] - Surcharge explicite du filtre statutSaison === 'saison'
 * @param {string} [params.seasonFilter='all'] - Filtre de saison actif (utilisé en mode 'mestre')
 * @param {string} [params.searchQuery=''] - Requête de recherche textuelle étendue
 * @returns {Object} Morceaux résolus, filtrés, compteurs et catalogues vivants
 */
export function useRepertoireCatalog({
  groupId,
  mode = 'member',
  onlySeason = mode === 'member',
  seasonFilter = 'all',
  searchQuery = ''
} = {}) {
  const [snapshotState, setSnapshotState] = useState({
    groupKey: null,
    rawPieces: [],
    error: null
  });
  const [trainingsState, setTrainingsState] = useState({ groupId: null, items: [] });

  const { rhythms } = useSequencerFirestoreData(groupId);
  const { choreographies } = useDancadorChoreographies(groupId);
  const { toadasList, cultureDocsList } = useRepertoireVaralDocs(groupId);
  const { toadaPacks } = useCantadorToadas(groupId);
  const { signals: mestreSignals } = useMestreSignals(groupId);

  const hasAuthUid = Boolean(auth?.currentUser?.uid) || isDemoMode();
  const currentKey = groupId && hasAuthUid ? `${groupId}::${onlySeason ? 'season' : 'all'}` : null;

  // Écoute temps réel des morceaux du répertoire de l'association
  useEffect(() => {
    if (!groupId || !currentKey || !hasAuthUid) return undefined;

    const colRef = collection(db, 'associations', groupId, 'repertoire');
    return onSnapshot(
      colRef,
      (snap) => {
        const fetched = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (!onlySeason || data.statutSaison === 'saison') {
            fetched.push({ id: docSnap.id, ...data });
          }
        });
        fetched.sort((a, b) => (a.titre || '').localeCompare(b.titre || ''));
        setSnapshotState({ groupKey: currentKey, rawPieces: fetched, error: null });
      },
      (err) => {
        console.error('[useRepertoireCatalog] Erreur de lecture du répertoire :', err);
        setSnapshotState({ groupKey: currentKey, rawPieces: [], error: err });
      }
    );
  }, [groupId, onlySeason, currentKey]);

  // Écoute temps réel des entraînements Sequenciador liés au groupe
  useEffect(() => {
    if (!groupId || !hasAuthUid) return undefined;
    return subscribeGroupTrainings(groupId, (items) => {
      setTrainingsState({ groupId, items });
    });
  }, [groupId, hasAuthUid]);

  const rawPieces = useMemo(
    () => (currentKey && snapshotState.groupKey === currentKey ? snapshotState.rawPieces : []),
    [currentKey, snapshotState]
  );
  const loading = Boolean(currentKey && snapshotState.groupKey !== currentKey);
  const error = currentKey && snapshotState.groupKey === currentKey ? snapshotState.error : null;
  const trainings = useMemo(
    () => (groupId && trainingsState.groupId === groupId ? trainingsState.items : []),
    [groupId, trainingsState]
  );

  const resolutionDicts = useMemo(
    () =>
      buildResolutionDictionaries({
        catalogRhythms: rhythms,
        toadasList,
        cultureDocsList,
        choreographies,
        toadaPacks,
        signalsCatalog: mestreSignals
      }),
    [rhythms, toadasList, cultureDocsList, choreographies, toadaPacks, mestreSignals]
  );

  const pieces = useMemo(
    () => rawPieces.map((piece) => resolvePieceLiveTechnicalData(piece, resolutionDicts)).filter(Boolean),
    [rawPieces, resolutionDicts]
  );

  const seasonCounts = useMemo(
    () => computeRepertoireSeasonCounts(pieces),
    [pieces]
  );

  const filteredPieces = useMemo(
    () => filterRepertoirePieces(pieces, { onlySeason, seasonFilter, searchQuery }),
    [pieces, onlySeason, seasonFilter, searchQuery]
  );

  return {
    pieces,
    filteredPieces,
    loading,
    error,
    seasonCounts,
    trainings,
    rhythms,
    toadasList,
    cultureDocsList,
    choreographies,
    toadaPacks,
    mestreSignals
  };
}
