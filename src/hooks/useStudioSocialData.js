import { useState, useEffect, useMemo, useRef } from 'react';
import { collection, query, where, onSnapshot, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { isPastEvent } from '../utils/dateUtils';
import { DEFAULT_SEASON_START_MONTH, getSeasonFromDate, getCurrentSeason } from '../utils/seasonUtils';
import { DEFAULT_STUDIO_LEXIQUE, DEFAULT_STUDIO_MENTIONS } from '../components/studio/StudioQuickChips';
import {
  filterAndPartitionStudioEvents,
  filterPastEventsBySeason,
  getStudioSeasonOptions,
  extractAssociationStudioConfig,
  collectStudioVaralImages,
  extractEventFacebookLayout,
  hasSelectedStudioEventChanged
} from '../utils/studioSocialEventsUtils';

/**
 * Hook de données temps réel du Studio Social :
 * - Écoutes Firestore protégées (`associations`, `events`, `documents` Varal)
 * - Partition temporelle (`À venir` ASC / `Passés` DESC par saison / `Publication libre`)
 * - Deep-link `eventId` avec bascule automatique sur le mode et la saison correspondants
 * - Synchronisation temps réel non destructive des métadonnées de `selectedEvent`
 */
export function useStudioSocialData({ groupId, user, initialEventId = null, onAutoSelectEvent }) {
  const [rawEvents, setRawEvents] = useState([]);
  const [rawVaralDocs, setRawVaralDocs] = useState([]);
  const [saisonDebutMois, setSaisonDebutMois] = useState(DEFAULT_SEASON_START_MONTH);
  const [assocPermissionsMatrice, setAssocPermissionsMatrice] = useState(null);
  const [assocTagsDisponibles, setAssocTagsDisponibles] = useState([]);
  const [availableSocialTags, setAvailableSocialTags] = useState([]);
  const [studioLexique, setStudioLexique] = useState(DEFAULT_STUDIO_LEXIQUE);
  const [studioMentions, setStudioMentions] = useState(DEFAULT_STUDIO_MENTIONS);
  const [studioEquivalences, setStudioEquivalences] = useState([]);

  const [studioMode, setStudioMode] = useState('upcoming');
  const [selectedSeason, setSelectedSeason] = useState(() => getCurrentSeason(DEFAULT_SEASON_START_MONTH));
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [facebookLayout, setFacebookLayout] = useState(null);

  const lastDeepLinkedIdRef = useRef(null);
  const hasAutoSelectedInitialRef = useRef(false);
  const onAutoSelectRef = useRef(onAutoSelectEvent);
  onAutoSelectRef.current = onAutoSelectEvent;

  // 1. Écoute configuration association (tags, lexique, mentions, saison, RBAC)
  useEffect(() => {
    if (!groupId || (!user?.uid && !isDemoMode())) return;
    const unsubscribe = onSnapshot(doc(db, 'associations', groupId), (docSnap) => {
      if (!docSnap.exists()) return;
      const cfg = extractAssociationStudioConfig(docSnap.data());
      setSaisonDebutMois(cfg.startMonth);
      setSelectedSeason((prev) => (prev === 'all' ? 'all' : getCurrentSeason(cfg.startMonth)));
      setAssocPermissionsMatrice(cfg.permissionsMatrice);
      setAssocTagsDisponibles(cfg.tagsDisponibles);
      setAvailableSocialTags(cfg.availableSocialTags);
      setStudioLexique(cfg.studioLexique);
      setStudioMentions(cfg.studioMentions);
      setStudioEquivalences(cfg.studioEquivalences);
    }, (err) => {
      console.error('StudioSocial - Erreur snapshot association :', err);
    });
    return () => unsubscribe();
  }, [groupId, user?.uid]);

  // 2. Écoute des événements du groupe
  useEffect(() => {
    if (!groupId || (!user?.uid && !isDemoMode())) {
      setRawEvents([]);
      return;
    }
    const q = query(collection(db, 'events'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snap) => {
      const fetched = [];
      snap.forEach((docSnap) => fetched.push({ id: docSnap.id, ...docSnap.data() }));
      setRawEvents(fetched);
    }, (err) => {
      console.error('StudioSocial - Erreur snapshot événements :', err);
    });
    return () => unsubscribe();
  }, [groupId, user?.uid]);

  // 3. Écoute des documents Varal du groupe
  useEffect(() => {
    if (!groupId || (!user?.uid && !isDemoMode())) {
      setRawVaralDocs([]);
      return;
    }
    const q = query(collection(db, 'documents'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snap) => {
      const docs = [];
      snap.forEach((docSnap) => docs.push({ id: docSnap.id, ...docSnap.data() }));
      setRawVaralDocs(docs);
    }, (err) => {
      console.error('StudioSocial - Erreur snapshot images varal :', err);
    });
    return () => unsubscribe();
  }, [groupId, user?.uid]);

  const { eligibleEvents, upcomingEvents, pastEvents } = useMemo(
    () => filterAndPartitionStudioEvents(rawEvents),
    [rawEvents]
  );

  const varalImages = useMemo(
    () => collectStudioVaralImages(rawVaralDocs, eligibleEvents),
    [rawVaralDocs, eligibleEvents]
  );

  const { currentSeason, previousSeason, seasonOptions } = useMemo(
    () => getStudioSeasonOptions(pastEvents, saisonDebutMois),
    [pastEvents, saisonDebutMois]
  );

  const pastEventsForSeason = useMemo(
    () => filterPastEventsBySeason(pastEvents, selectedSeason, saisonDebutMois),
    [pastEvents, selectedSeason, saisonDebutMois]
  );

  const filteredEvents = studioMode === 'past' ? pastEventsForSeason : studioMode === 'upcoming' ? upcomingEvents : [];

  // 4. Deep-link initial depuis l'Agenda (`initialEventId` ou `?eventId=...`)
  useEffect(() => {
    if (eligibleEvents.length === 0) return;
    const urlEventId = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('eventId') : null;
    const targetId = initialEventId || urlEventId;
    if (!targetId || lastDeepLinkedIdRef.current === targetId) return;

    const matched = eligibleEvents.find((ev) => ev.id === targetId);
    if (!matched) return;

    lastDeepLinkedIdRef.current = targetId;
    hasAutoSelectedInitialRef.current = true;
    if (isPastEvent(matched)) {
      setStudioMode('past');
      setSelectedSeason(getSeasonFromDate(matched.dateDebut || matched.date || matched.dateFin, saisonDebutMois));
    } else {
      setStudioMode('upcoming');
    }
    setSelectedEvent(matched);
    setFacebookLayout(extractEventFacebookLayout(matched));
    if (onAutoSelectRef.current) onAutoSelectRef.current(matched);
  }, [eligibleEvents, initialEventId, saisonDebutMois]);

  // 4b. Pré-sélection initiale du 1er événement à venir (sans bloquer le passage en Publication libre)
  useEffect(() => {
    if (hasAutoSelectedInitialRef.current || studioMode !== 'upcoming' || selectedEvent || upcomingEvents.length === 0) return;
    const sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    if (initialEventId || sp?.get('eventId') || sp?.get('threadId')) {
      hasAutoSelectedInitialRef.current = true;
      return;
    }
    hasAutoSelectedInitialRef.current = true;
    setSelectedEvent(upcomingEvents[0]);
    setFacebookLayout(extractEventFacebookLayout(upcomingEvents[0]));
    if (onAutoSelectRef.current) onAutoSelectRef.current(upcomingEvents[0]);
  }, [upcomingEvents, studioMode, selectedEvent, initialEventId]);

  // 5. Synchronisation temps réel non destructive des métadonnées de `selectedEvent`
  useEffect(() => {
    if (!selectedEvent?.id || eligibleEvents.length === 0) return;
    const fresh = eligibleEvents.find((ev) => ev.id === selectedEvent.id);
    if (fresh && hasSelectedStudioEventChanged(fresh, selectedEvent)) {
      setSelectedEvent(fresh);
    }
  }, [eligibleEvents, selectedEvent]);

  return {
    eligibleEvents, upcomingEvents, pastEvents, filteredEvents,
    studioMode, setStudioMode,
    selectedSeason, setSelectedSeason, currentSeason, previousSeason, seasonOptions,
    selectedEvent, setSelectedEvent,
    facebookLayout, setFacebookLayout,
    varalImages, assocPermissionsMatrice, assocTagsDisponibles,
    availableSocialTags, studioLexique, setStudioLexique,
    studioMentions, setStudioMentions, studioEquivalences
  };
}
