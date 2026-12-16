import { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { resolvePupitreDisplayName } from '../../utils/trombinoscopeMultiUniverseHelper';
import { useTenantContext } from '../../context/TenantContext';
import { useViewSimulator } from '../../context/ViewSimulatorContext';
import useGroupContext from '../../hooks/useGroupContext';
import {
  resolveAssociationGroupId,
  getAssociationGroupVariants,
  matchesAssociationTenant
} from '../../hooks/useAssociationMembers';
import { isMemberCaOrBureau } from '../../utils/memberUtils';
import {
  fetchAssociationTrombiConfig,
  buildSanitizedTrombiMember,
  buildSingleMemberFallback,
  buildAvailableFilterTags
} from './trombinoscopeDataHelper';

/**
 * Hook métier du Trombinoscope : résout l'identité effective (Simulateur de vue inclus),
 * charge la configuration d'association et écoute en temps réel les adhérents du tenant.
 */
export function useTrombinoscopeMembers({ user, profileData, propGroupId, universeId, majoriteFeminine, t }) {
  const tenantCtx = useTenantContext();
  const groupCtx = useGroupContext(profileData);
  const { effectiveProfile, isSimulating } = useViewSimulator();

  const resolvedProfile = (isSimulating && effectiveProfile) ? effectiveProfile : profileData;
  const effectiveUid = isSimulating
    ? (effectiveProfile?.uid || effectiveProfile?.id || null)
    : (profileData?.uid || profileData?.id || user?.uid || null);
  const rawEffectivePhotoURL = isSimulating
    ? (effectiveProfile?.noTrombiPhoto === true ? null : (effectiveProfile?.photoURL || effectiveProfile?.avatar || null))
    : (profileData?.noTrombiPhoto === true
        ? null
        : profileData?.photoURL !== undefined
          ? (profileData.photoURL || null)
          : (user?.photoURL || null));

  const effectiveUser = useMemo(() => {
    if (!effectiveUid) return null;
    return {
      ...(isSimulating ? {} : (user || {})),
      uid: effectiveUid,
      id: effectiveUid,
      email: isSimulating ? (effectiveProfile?.email || '') : (user?.email || profileData?.email || ''),
      photoURL: rawEffectivePhotoURL
    };
  }, [effectiveUid, isSimulating, user, effectiveProfile?.email, profileData?.email, rawEffectivePhotoURL]);

  const currentGroupId = useMemo(() => resolveAssociationGroupId({
    propGroupId,
    profileData: resolvedProfile,
    tenantGroupId: tenantCtx?.groupId,
    storedGroupId: groupCtx?.groupId
  }), [propGroupId, resolvedProfile, tenantCtx?.groupId, groupCtx?.groupId]);

  const [members, setMembers] = useState([]);
  const [assocConfig, setAssocConfig] = useState({
    tagsDisponibles: [],
    instrumentsDisponibles: [],
    linkedInstruments: [],
    fieldsConfig: null,
    permissionsMatrice: null
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const isViewerAdmin = (!isSimulating && resolvedProfile?.isSystemAdmin === true) ||
    ['mestre', 'super-admin'].includes(String(resolvedProfile?.role || '').toLowerCase());
  const canSeePushStatus = isViewerAdmin || isMemberCaOrBureau(resolvedProfile);

  const getPupitreName = useCallback(
    (inst) => resolvePupitreDisplayName(inst, {
      linkedInstruments: assocConfig.linkedInstruments,
      universeId,
      instrumentsDisponibles: assocConfig.instrumentsDisponibles
    }),
    [assocConfig.linkedInstruments, universeId, assocConfig.instrumentsDisponibles]
  );

  // Chargement de la configuration de l'association
  useEffect(() => {
    const hasAuthUid = Boolean(effectiveUid || user?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!currentGroupId || !hasAuthUid) {
      setAssocConfig({
        tagsDisponibles: [],
        instrumentsDisponibles: [],
        linkedInstruments: [],
        fieldsConfig: null,
        permissionsMatrice: null
      });
      return;
    }
    fetchAssociationTrombiConfig(currentGroupId)
      .then((cfg) => {
        if (cfg) setAssocConfig(cfg);
      })
      .catch((err) => console.error('Trombinoscope - Erreur chargement config association :', err));
  }, [currentGroupId, effectiveUid, user?.uid]);

  // Souscription temps réel aux adhérents du groupe actif
  useEffect(() => {
    const hasAuthUid = Boolean(effectiveUid || user?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!currentGroupId || !hasAuthUid) {
      setMembers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const q = query(collection(db, 'users'), where('groupId', 'in', getAssociationGroupVariants(currentGroupId)));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const fetchedMembers = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (!matchesAssociationTenant(data, currentGroupId, docSnap.id)) return;
        fetchedMembers.push(buildSanitizedTrombiMember(docSnap.id, data, { isViewerAdmin, effectiveUid, effectivePhotoURL: rawEffectivePhotoURL }));
      });
      const belongsToGroup = String(resolvedProfile?.groupId || '').trim().toLowerCase() === currentGroupId.toLowerCase();
      if (fetchedMembers.length === 0 && belongsToGroup && effectiveUid) {
        fetchedMembers.push(buildSingleMemberFallback({ effectiveUid, resolvedProfile, effectiveUser, effectivePhotoURL: rawEffectivePhotoURL, t }));
      }
      setMembers(fetchedMembers);
      setLoading(false);
    }, (err) => {
      console.error('Trombinoscope - Erreur Firestore :', err);
      setError(t('trombinoscope.error'));
      setMembers([]);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [currentGroupId, effectiveUid, rawEffectivePhotoURL, effectiveUser, resolvedProfile, user?.uid, isViewerAdmin, t]);

  const currentMemberDoc = useMemo(
    () => members.find((m) => m.id === effectiveUid) || null,
    [members, effectiveUid]
  );
  const effectivePhotoURL = currentMemberDoc ? (currentMemberDoc.photoURL || null) : rawEffectivePhotoURL;
  const effectiveNoTrombiPhoto = Boolean(
    currentMemberDoc ? currentMemberDoc.noTrombiPhoto : resolvedProfile?.noTrombiPhoto
  );

  const availableFilterTags = useMemo(
    () => buildAvailableFilterTags(assocConfig.tagsDisponibles, majoriteFeminine, t),
    [assocConfig.tagsDisponibles, majoriteFeminine, t]
  );

  return {
    currentGroupId,
    members,
    setMembers,
    tagsDisponibles: assocConfig.tagsDisponibles,
    instrumentsDisponibles: assocConfig.instrumentsDisponibles,
    linkedInstruments: assocConfig.linkedInstruments,
    fieldsConfig: assocConfig.fieldsConfig,
    permissionsMatrice: assocConfig.permissionsMatrice,
    loading,
    error,
    isSimulating,
    resolvedProfile,
    effectiveUid,
    effectivePhotoURL,
    effectiveNoTrombiPhoto,
    effectiveUser,
    isViewerAdmin,
    canSeePushStatus,
    getPupitreName,
    availableFilterTags
  };
}
