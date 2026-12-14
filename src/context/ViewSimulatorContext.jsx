import React, { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { resolveEffectiveUserTags } from '../utils/tagUtils';

/**
 * Contexte centralisé pour le Simulateur de Vue (Mode Impersonation / Test de vue).
 * Permet aux Super-Admins et Mestres de tester instantanément l'application avec les droits
 * d'un adhérent standard, d'un badge particulier ou d'un membre précis.
 *
 * SÉCURITÉ ABSOLUE : Zéro écriture Firestore (100% mémoire React).
 */
const ViewSimulatorContext = createContext(null);

export function ViewSimulatorProvider({
  children,
  realProfileData: propRealProfileData = null,
  tagsDisponibles: propTagsDisponibles = [],
  groupId: propGroupId = null
}) {
  const [syncedSource, setSyncedSource] = useState({
    realProfileData: null,
    tagsDisponibles: [],
    groupId: null
  });
  const syncSimulatorSource = useCallback((nextSource) => {
    setSyncedSource((prev) => {
      if (
        prev.realProfileData === nextSource.realProfileData &&
        prev.tagsDisponibles === nextSource.tagsDisponibles &&
        prev.groupId === nextSource.groupId
      ) {
        return prev;
      }
      return {
        realProfileData: nextSource.realProfileData ?? null,
        tagsDisponibles: Array.isArray(nextSource.tagsDisponibles) ? nextSource.tagsDisponibles : [],
        groupId: nextSource.groupId ?? null
      };
    });
  }, []);

  const realProfileData = propRealProfileData || syncedSource.realProfileData;
  const tagsDisponibles = (Array.isArray(propTagsDisponibles) && propTagsDisponibles.length > 0)
    ? propTagsDisponibles
    : syncedSource.tagsDisponibles;
  const groupId = propGroupId || syncedSource.groupId;

  // État d'activation du simulateur
  const [isSimulating, setIsSimulating] = useState(false);

  // Cible de simulation : { type: 'standard' | 'tag' | 'user', label: string, role: string, tags: string[], simulatedUser?: object }
  const [simulationTarget, setSimulationTarget] = useState(null);

  // Annuaire des membres du groupe pour la simulation nominative
  const [availableMembers, setAvailableMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const targetGroupId = groupId || realProfileData?.groupId;

  // Chargement réactif des membres actifs du groupe en lecture seule (Cloisonnement strict)
  useEffect(() => {
    const hasAuthSession = Boolean(realProfileData?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!targetGroupId || !hasAuthSession) {
      setAvailableMembers([]);
      setLoadingMembers(false);
      return;
    }

    setLoadingMembers(true);
    const usersRef = collection(db, 'users');
    const groupVariants = Array.from(new Set([
      targetGroupId,
      targetGroupId.toLowerCase()
    ].filter(Boolean)));
    const q = query(usersRef, where('groupId', 'in', groupVariants));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = [];
      const canonicalLower = targetGroupId.toLowerCase();

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const docGroupId = String(data.groupId || '').trim().toLowerCase();
        if (docGroupId !== canonicalLower) {
          return;
        }

        if (data.statutActuel !== 'archived') {
          fetched.push({ id: docSnap.id, ...data });
        }
      });

      // Tri alphabétique par prénom puis nom
      fetched.sort((a, b) => {
        const nameA = `${a.prenom || ''} ${a.nom || ''}`.trim().toLowerCase();
        const nameB = `${b.prenom || ''} ${b.nom || ''}`.trim().toLowerCase();
        return nameA.localeCompare(nameB);
      });

      setAvailableMembers(fetched);
      setLoadingMembers(false);
    }, (err) => {
      console.warn("ViewSimulatorContext - Erreur lecture membres du groupe :", err);
      setAvailableMembers([]);
      setLoadingMembers(false);
    });

    return () => unsubscribe();
  }, [targetGroupId, realProfileData?.uid]);

  /**
   * Calcul du profil utilisateur effectif :
   * - Si isSimulating est false : renvoie le profil réel sans modification.
   * - Si isSimulating est true : génère un profil virtuel isolé avec isSystemAdmin forcé à false.
   */
  const effectiveProfile = useMemo(() => {
    if (!isSimulating || !simulationTarget) {
      return realProfileData;
    }

    // 1. Simulation par adhérent précis (adopte son identité, ses tags et son rôle réel)
    if (simulationTarget.type === 'user' && simulationTarget.simulatedUser) {
      const u = simulationTarget.simulatedUser;
      const targetId = u.id || u.uid || 'simulated-user';
      return {
        ...realProfileData,
        id: targetId,
        uid: targetId,
        prenom: u.prenom || 'Membre',
        nom: u.nom || 'Simulé',
        surnom: u.surnom || '',
        email: u.email || '',
        avatar: u.avatar || u.photoURL || '',
        photoURL: u.photoURL || u.avatar || '',
        role: u.role || 'membre',
        roleOfficiel: u.roleOfficiel || null,
        isMestre: Boolean(u.isMestre) || String(u.role || '').toLowerCase() === 'mestre',
        tags: Array.isArray(u.tags) ? u.tags : [],
        statutActuel: u.statutActuel || 'actif',
        instrumentPrincipal: u.instrumentPrincipal || u.pupitrePrincipal || '',
        pupitrePrincipal: u.pupitrePrincipal || u.instrumentPrincipal || '',
        isSystemAdmin: false, // Sécurité : JAMAIS d'accès admin système en simulation
        isNew: false,
        onboardingCompleted: true,
        isSimulated: true,
        permissions: u.permissions || null
      };
    }

    // 2. Simulation par badge / étiquette spécifique
    if (simulationTarget.type === 'tag') {
      return {
        ...realProfileData,
        id: 'simulated-tag-user',
        uid: 'simulated-tag-user',
        prenom: 'Vue Badge',
        nom: simulationTarget.label || 'Étiquette',
        surnom: '',
        role: simulationTarget.role || 'membre',
        roleOfficiel: null,
        isMestre: false,
        tags: Array.isArray(simulationTarget.tags) ? simulationTarget.tags : [simulationTarget.label],
        statutActuel: 'actif',
        instrumentPrincipal: 'Pupitre simulé',
        isSystemAdmin: false,
        isNew: false,
        onboardingCompleted: true,
        isSimulated: true,
        permissions: null
      };
    }

    // 3. Simulation Adhérent standard (aucun badge, rôle membre de base)
    return {
      ...realProfileData,
      id: 'simulated-standard-user',
      uid: 'simulated-standard-user',
      prenom: 'Adhérent',
      nom: 'Standard',
      surnom: '',
      role: 'membre',
      roleOfficiel: null,
      isMestre: false,
      tags: [],
      statutActuel: 'actif',
      instrumentPrincipal: 'Pupitre',
      isSystemAdmin: false,
      isNew: false,
      onboardingCompleted: true,
      isSimulated: true,
      permissions: null
    };
  }, [isSimulating, simulationTarget, realProfileData]);

  /**
   * Calcul des étiquettes effectives (avec prise en compte des héritages et résolutions de genre)
   */
  const effectiveUserTags = useMemo(() => {
    if (!effectiveProfile) return [];
    const baseTags = [
      ...(Array.isArray(effectiveProfile.tags) ? effectiveProfile.tags : []),
      ...(effectiveProfile.roleOfficiel ? [effectiveProfile.roleOfficiel] : [])
    ];
    return resolveEffectiveUserTags(baseTags, tagsDisponibles);
  }, [effectiveProfile, tagsDisponibles]);

  const startSimulation = useCallback((target) => {
    if (!target) return;
    setSimulationTarget(target);
    setIsSimulating(true);
  }, []);

  const stopSimulation = useCallback(() => {
    setIsSimulating(false);
    setSimulationTarget(null);
  }, []);

  const contextValue = useMemo(() => ({
    isSimulating,
    simulationTarget,
    effectiveProfile,
    effectiveUserTags,
    realProfileData,
    tagsDisponibles,
    availableMembers,
    loadingMembers,
    startSimulation,
    stopSimulation,
    syncSimulatorSource
  }), [
    isSimulating, simulationTarget, effectiveProfile, effectiveUserTags,
    realProfileData, tagsDisponibles, availableMembers, loadingMembers,
    startSimulation, stopSimulation, syncSimulatorSource
  ]);

  return (
    <ViewSimulatorContext.Provider value={contextValue}>
      {children}
    </ViewSimulatorContext.Provider>
  );
}

/**
 * Hook personnalisé pour accéder à l'état du simulateur de vue.
 * Fournit un fallback sécurisé si utilisé en dehors du Provider.
 */
export function useViewSimulator() {
  const ctx = useContext(ViewSimulatorContext);
  if (!ctx) {
    return {
      isSimulating: false,
      simulationTarget: null,
      effectiveProfile: null,
      effectiveUserTags: [],
      realProfileData: null,
      tagsDisponibles: [],
      availableMembers: [],
      loadingMembers: false,
      startSimulation: () => {},
      stopSimulation: () => {},
      syncSimulatorSource: () => {}
    };
  }
  return ctx;
}
