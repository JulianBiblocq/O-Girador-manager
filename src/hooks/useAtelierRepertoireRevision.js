/**
 * Hook de révision du Répertoire pour le plateau Défis (<= 135 lignes).
 * Réutilise les morceaux déjà résolus (zéro double écoute Firestore) et met en avant
 * les morceaux programmés à la prochaine répétition de l'Agenda.
 */

import { useState, useEffect, useMemo } from 'react';
import { collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { canonicalizeGroupId } from '../utils/tenantUtils';
import { buildResolutionDictionaries, resolvePieceLiveTechnicalData } from '../utils/repertoireMatcher';
import { extractPieceDisplayTitle } from '../utils/repertoirePreviewHelpers';
import useMestreSignals from './useMestreSignals';

export function useAtelierRepertoireRevision({
  groupId,
  externalRepertoire = [],
  externalPiecesResolved = false,
  externalMestreSignals = null,
  rhythms = [],
  rhythmsJsonData = {}
} = {}) {
  const [internalRepertoire, setInternalRepertoire] = useState([]);
  const [scheduledKeys, setScheduledKeys] = useState(new Set());
  const [nextRehearsalTitle, setNextRehearsalTitle] = useState('');
  const { signals: fetchedSignals } = useMestreSignals(Array.isArray(externalMestreSignals) ? null : groupId);

  useEffect(() => {
    if (externalPiecesResolved || (Array.isArray(externalRepertoire) && externalRepertoire.length > 0)) return undefined;
    const rawGroup = groupId || '';
    const targetGroup = canonicalizeGroupId(rawGroup) || rawGroup;
    if (!targetGroup) return undefined;

    const colRef = collection(db, 'associations', targetGroup, 'repertoire');
    const unsub = onSnapshot(colRef, (snap) => {
      const list = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      setInternalRepertoire(list);
    }, () => {});
    return () => unsub();
  }, [groupId, externalRepertoire, externalPiecesResolved]);

  useEffect(() => {
    if (!groupId) return undefined;
    let isMounted = true;

    const fetchNextRehearsal = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'events'), where('groupId', '==', groupId)));
        const nowIso = new Date().toISOString().slice(0, 10);
        const upcoming = [];
        snap.forEach((d) => {
          const ev = { id: d.id, ...d.data() };
          const dateStr = String(ev.date || ev.startDate || '');
          if (dateStr >= nowIso && !ev.isCancelled && !ev.isArchived) upcoming.push(ev);
        });
        upcoming.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

        const rehearsal = upcoming.find((ev) => {
          const tStr = String(ev.type || '').toLowerCase();
          const titleStr = String(ev.titre || ev.title || '').toLowerCase();
          const hasSetlist = Array.isArray(ev.setlist) && ev.setlist.length > 0;
          return hasSetlist && (tStr.includes('repet') || tStr.includes('rehearsal') || titleStr.includes('répét') || titleStr.includes('ensaio'));
        }) || upcoming.find((ev) => Array.isArray(ev.setlist) && ev.setlist.length > 0);

        if (isMounted && rehearsal) {
          const keys = new Set();
          (rehearsal.setlist || []).forEach((item) => {
            if (item.id) keys.add(String(item.id));
            if (item.pieceId) keys.add(String(item.pieceId));
            if (item.repertoireId) keys.add(String(item.repertoireId));
            if (item.sequenceurId) keys.add(String(item.sequenceurId));
            const label = extractPieceDisplayTitle(item, '').trim().toLowerCase();
            if (label) keys.add(label);
          });
          setScheduledKeys(keys);
          setNextRehearsalTitle(rehearsal.titre || rehearsal.title || '');
        }
      } catch {
        // Ignorer silencieusement hors connexion
      }
    };

    fetchNextRehearsal();
    return () => { isMounted = false; };
  }, [groupId]);

  const seqDicts = useMemo(
    () => (externalPiecesResolved ? null : buildResolutionDictionaries({ catalogRhythms: rhythms })),
    [externalPiecesResolved, rhythms]
  );

  const pieces = useMemo(() => {
    const source = externalPiecesResolved || (Array.isArray(externalRepertoire) && externalRepertoire.length > 0)
      ? externalRepertoire
      : internalRepertoire;

    return (source || [])
      .filter((p) => p && !p.isArchived && !p.archived && p.statutSaison !== 'archive')
      .map((p) => {
        const resolved = externalPiecesResolved ? p : (resolvePieceLiveTechnicalData(p, seqDicts) || p);
        const fallbackParsed = resolved.sequenceurId ? rhythmsJsonData?.[resolved.sequenceurId] : null;
        const fallbackSignals = fallbackParsed?.sinaisDoMestre || fallbackParsed?.metadata?.sinaisDoMestre || [];
        const activeSinaisDoMestre =
          Array.isArray(resolved.activeSinaisDoMestre) && resolved.activeSinaisDoMestre.length > 0
            ? resolved.activeSinaisDoMestre
            : (Array.isArray(fallbackSignals) ? fallbackSignals : []);
        const preset = resolved.preset || (fallbackParsed ? { id: resolved.sequenceurId, parsedData: fallbackParsed } : null);
        const displayTitle = extractPieceDisplayTitle(resolved, '');
        const normTitle = displayTitle.trim().toLowerCase();
        const isScheduled =
          scheduledKeys.has(String(resolved.id)) ||
          (resolved.sequenceurId && scheduledKeys.has(String(resolved.sequenceurId))) ||
          (normTitle && scheduledKeys.has(normTitle));

        return {
          ...resolved,
          preset,
          activeSinaisDoMestre,
          isScheduledNextRehearsal: Boolean(isScheduled)
        };
      })
      .sort((a, b) => {
        if (a.isScheduledNextRehearsal !== b.isScheduledNextRehearsal) {
          return a.isScheduledNextRehearsal ? -1 : 1;
        }
        return extractPieceDisplayTitle(a, '').localeCompare(extractPieceDisplayTitle(b, ''));
      });
  }, [externalRepertoire, externalPiecesResolved, internalRepertoire, scheduledKeys, seqDicts, rhythmsJsonData]);

  return {
    repertoirePieces: pieces,
    scheduledPieces: pieces.filter((p) => p.isScheduledNextRehearsal),
    nextRehearsalTitle,
    mestreSignals: Array.isArray(externalMestreSignals) ? externalMestreSignals : (fetchedSignals || [])
  };
}
