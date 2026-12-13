import { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, doc, getDoc, onSnapshot, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import {
  calculateCommissionProgress,
  calculateGlobalCommissionStats,
  prepareCommissionData,
  NEXT_JALON_STATUS
} from '../components/event-details/commissions/commissionUtils';
import { notifyBudgetApprovalRequest, notifyBudgetVerdict } from '../utils/commissionNotificationService';
import { syncCommissionToVaral } from '../utils/commissionVaralAdapter';
import { getOrCreateCommissionForumThread } from '../utils/commissionForumAdapter';
import { syncEventPublicCommissionShifts } from '../services/publicCommissionShiftsSync';
import { useTranslation } from '../components/LanguageContext';

/** Hook gérant la sous-collection `events/{eventId}/commissions/{commissionId}` et son miroir public. */
export function useEventCommissions(eventId, eventData = null, user = null) {
  const { t, locale } = useTranslation();
  const [commissions, setCommissions] = useState([]);
  const [loading, setLoading] = useState(Boolean(eventId));
  const [error, setError] = useState(null);
  const hasAuthOrDemo = () => Boolean(user?.uid || auth?.currentUser?.uid) || isDemoMode();

  // 1. Abonnement temps réel à la sous-collection (protégé par garde auth/démo)
  useEffect(() => {
    if (!eventId || !hasAuthOrDemo()) {
      setCommissions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const commissionsRef = collection(db, 'events', eventId, 'commissions');
    const unsubscribe = onSnapshot(commissionsRef, (snapshot) => {
      const items = [];
      snapshot.forEach((d) => items.push({ id: d.id, ...d.data() }));
      setCommissions(items);
      setLoading(false);
      setError(null);
    }, (err) => {
      console.error('Erreur écoute commissions événement:', err);
      setError(err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [eventId, user?.uid]);

  // 2. Progression & statistiques mémoïsées
  const getCommissionProgress = useCallback((comm) => calculateCommissionProgress(comm), []);
  const stats = useMemo(() => calculateGlobalCommissionStats(commissions), [commissions]);

  // 3. Méthodes CRUD multi-tenant (`groupId` obligatoire) + miroir public `publicCommissionShifts`
  const addCommission = useCallback(async (targetEventId, commissionData) => {
    if (!hasAuthOrDemo()) throw new Error('COMMISSION_AUTH_REQUIRED');
    const eid = targetEventId || eventId;
    const effectiveGroupId = String(commissionData?.groupId || eventData?.groupId || '').trim();
    if (!eid) throw new Error(t('eventCommissionsUi.errMissingEventId'));
    if (!effectiveGroupId) throw new Error('COMMISSION_GROUP_ID_REQUIRED');
    const payload = prepareCommissionData(commissionData, effectiveGroupId, t);
    const docRef = await addDoc(collection(db, 'events', eid, 'commissions'), payload);
    await syncEventPublicCommissionShifts(eid);
    return docRef.id;
  }, [eventId, eventData?.groupId, user?.uid]);

  const updateCommission = useCallback(async (targetEventId, commissionId, partialData) => {
    if (!hasAuthOrDemo()) throw new Error('COMMISSION_AUTH_REQUIRED');
    const eid = targetEventId || eventId;
    const effectiveGroupId = String(partialData?.groupId || eventData?.groupId || '').trim();
    if (!eid || !commissionId) throw new Error(t('eventCommissionsUi.errMissingIds'));
    if (!effectiveGroupId) throw new Error('COMMISSION_GROUP_ID_REQUIRED');
    await updateDoc(doc(db, 'events', eid, 'commissions', commissionId), {
      ...partialData,
      groupId: effectiveGroupId,
      derniereModif: new Date().toISOString()
    });
    await syncEventPublicCommissionShifts(eid);
  }, [eventId, eventData?.groupId, user?.uid]);

  const deleteCommission = useCallback(async (targetEventId, commissionId) => {
    if (!hasAuthOrDemo()) throw new Error('COMMISSION_AUTH_REQUIRED');
    const eid = targetEventId || eventId;
    if (!eid || !commissionId) throw new Error(t('eventCommissionsUi.errMissingIds'));
    await deleteDoc(doc(db, 'events', eid, 'commissions', commissionId));
    await syncEventPublicCommissionShifts(eid);
  }, [eventId, user?.uid]);

  const toggleJalonStatus = useCallback(async (targetEventId, commissionId, jalonId) => {
    const eid = targetEventId || eventId;
    const comm = commissions.find((c) => c.id === commissionId);
    if (!eid || !comm) return;
    const updatedJalons = (comm.jalons || []).map((j) => (j.id === jalonId ? { ...j, status: NEXT_JALON_STATUS[j.status] || 'a_faire' } : j));
    await updateCommission(eid, commissionId, { jalons: updatedJalons });
  }, [eventId, commissions, updateCommission]);

  const submitBudgetForApproval = useCallback(async (targetEventId, commissionId, montantDemande, meta = {}) => {
    const eid = targetEventId || eventId;
    const comm = commissions.find((c) => c.id === commissionId);
    if (!eid || !comm) return;
    const updatedBudget = { ...(comm.budget || {}), demande: Number(montantDemande) || 0, statusArbitrage: 'en_attente' };
    await updateCommission(eid, commissionId, { budget: updatedBudget });

    const effGroupId = meta.groupId || eventData?.groupId;
    const effEventTitle = meta.eventTitle || eventData?.titre || eventData?.title || t('eventCommissionsUi.eventFallback');
    if (effGroupId) {
      notifyBudgetApprovalRequest({
        eventId: eid,
        eventTitle: effEventTitle,
        commission: { ...comm, budget: updatedBudget },
        montantDemande,
        groupId: effGroupId,
        currency: meta.currency || eventData?.currency || eventData?.devise || 'EUR',
        locale
      }).catch((e) => console.warn('Notification arbitrage :', e));
    }
  }, [eventId, commissions, updateCommission, eventData]);

  const arbitrateBudget = useCallback(async (targetEventId, commissionId, { alloue, approuve, motifRefus = '', groupId, currency }) => {
    const eid = targetEventId || eventId;
    const comm = commissions.find((c) => c.id === commissionId);
    if (!eid || !comm) return;
    const updatedBudget = { ...(comm.budget || {}), alloue: Number(alloue) || 0, statusArbitrage: approuve ? 'valide' : 'rejete', motifRefus: motifRefus || '' };
    await updateCommission(eid, commissionId, { budget: updatedBudget });

    const effGroupId = groupId || eventData?.groupId;
    if (effGroupId) {
      notifyBudgetVerdict({
        eventId: eid,
        commission: { ...comm, budget: updatedBudget },
        alloue,
        approuve,
        motifRefus,
        groupId: effGroupId,
        currency: currency || eventData?.currency || eventData?.devise || 'EUR',
        locale
      }).catch((e) => console.warn('Notification verdict :', e));
    }
  }, [eventId, commissions, updateCommission, eventData, locale]);

  // 4. Action de publication d'une commission sur le Varal (Passerelle Commissions ➔ Varal)
  const publishCommissionToVaral = useCallback(async (targetEventId, commissionId, options = {}) => {
    let eid = typeof targetEventId === 'string' && typeof commissionId === 'string' ? targetEventId : eventId;
    let cid = typeof targetEventId === 'string' && typeof commissionId === 'string' ? commissionId : targetEventId;
    let opts = typeof commissionId === 'object' && commissionId !== null ? commissionId : options;
    if (!eid || !cid) throw new Error(t('eventCommissionsUi.errVaralMissingIds'));

    let comm = commissions.find((c) => c.id === cid);
    if (!comm) {
      const snap = await getDoc(doc(db, 'events', eid, 'commissions', cid));
      if (snap.exists()) comm = { id: snap.id, ...snap.data() };
    }
    if (!comm) throw new Error(t('eventCommissionsUi.errCommissionNotFound', { id: cid }));

    let ev = eventData;
    if (!ev || !ev.id) {
      const evSnap = await getDoc(doc(db, 'events', eid));
      ev = evSnap.exists() ? { id: evSnap.id, ...evSnap.data() } : { id: eid, titre: t('eventCommissionsUi.eventFallback') };
    }

    const effGroupId = String(opts.groupId || ev?.groupId || comm?.groupId || '').trim();
    if (!effGroupId) throw new Error(t('eventCommissionsUi.errVaralMissingGroupId'));
    return await syncCommissionToVaral({ event: ev, commission: comm, referentsNames: opts.referentsNames || [], usersMap: opts.usersMap || {}, groupId: effGroupId });
  }, [eventId, eventData, commissions]);

  // 5. Câblage Porte-Voix (Passerelle Commissions ➔ Forum)
  const openOrCreateCommissionThread = useCallback(async (arg1, arg2, arg3, arg4 = {}) => {
    // Rejet strict de tout événement synthétique DOM ou React (anti RangeError: Maximum call stack size)
    const isDom = (o) => Boolean(o && (o.nativeEvent || o.target || o.currentTarget || typeof o.preventDefault === 'function'));
    if (isDom(arg1)) {
      console.warn("Événement DOM intercepté et ignoré dans openOrCreateCommissionThread");
      return null;
    }

    let targetEid = eventId;
    let targetComm = null;
    let targetTitle = null;
    let opts = {};

    if (arg1 && typeof arg1 === 'object' && !isDom(arg1)) {
      targetComm = arg1;
      targetTitle = typeof arg2 === 'string' ? arg2 : null;
      opts = (arg3 && typeof arg3 === 'object' && !isDom(arg3)) ? arg3 : (arg2 && typeof arg2 === 'object' && !isDom(arg2) ? arg2 : {});
      targetEid = targetComm.eventId || eventId;
    } else if (typeof arg1 === 'string') {
      targetEid = arg1;
      if (arg2 && typeof arg2 === 'object' && !isDom(arg2)) {
        targetComm = arg2;
      } else if (typeof arg2 === 'string') {
        targetComm = commissions.find((c) => c.id === arg2);
      }
      targetTitle = typeof arg3 === 'string' ? arg3 : null;
      opts = (arg4 && typeof arg4 === 'object' && !isDom(arg4)) ? arg4 : {};
    }

    if (!targetComm || isDom(targetComm)) {
      console.warn("Objet commission invalide ou événement DOM intercepté");
      return null;
    }

    const cleanEid = String(targetEid || targetComm.eventId || eventId || '').trim();
    const cleanTitle = String(targetTitle || eventData?.titre || eventData?.title || t('eventCommissionsUi.eventFallback')).trim();
    const cleanGroupId = String(opts.groupId || eventData?.groupId || targetComm.groupId || '').trim();
    const channelId = String(opts.channelId || eventData?.forumChannelId || '').trim();

    const threadId = await getOrCreateCommissionForumThread({
      eventId: cleanEid, commission: targetComm, eventTitle: cleanTitle,
      userProfile: opts.userProfile || null, groupId: cleanGroupId, channelId: channelId || null
    });

    if (opts.onNavigateToView && threadId) opts.onNavigateToView('forum', { threadId: String(threadId) });
    return threadId;
  }, [eventId, eventData, commissions]);

  const getOrCreateCommissionThread = openOrCreateCommissionThread;

  return {
    commissions, loading, error, stats,
    getCommissionProgress, addCommission, updateCommission, deleteCommission,
    toggleJalonStatus, submitBudgetForApproval, arbitrateBudget,
    publishCommissionToVaral, getOrCreateCommissionThread, openOrCreateCommissionThread
  };
}

export default useEventCommissions;
