// Hook de progression adhérent dans le Répertoire : aisance paliers, confort canonique et demandes de révision.
import { useState, useEffect, useCallback, useMemo } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { isBlockedByOnboardingSas } from '../utils/mestriaPedagogyAccessUtils';
import { memberRequestRevision } from '../services/mestriaPedagogyService';
import { subscribeUserAisance } from '../services/aisanceService';
import { savePieceComfortAndVocal } from '../utils/aisanceAutoSync';
import { normalizeComfortLevel } from '../utils/repertoirePupitreUtils';

/**
 * Synchronise en temps réel le confort (clés canoniques + rétrocompatibilité numérique 1..4),
 * les demandes de révision et l'avancement des paliers d'entraînement d'un adhérent.
 *
 * @param {string|null} userId - Identifiant de l'adhérent connecté
 * @param {string|null} groupId - Identifiant de l'association active
 * @param {Object|null} [profileData=null] - Profil pour blocage sas d'onboarding
 * @returns {Object} États et actions de mise à jour Firestore
 */
export function useMemberRepertoireProgress(userId, groupId, profileData = null) {
  const [parcoursState, setParcoursState] = useState({
    key: null,
    revisionsDemandees: {},
    piecesProgress: {}
  });
  const [aisanceState, setAisanceState] = useState({ userId: null, map: {} });
  const isSasBlocked = Boolean(profileData) && isBlockedByOnboardingSas(profileData);
  const hasAuthUid = Boolean(userId || auth?.currentUser?.uid) || isDemoMode();

  const parcoursKey = userId && groupId ? `${userId}::${groupId}` : null;

  // Écoute des paliers d'aisance Speed Trainer de l'adhérent
  useEffect(() => {
    if (!userId || !hasAuthUid || isSasBlocked) return undefined;
    return subscribeUserAisance(userId, (map) => {
      setAisanceState({ userId, map });
    });
  }, [userId, hasAuthUid, isSasBlocked]);

  // Écoute unifiée du confort (piecesProgress + evaluations historiques) et des demandes de révision
  useEffect(() => {
    if (!userId || !groupId || !parcoursKey || !hasAuthUid || isSasBlocked) return undefined;

    const parcoursRef = doc(db, 'users', userId, 'parcours', groupId);
    return onSnapshot(
      parcoursRef,
      (snap) => {
        const data = snap.exists() ? snap.data() : {};
        const rawProgress = data.piecesProgress || {};
        const rawEvals = data.evaluations || {};
        const mergedProgress = {};
        const allIds = new Set([...Object.keys(rawProgress), ...Object.keys(rawEvals)]);

        allIds.forEach((id) => {
          const entry = rawProgress[id] || {};
          const rawComfort = entry.confort !== undefined ? entry.confort : rawEvals[id];
          mergedProgress[id] = {
            ...entry,
            confort: normalizeComfortLevel(rawComfort)
          };
        });

        setParcoursState({
          key: parcoursKey,
          revisionsDemandees: data.revisionsDemandees || {},
          piecesProgress: mergedProgress
        });
      },
      () => {}
    );
  }, [userId, groupId, parcoursKey]);

  const revisionsDemandees = useMemo(
    () => (parcoursKey && parcoursState.key === parcoursKey ? parcoursState.revisionsDemandees : {}),
    [parcoursKey, parcoursState]
  );

  const piecesProgress = useMemo(
    () => (parcoursKey && parcoursState.key === parcoursKey ? parcoursState.piecesProgress : {}),
    [parcoursKey, parcoursState]
  );

  const aisanceMap = useMemo(
    () => (userId && aisanceState.userId === userId ? aisanceState.map : {}),
    [userId, aisanceState]
  );

  // Bascule d'une demande de révision au Mestre (bloquée en sas, routée via manageMestriaPedagogy)
  const handleToggleRevision = useCallback(
    async (pieceId) => {
      if (!userId || !groupId || !pieceId || !parcoursKey || isSasBlocked) return;
      const nextVal = !revisionsDemandees[pieceId];
      setParcoursState((prev) => ({
        key: parcoursKey,
        piecesProgress: prev.key === parcoursKey ? prev.piecesProgress : {},
        revisionsDemandees: {
          ...(prev.key === parcoursKey ? prev.revisionsDemandees : {}),
          [pieceId]: nextVal
        }
      }));
      await memberRequestRevision({ groupId, pieceId, requested: nextVal });
    },
    [userId, groupId, parcoursKey, revisionsDemandees, isSasBlocked]
  );

  // Enregistrement du confort en clé canonique ('decouverte' | 'pratique' | 'alaise' | 'referent' | null)
  const handleSetComfortLevel = useCallback(
    async (pieceId, canonicalLevel) => {
      if (!parcoursKey || isSasBlocked) return;
      const normalized = normalizeComfortLevel(canonicalLevel);
      setParcoursState((prev) => {
        const currentProgress = prev.key === parcoursKey ? prev.piecesProgress : {};
        return {
          key: parcoursKey,
          revisionsDemandees: prev.key === parcoursKey ? prev.revisionsDemandees : {},
          piecesProgress: {
            ...currentProgress,
            [pieceId]: { ...(currentProgress[pieceId] || {}), confort: normalized }
          }
        };
      });
      await savePieceComfortAndVocal({
        db,
        userId,
        groupId,
        pieceId,
        confort: normalized
      });
    },
    [userId, groupId, parcoursKey]
  );

  return {
    revisionsDemandees,
    piecesProgress,
    aisanceMap,
    handleToggleRevision,
    handleSetComfortLevel
  };
}
