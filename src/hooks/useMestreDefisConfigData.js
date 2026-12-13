/**
 * Hook de chargement des données vivantes du pilotage « Pédagogie > Défis » (< 120 lignes utiles).
 * Charge les 3 sources actives scopées par groupId (Répertoire résolu, Toadas, Fiches Culture),
 * les réglages associatifs (enabledModules, quizConfig, qcmGlobalConfig, quizDistractors) et Dançador.
 */
import { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { useSequencerFirestoreData } from './useSequencerFirestoreData';
import { useDancadorSteps, useDancadorChoreographies } from './useDancadorData';
import useMestreSignals from './useMestreSignals';
import { buildResolutionDictionaries, resolvePieceLiveTechnicalData } from '../utils/repertoireMatcher';

const DEFAULT_QCM_GLOBAL = {
  askRythme: true,
  askNacao: true,
  askTraduction: true,
  askLexique: true
};

const DEFAULT_QUIZ_CONFIG = {
  difficulty: 'medium',
  questionCount: 10
};

export function useMestreDefisConfigData({ groupId, isAuthorized }) {
  const [loading, setLoading] = useState(true);
  const [rawRepertoire, setRawRepertoire] = useState([]);
  const [songs, setSongs] = useState([]);
  const [cultureFiches, setCultureFiches] = useState([]);
  const [enabledModules, setEnabledModules] = useState({});
  const [quizConfig, setQuizConfig] = useState(DEFAULT_QUIZ_CONFIG);
  const [qcmGlobalConfig, setQcmGlobalConfig] = useState(DEFAULT_QCM_GLOBAL);
  const [quizDistractors, setQuizDistractors] = useState({});

  const { rhythms: sequencerRhythms } = useSequencerFirestoreData(isAuthorized ? groupId : null);
  const { steps: dancadorSteps } = useDancadorSteps(isAuthorized ? groupId : null);
  const { choreographies: dancadorChoreos } = useDancadorChoreographies(isAuthorized ? groupId : null);
  const { signals: rawSignals } = useMestreSignals(isAuthorized ? groupId : null);

  const mestreSignals = useMemo(
    () => (rawSignals || []).filter((s) => s.name),
    [rawSignals]
  );

  const fetchData = useCallback(async () => {
    const hasAuthUid = Boolean(auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !isAuthorized || !hasAuthUid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [assocSnap, docsSnap, repSnap] = await Promise.all([
        getDoc(doc(db, 'associations', groupId)),
        getDocs(query(collection(db, 'documents'), where('groupId', '==', groupId))),
        getDocs(collection(db, 'associations', groupId, 'repertoire'))
      ]);

      if (assocSnap.exists()) {
        const data = assocSnap.data();
        setEnabledModules(data.enabledModules ? { ...data.enabledModules } : {});
        if (data.quizConfig) setQuizConfig({ ...DEFAULT_QUIZ_CONFIG, ...data.quizConfig });
        if (data.qcmGlobalConfig) setQcmGlobalConfig({ ...DEFAULT_QCM_GLOBAL, ...data.qcmGlobalConfig });
        if (data.quizDistractors) setQuizDistractors(data.quizDistractors);
      }

      const nextSongs = [];
      const nextCulture = [];
      docsSnap.forEach((d) => {
        const data = { id: d.id, ...d.data() };
        if (data.isArchived) return;
        if (data.type === 'song') nextSongs.push(data);
        else if (data.type === 'culture_fiche' || (data.type === 'fiche_pedagogique' && data.categorie?.toLowerCase() === 'culture')) {
          nextCulture.push(data);
        }
      });
      nextSongs.sort((a, b) => (a.titre || '').localeCompare(b.titre || ''));
      nextCulture.sort((a, b) => (a.titre || '').localeCompare(b.titre || ''));
      setSongs(nextSongs);
      setCultureFiches(nextCulture);

      const reps = repSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((p) => !p.isArchived && p.statutSaison !== 'archive')
        .sort((a, b) => (a.titre || '').localeCompare(b.titre || ''));
      setRawRepertoire(reps);
    } catch (err) {
      console.error('[useMestreDefisConfigData] Erreur chargement :', err);
    } finally {
      setLoading(false);
    }
  }, [groupId, isAuthorized]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const repertoirePieces = useMemo(() => {
    const dicts = buildResolutionDictionaries({
      catalogRhythms: sequencerRhythms,
      toadasList: songs,
      cultureDocsList: cultureFiches,
      mestreSignals
    });
    return rawRepertoire.map((piece) => {
      const resolved = resolvePieceLiveTechnicalData(piece, dicts) || piece;
      const preset = resolved.preset || (sequencerRhythms || []).find((r) => r.id === resolved.sequenceurId) || null;
      return { ...resolved, preset, parsedSequencerData: preset?.parsedData || resolved.parsedSequencerData || null };
    });
  }, [rawRepertoire, sequencerRhythms, songs, cultureFiches, mestreSignals]);

  const patchLocalItem = useCallback((sourceType, itemId, updater) => {
    if (sourceType === 'repertoire') setRawRepertoire((prev) => prev.map((it) => (it.id === itemId ? updater(it) : it)));
    else if (sourceType === 'song') setSongs((prev) => prev.map((it) => (it.id === itemId ? updater(it) : it)));
    else setCultureFiches((prev) => prev.map((it) => (it.id === itemId ? updater(it) : it)));
  }, []);

  return {
    loading,
    repertoirePieces,
    songs,
    cultureFiches,
    sequencerRhythms,
    dancadorSteps,
    dancadorChoreos,
    mestreSignals,
    enabledModules,
    setEnabledModules,
    quizConfig,
    setQuizConfig,
    qcmGlobalConfig,
    setQcmGlobalConfig,
    quizDistractors,
    patchLocalItem
  };
}
