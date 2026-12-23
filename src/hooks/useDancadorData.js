import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { isBlockedByOnboardingSas } from '../utils/lot6PoleAccessUtils';

/** Vérifie si une écoute Dançador privée peut être ouverte (connecté ou Démo, hors sas d'onboarding). */
function canOpenDancadorListener(groupId, profileData) {
  if (!groupId) return false;
  const hasAuth = Boolean(profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
  if (!hasAuth) return false;
  if (profileData && isBlockedByOnboardingSas(profileData)) return false;
  return true;
}

/**
 * Construit les variantes de casse dédupliquées d'un groupId (`[raw, lower, Capitalized]`)
 * afin de relire les documents historiques (casse mixte) et normalisés (minuscules) sans index composite.
 */
export function buildDancadorGroupCaseVariants(groupId) {
  const raw = typeof groupId === 'string' ? groupId.trim() : '';
  if (!raw) return [];
  const lower = raw.toLowerCase();
  const capitalized = lower.charAt(0).toUpperCase() + lower.slice(1);
  return Array.from(new Set([raw, lower, capitalized]));
}

const isPublishedChoreography = (docItem) => docItem?.isPublished === true;

/**
 * Écoute en temps réel une collection Dançador sur les deux clés `tenantId` et `groupId`
 * (sans index composite), avec fusion dédupliquée par `doc.id`.
 */
function useDualFieldDancadorCollection({
  collectionName,
  groupId,
  profileData = null,
  filterFn = null,
  warnLabel,
  useErrorLog = false,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const canListen = canOpenDancadorListener(groupId, profileData);
  const variantsKey = buildDancadorGroupCaseVariants(groupId).join('|');

  useEffect(() => {
    const variants = variantsKey ? variantsKey.split('|') : [];
    if (!canListen || variants.length === 0) {
      setItems([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    setError(null);
    const docsBySource = {
      tenantId: new Map(),
      groupId: new Map(),
    };
    const resolved = { tenantId: false, groupId: false };
    let isActive = true;

    const emitMerged = () => {
      if (!isActive) return;
      const merged = new Map();
      docsBySource.tenantId.forEach((docItem, id) => merged.set(id, docItem));
      docsBySource.groupId.forEach((docItem, id) => merged.set(id, docItem));
      const allDocs = Array.from(merged.values());
      setItems(filterFn ? allDocs.filter(filterFn) : allDocs);
      if (resolved.tenantId && resolved.groupId) setLoading(false);
    };

    const subscribeField = (fieldName) => {
      const q = query(collection(db, collectionName), where(fieldName, 'in', variants));
      return onSnapshot(
        q,
        (snapshot) => {
          const nextMap = new Map();
          snapshot.docs.forEach((docSnap) => {
            nextMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() });
          });
          docsBySource[fieldName] = nextMap;
          resolved[fieldName] = true;
          emitMerged();
        },
        (err) => {
          if (useErrorLog) {
            console.error(`${warnLabel} (${fieldName}) :`, err);
          } else {
            console.warn(`${warnLabel} (${fieldName}) :`, err?.message || err);
          }
          if (!isActive) return;
          setError(err);
          docsBySource[fieldName] = new Map();
          resolved[fieldName] = true;
          emitMerged();
        }
      );
    };

    const unsubTenant = subscribeField('tenantId');
    const unsubGroup = subscribeField('groupId');

    return () => {
      isActive = false;
      unsubTenant();
      unsubGroup();
    };
  }, [collectionName, variantsKey, canListen, filterFn, warnLabel, useErrorLog]);

  return { items, loading, error };
}

/**
 * Hook pour récupérer le catalogue des pas de danse (`steps`) du groupe courant en temps réel.
 */
export function useDancadorSteps(groupId, profileData = null) {
  const { items: steps, loading, error } = useDualFieldDancadorCollection({
    collectionName: 'steps',
    groupId,
    profileData,
    warnLabel: 'useDancadorSteps - Lecture non disponible pour ce groupe',
  });
  return { steps, loading, error };
}

/**
 * Hook pour récupérer le catalogue des chorégraphies publiées du groupe courant en temps réel.
 */
export function useDancadorChoreographies(groupId, profileData = null) {
  const { items: choreographies, loading, error } = useDualFieldDancadorCollection({
    collectionName: 'choreographies',
    groupId,
    profileData,
    filterFn: isPublishedChoreography,
    warnLabel: 'useDancadorChoreographies - Lecture non disponible pour ce groupe',
  });
  return { choreographies, loading, error };
}

/**
 * Hook pour récupérer le catalogue des dessins de scène (`formations_catalogue`) du groupe courant.
 */
export function useDancadorFormations(groupId, profileData = null) {
  const { items: formations, loading, error } = useDualFieldDancadorCollection({
    collectionName: 'formations_catalogue',
    groupId,
    profileData,
    warnLabel: 'useDancadorFormations - Erreur de lecture',
    useErrorLog: true,
  });
  return { formations, loading, error };
}
