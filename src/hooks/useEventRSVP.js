import { useState, useEffect, useMemo, useRef } from 'react';
import { doc, updateDoc, runTransaction } from 'firebase/firestore';
import { db } from '../firebase';
import { useFamilyMembers } from './useFamilyMembers';
import useConfirm from './useConfirm';
import { cleanFirestorePayload } from '../utils/firestoreUtils';
import { notifyMembersByTag } from '../utils/inAppNotificationService';
import { inspectDriverCarpoolSituation, buildDriverDepartureWarningMessage, applyCarpoolAbsenceCascade } from '../utils/carpoolCascadeUtils';
import { doesMemberMatchTargetPupitres, normalizeWorkshopPolicy, resolveEventTargetPupitres } from '../utils/workshopSanctuaryUtils';
import { resolveDefaultRsvpInstrument, pickConcreteRsvpInstrument } from '../utils/memberInstrumentAssignmentUtils';
import { checkRegistrationDeadlinePassed } from '../utils/rsvpDeadlineUtils';
import { useTranslation } from '../components/LanguageContext';

export { checkRegistrationDeadlinePassed };

export function useEventRSVP(event, user, profileData, allUsers, isMusicLevelRestricted, setToastMessage, workshopOptions = {}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const existingResponse = (event?.inscriptions || []).find(ins => ins.userId === user?.uid);

  // Référence pour le timer d'alerte toast et nettoyage au démontage
  const toastTimeoutRef = useRef(null);
  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  // Déclencheur sécurisé des notifications toast
  const triggerToast = (msg) => {
    if (!setToastMessage) return;
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  const [status, setStatus] = useState(() => existingResponse 
    ? (existingResponse.status === 'pending' || existingResponse.status === 'refused' ? 'present' : existingResponse.status) 
    : 'confirm');
  
  const normalizeTransport = (rawTransport) => {
    if (rawTransport === 'cherche' || rawTransport === 'cherche_place') return 'cherche_place';
    if (rawTransport === 'propose' || rawTransport === 'propose_voiture') return 'propose_voiture';
    return 'autonome';
  };
  const [transport, setTransport] = useState(() => normalizeTransport(existingResponse?.transport));
  const [demandeRemboursementKm, setDemandeRemboursementKm] = useState(existingResponse ? existingResponse.demandeRemboursementKm === true : false);
  const [besoinTransportInstrument, setBesoinTransportInstrument] = useState(existingResponse ? existingResponse.besoinTransportInstrument === true : false);
  const [saving, setSaving] = useState(false);

  const rsvpSettings = useMemo(() => ({
    pupitresList: workshopOptions.pupitresList,
    linkedInstruments: workshopOptions.linkedInstruments,
    hasDanceSection: workshopOptions.hasDanceSection,
    universeId: workshopOptions.universeId
  }), [workshopOptions.pupitresList, workshopOptions.linkedInstruments, workshopOptions.hasDanceSection, workshopOptions.universeId]);

  const [instrumentChoisi, setInstrumentChoisi] = useState(
    () => pickConcreteRsvpInstrument(existingResponse?.instrumentChoisi, profileData, rsvpSettings)
  );

  const isInstrumentLocked = !!existingResponse?.instrumentImposeParMestre;

  const [selectedManualUserId, setSelectedManualUserId] = useState('');
  const [selectedManualInstrument, setSelectedManualInstrument] = useState('');
  const [isManualRegisterOpen, setIsManualRegisterOpen] = useState(false);
  const [savingManualRegistration, setSavingManualRegistration] = useState(false);

  // Récupération des membres de la famille (ayants droit rattachés au parent)
  const { dependents } = useFamilyMembers(user, profileData?.groupId);

  // Liste de tous les membres gérables de la famille (Parent + Dépendants)
  const familyMembers = useMemo(() => {
    if (!user?.uid) return [];
    const parentMember = {
      ...(profileData || {}),
      id: user.uid,
      prenom: profileData?.prenom || '',
      nom: profileData?.nom || '',
      isParent: true,
      isDependent: false,
      niveauMusique: profileData?.niveauMusique || profileData?.niveau || 'aucun',
      niveauDanse: profileData?.niveauDanse || 'aucun'
    };
    return [parentMember, ...(dependents || [])];
  }, [user?.uid, profileData, dependents]);

  // État des réponses d'inscription famille : { [memberId]: { selected, status, instrumentChoisi } }
  const [familyResponses, setFamilyResponses] = useState({});

  useEffect(() => {
    const initial = {};
    (familyMembers || []).forEach(m => {
      const resp = (event?.inscriptions || []).find(ins => ins.userId === m.id);
      const isSelected = !!resp && resp.status !== 'absent';
      const mStatus = resp 
        ? (resp.status === 'pending' || resp.status === 'refused' ? 'present' : resp.status) 
        : (m.isParent ? status : 'absent');
      const mInst = pickConcreteRsvpInstrument(resp?.instrumentChoisi, m, rsvpSettings);

      initial[m.id] = {
        selected: isSelected,
        status: mStatus,
        instrumentChoisi: mInst
      };
    });
    setFamilyResponses(initial);
  }, [event?.id, event?.inscriptions, familyMembers, status, rsvpSettings]);

  // Synchroniser state with event/user changes for main parent
  useEffect(() => {
    const resp = (event?.inscriptions || []).find(ins => ins.userId === user?.uid);
    setStatus(resp 
      ? (resp.status === 'pending' || resp.status === 'refused' ? 'present' : resp.status) 
      : 'confirm');
    setTransport(normalizeTransport(resp?.transport));
    setDemandeRemboursementKm(resp ? resp.demandeRemboursementKm === true : false);
    setBesoinTransportInstrument(resp ? resp.besoinTransportInstrument === true : false);
    setInstrumentChoisi(pickConcreteRsvpInstrument(resp?.instrumentChoisi, profileData, rsvpSettings));
  }, [event?.id, user?.uid, profileData?.instrumentPrincipal, profileData?.instrument, profileData?.instrumentSecondaire, profileData?.ancienInstrumentRenfort, profileData?.instrumentsJoues, profileData?.pratiqueDanse, profileData?.pratiquePercussion, profileData?.niveauDanse, event?.inscriptions, rsvpSettings]);

  const handleSave = async (e, overrideStatus = null, overrideOptions = {}) => {
    if (e && e.preventDefault) e.preventDefault();
    if (event?.status === 'annule') {
      triggerToast(t('eventAgendaExtraUi.rsvpDisabledCancelled'));
      return;
    }
    if (!event?.id) return;
    setSaving(true);

    const isRegistrationDeadlinePassed = checkRegistrationDeadlinePassed(event);
    const isAuthorized = profileData?.role === 'mestre' ||
      profileData?.role === 'super-admin' ||
      profileData?.role === 'admin' ||
      profileData?.role === 'bureau' ||
      profileData?.role === 'ca' ||
      profileData?.isSystemAdmin === true ||
      (profileData?.tags || []).some(t => ['bureau', 'admin', 'direction', 'organisateur', 'ca'].includes(t?.toLowerCase?.()));

    const targetStatus = overrideStatus !== null ? overrideStatus : status;

    if (isRegistrationDeadlinePassed && !isAuthorized) {
      if (targetStatus === 'absent' && existingResponse?.status === 'present') {
        return handleLateCancellation(overrideOptions.messageText || '');
      }
      if (targetStatus === 'present' && existingResponse?.status !== 'present') {
        return handleLateRegistration({
          message: overrideOptions.messageText || '',
          instrumentChoisi: overrideOptions.instrumentChoisi
        });
      }
      triggerToast(t('eventAgendaExtraUi.rsvpClosed'));
      setSaving(false);
      return;
    }

    if (isMusicLevelRestricted && targetStatus !== 'absent') {
      triggerToast(t('eventAgendaExtraUi.rsvpRestrictedNotice'));
      setSaving(false);
      return;
    }

    // Restriction d'inscription par pupitre uniquement lorsque la politique de l'atelier est 'strict'
    const workshopTargetPupitres = resolveEventTargetPupitres(event, workshopOptions.pupitresList, workshopOptions.linkedInstruments);
    const effectiveWorkshopPolicy = normalizeWorkshopPolicy(event?.workshopPollOtherPupitresPolicy || workshopOptions.workshopPolicy);
    const isTargetPupitreMember = workshopTargetPupitres.length === 0 ||
      doesMemberMatchTargetPupitres(profileData, workshopTargetPupitres, workshopOptions.pupitresList, workshopOptions.linkedInstruments, null, { includeSecondaries: true });

    if (!isAuthorized && targetStatus !== 'absent' && workshopTargetPupitres.length > 0 && effectiveWorkshopPolicy === 'strict' && !isTargetPupitreMember) {
      triggerToast(t('eventAgendaExtraUi.rsvpWorkshopPupitresOnly', { pupitres: workshopTargetPupitres.join(', ') }));
      setSaving(false);
      return;
    }

    const defaultInstrument = resolveDefaultRsvpInstrument(profileData, workshopOptions);
    const targetInstrument = (overrideOptions.instrumentChoisi !== undefined && overrideOptions.instrumentChoisi !== null)
      ? overrideOptions.instrumentChoisi
      : (instrumentChoisi || defaultInstrument);
    const targetTransport = overrideOptions.transport !== undefined ? overrideOptions.transport : transport;
    const targetDemandeRemb = overrideOptions.demandeRemboursementKm !== undefined ? overrideOptions.demandeRemboursementKm : demandeRemboursementKm;
    const targetBesoinTransp = overrideOptions.besoinTransportInstrument !== undefined ? overrideOptions.besoinTransportInstrument : besoinTransportInstrument;

    // Vérification préventive pour les conducteurs avec passagers ou instruments tiers lors du passage à Absent
    if (targetStatus === 'absent' && user?.uid) {
      const situation = inspectDriverCarpoolSituation(event, user.uid);
      if (situation.isDriver && situation.hasThirdParty) {
        const isConfirmed = await confirm({
          title: t('eventAgendaExtraUi.rsvpDriverConfirmTitle'),
          message: buildDriverDepartureWarningMessage(situation, t),
          confirmText: t('eventAgendaExtraUi.rsvpDriverConfirmBtn'),
          cancelText: t('eventCarpoolUi.confirmCancelBtn'),
          variant: 'warning'
        });
        if (!isConfirmed) {
          if (existingResponse?.status) {
            setStatus(existingResponse.status === 'pending' || existingResponse.status === 'refused' ? 'present' : existingResponse.status);
          }
          setSaving(false);
          return;
        }
      }
    }

    try {
      const eventRef = doc(db, 'events', event.id);
      const memberName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || user?.displayName || t('eventCarpoolUi.memberFallback');
      const finalStatus = (targetStatus === 'present' && event.requiresValidation) ? 'pending' : targetStatus;
      const isHorsPupitre = workshopTargetPupitres.length > 0 && (Boolean(overrideOptions.horsPupitre) || !isTargetPupitreMember);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) throw new Error(t('eventCarpoolUi.errEventNotFound'));

        const freshEvent = eventDocSnap.data();
        const currentInscriptions = freshEvent.inscriptions || [];
        const currentCovoit = freshEvent.covoiturage || { voitures: [], recherchePlace: [] };
        let finalInscriptions = [], finalCovoit = currentCovoit;

        if (targetStatus === 'absent') {
          const cascade = applyCarpoolAbsenceCascade(currentCovoit, currentInscriptions, user.uid);
          finalCovoit = cascade.updatedCovoiturage;
          finalInscriptions = cascade.updatedInscriptions;
          const existingIdx = finalInscriptions.findIndex(ins => ins.userId === user.uid);
          const absentEntry = {
            userId: user.uid, userName: memberName, status: finalStatus, transport: null, places: 0,
            instruments: "", instrumentChoisi: null, instrumentImposeParMestre: false,
            demandeRemboursementKm: false, besoinTransportInstrument: false, horsPupitre: false
          };
          if (existingIdx >= 0) finalInscriptions[existingIdx] = { ...finalInscriptions[existingIdx], ...absentEntry };
          else finalInscriptions.push(absentEntry);
        } else {
          finalInscriptions = currentInscriptions.filter(ins => ins.userId !== user.uid);
          finalInscriptions.push({
            userId: user.uid, userName: memberName, status: finalStatus,
            transport: targetStatus === 'present' ? targetTransport : null, places: 0, instruments: "",
            instrumentChoisi: targetStatus === 'present' ? targetInstrument : null,
            instrumentImposeParMestre: targetStatus === 'present' ? isInstrumentLocked : false,
            demandeRemboursementKm: (targetStatus === 'present' && targetTransport === 'propose_voiture') ? targetDemandeRemb : false,
            besoinTransportInstrument: targetStatus === 'present' ? targetBesoinTransp : false,
            ...(workshopTargetPupitres.length > 0 && targetStatus === 'present' ? {
              horsPupitre: isHorsPupitre,
              isTargetPupitreMember: !isHorsPupitre,
              reconfirmedAt: isHorsPupitre ? new Date().toISOString() : null
            } : {})
          });

          let recherchePlace = [...(currentCovoit.recherchePlace || [])];
          if (targetStatus === 'present' && targetTransport === 'cherche_place') {
            const existingIdx = recherchePlace.findIndex(p => p.uid === user.uid);
            if (existingIdx >= 0) recherchePlace[existingIdx] = { ...recherchePlace[existingIdx], cherchePassager: true, chercheInstrument: !!targetBesoinTransp };
            else recherchePlace.push({ uid: user.uid, nom: memberName, cherchePassager: true, chercheInstrument: !!targetBesoinTransp });
          } else if (targetTransport === 'autonome' || targetStatus !== 'present') {
            recherchePlace = recherchePlace.filter(p => p.uid !== user.uid);
          }
          finalCovoit = { ...currentCovoit, recherchePlace };
        }

        transaction.update(eventRef, cleanFirestorePayload({ inscriptions: finalInscriptions, covoiturage: finalCovoit }));
      });

      // Synchronisation du state local après succès de la transaction
      if (targetStatus === 'present' && !instrumentChoisi) {
        setInstrumentChoisi(targetInstrument);
      }
      setStatus(targetStatus);

      let msg = t('eventAgendaExtraUi.rsvpStatusPresentSaved');
      if (finalStatus === 'pending') msg = t('eventAgendaExtraUi.rsvpStatusPendingSaved');
      else if (finalStatus === 'absent') msg = t('eventAgendaExtraUi.rsvpStatusAbsentSaved');
      else if (finalStatus === 'confirm') msg = t('eventAgendaExtraUi.rsvpStatusConfirmSaved');
      triggerToast(msg);
    } catch (error) {
      console.error("EventDetails - Erreur lors de la sauvegarde RSVP :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    setStatus(newStatus);
    await handleSave(null, newStatus);
  };

  // Basculer la sélection (case à cocher) pour un membre de la famille
  const handleToggleFamilyMemberSelection = (memberId) => {
    setFamilyResponses(prev => {
      const current = prev[memberId] || { selected: false, status: 'present', instrumentChoisi: 'Autre' };
      const newSelected = !current.selected;
      return {
        ...prev,
        [memberId]: {
          ...current,
          selected: newSelected,
          status: newSelected ? (current.status === 'absent' ? 'present' : current.status) : 'absent'
        }
      };
    });
  };

  // Modifier le statut individuel pour un membre de la famille
  const handleFamilyMemberStatusChange = (memberId, newStatus) => {
    setFamilyResponses(prev => {
      const current = prev[memberId] || { selected: false, status: 'present', instrumentChoisi: 'Autre' };
      return {
        ...prev,
        [memberId]: {
          ...current,
          status: newStatus
        }
      };
    });
  };

  // Modifier l'instrument d'un membre de la famille
  const handleFamilyMemberInstrumentChange = (memberId, newInstrument) => {
    setFamilyResponses(prev => {
      const current = prev[memberId] || { selected: false, status: 'present', instrumentChoisi: 'Autre' };
      return {
        ...prev,
        [memberId]: {
          ...current,
          instrumentChoisi: newInstrument
        }
      };
    });
  };

  // Sauvegarder les réponses d'inscription de tous les membres de la famille dans Firestore
  const handleFamilySave = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (event?.status === 'annule') {
      triggerToast(t('eventAgendaExtraUi.rsvpDisabledCancelled'));
      return;
    }
    if (!event?.id) return;
    setSaving(true);

    const isRegistrationDeadlinePassed = checkRegistrationDeadlinePassed(event);
    const isAuthorized = profileData?.role === 'mestre' ||
      profileData?.role === 'super-admin' ||
      profileData?.role === 'admin' ||
      profileData?.role === 'bureau' ||
      profileData?.role === 'ca' ||
      profileData?.isSystemAdmin === true ||
      (profileData?.tags || []).some(t => ['bureau', 'admin', 'direction', 'organisateur', 'ca'].includes(t?.toLowerCase?.()));

    if (isRegistrationDeadlinePassed && !isAuthorized) {
      triggerToast(t('eventAgendaExtraUi.rsvpClosed'));
      setSaving(false);
      return;
    }

    try {
      const currentInscriptions = event.inscriptions || [];
      const familyIds = new Set(familyMembers.map(m => m.id));
      const updatedInscriptions = currentInscriptions.filter(ins => !familyIds.has(ins.userId));

      familyMembers.forEach(m => {
        const mResp = familyResponses[m.id];
        if (!mResp) return;

        const mSelected = mResp.selected;
        const mStatus = mSelected ? (mResp.status === 'absent' ? 'present' : mResp.status) : 'absent';

        if (m.isParent) {
          setStatus(mStatus);
        }

        const finalStatus = (mStatus === 'present' && event.requiresValidation) ? 'pending' : mStatus;

        updatedInscriptions.push({
          userId: m.id,
          userName: `${m.prenom || ''} ${m.nom || ''}`.trim() || t('eventCarpoolUi.memberFallback'),
          status: finalStatus,
          transport: m.isParent && mStatus === 'present' ? transport : null,
          places: 0,
          instruments: "",
          instrumentChoisi: mStatus === 'present' ? pickConcreteRsvpInstrument(mResp.instrumentChoisi, m, rsvpSettings) : null,
          instrumentImposeParMestre: m.isParent ? isInstrumentLocked : false,
          demandeRemboursementKm: m.isParent && mStatus === 'present' && transport === 'propre' ? demandeRemboursementKm : false,
          besoinTransportInstrument: m.isParent && mStatus === 'present' ? besoinTransportInstrument : false
        });
      });

      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, {
        inscriptions: updatedInscriptions
      });

      triggerToast(t('eventAgendaExtraUi.rsvpFamilySaved'));
    } catch (error) {
      console.error("EventDetails - Erreur lors de la sauvegarde RSVP famille :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpSaveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleValidatePending = async (userId, targetStatus) => {
    if (!event.id) return;
    try {
      const currentInscriptions = event.inscriptions || [];
      const updatedInscriptions = currentInscriptions.map(ins => {
        if (ins.userId === userId) {
          return { ...ins, status: targetStatus };
        }
        return ins;
      });

      // Synchroniser avec les éventuelles demandes de modification d'inscription en attente
      const currentRequests = event.demandesModificationInscription || [];
      const updatedRequests = currentRequests.map(req => {
        if (req.userId === userId && req.status === 'pending') {
          return { ...req, status: targetStatus === 'present' ? 'accepted' : 'rejected' };
        }
        return req;
      });

      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, {
        inscriptions: updatedInscriptions,
        demandesModificationInscription: updatedRequests
      });

      triggerToast(targetStatus === 'present' ? t('eventAgendaExtraUi.rsvpModValidated') : t('eventAgendaExtraUi.rsvpModRefused'));
    } catch (error) {
      console.error("EventDetails - Erreur de validation d'inscription :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpModError'));
    }
  };

  const handleManualRegister = async (e) => {
    if (e) e.preventDefault();
    if (!event.id) return;
    if (!selectedManualUserId) {
      triggerToast(t('eventAgendaExtraUi.rsvpSelectMemberPrompt'));
      return;
    }
    const targetUser = allUsers.find(u => u.id === selectedManualUserId);
    if (!targetUser) {
      triggerToast(t('eventAgendaExtraUi.rsvpMemberNotFound'));
      return;
    }

    setSavingManualRegistration(true);

    try {
      const currentInscriptions = event.inscriptions || [];
      const updatedInscriptions = currentInscriptions.filter(ins => ins.userId !== targetUser.id);

      const chosenInstrument = selectedManualInstrument || resolveDefaultRsvpInstrument(targetUser, workshopOptions);
      const newResponse = {
        userId: targetUser.id,
        userName: `${targetUser.prenom || ''} ${targetUser.nom || ''}`.trim() || t('eventCarpoolUi.memberFallback'),
        status: 'present',
        transport: null,
        places: 0,
        instruments: "",
        instrumentChoisi: chosenInstrument,
        instrumentImposeParMestre: false,
        demandeRemboursementKm: false
      };

      updatedInscriptions.push(newResponse);

      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, {
        inscriptions: updatedInscriptions
      });

      setSelectedManualUserId('');
      setSelectedManualInstrument('');
      setIsManualRegisterOpen(false);
      triggerToast(t('eventAgendaExtraUi.rsvpMemberAdded'));
    } catch (error) {
      console.error("EventDetails - Erreur inscription manuelle :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpMemberAddError'));
    } finally {
      setSavingManualRegistration(false);
    }
  };

  const handleManualUnregister = async (targetUserId) => {
    if (!event.id || !targetUserId) return;
    try {
      const currentInscriptions = event.inscriptions || [];
      const updatedInscriptions = currentInscriptions.filter(ins => ins.userId !== targetUserId);

      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, {
        inscriptions: updatedInscriptions
      });

      triggerToast(t('eventAgendaExtraUi.rsvpInscriptionRemoved'));
    } catch (error) {
      console.error("EventDetails - Erreur désinscription manuelle :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpInscriptionRemoveError'));
    }
  };

  const handleUpdateStatus = async (targetUserId, newStatus) => {
    if (!event.id || !targetUserId) return;
    try {
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) return;

        const freshEvent = eventDocSnap.data();
        const currentInscriptions = freshEvent.inscriptions || [];
        const currentCovoit = freshEvent.covoiturage || { voitures: [], recherchePlace: [] };

        let updatedInscriptions = [];
        let updatedCovoit = currentCovoit;

        if (newStatus === 'absent') {
          const cascade = applyCarpoolAbsenceCascade(currentCovoit, currentInscriptions, targetUserId);
          updatedCovoit = cascade.updatedCovoiturage;
          updatedInscriptions = cascade.updatedInscriptions;

          const memberFound = updatedInscriptions.some(ins => ins.userId === targetUserId);
          if (!memberFound) {
            const userObj = (allUsers || []).find(u => u.id === targetUserId || u.uid === targetUserId);
            const name = userObj ? (`${userObj.prenom || ''} ${userObj.nom || ''}`.trim() || userObj.displayName || t('eventCarpoolUi.memberFallback')) : t('eventCarpoolUi.memberFallback');
            updatedInscriptions.push({
              userId: targetUserId,
              userName: name,
              status: 'absent',
              transport: null,
              places: 0,
              instruments: "",
              instrumentChoisi: null,
              instrumentImposeParMestre: false,
              demandeRemboursementKm: false
            });
          }
        } else {
          let memberFound = false;
          updatedInscriptions = currentInscriptions.map(ins => {
            if (ins.userId === targetUserId) {
              memberFound = true;
              const userObj = allUsers.find(u => u.id === targetUserId || u.uid === targetUserId);
              const safeInst = ins.instrumentChoisi || resolveDefaultRsvpInstrument(userObj, workshopOptions);
              return {
                ...ins,
                status: newStatus,
                instrumentChoisi: newStatus === 'present' ? safeInst : null
              };
            }
            return ins;
          });

          if (!memberFound) {
            const userObj = (allUsers || []).find(u => u.id === targetUserId || u.uid === targetUserId);
            const name = userObj ? (`${userObj.prenom || ''} ${userObj.nom || ''}`.trim() || userObj.displayName || t('eventCarpoolUi.memberFallback')) : t('eventCarpoolUi.memberFallback');
            const safeInst = resolveDefaultRsvpInstrument(userObj, workshopOptions);
            updatedInscriptions.push({
              userId: targetUserId,
              userName: name,
              status: newStatus,
              transport: null,
              places: 0,
              instruments: "",
              instrumentChoisi: newStatus === 'present' ? safeInst : null,
              instrumentImposeParMestre: false,
              demandeRemboursementKm: false
            });
          }
        }

        transaction.update(eventRef, cleanFirestorePayload({
          inscriptions: updatedInscriptions,
          covoiturage: updatedCovoit
        }));
      });

      triggerToast(t('eventAgendaExtraUi.rsvpStatusUpdated'));
    } catch (error) {
      console.error("EventDetails - Erreur mise à jour statut :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpStatusUpdateError'));
    }
  };


  const handleUpdateMemberInstrument = async (targetUserId, newInstrument) => {
    if (!event.id || !targetUserId) return;
    try {
      const currentInscriptions = event.inscriptions || [];
      const updatedInscriptions = currentInscriptions.map(ins => {
        if (ins.userId === targetUserId) {
          return { ...ins, instrumentChoisi: newInstrument };
        }
        return ins;
      });

      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, {
        inscriptions: updatedInscriptions
      });

      triggerToast(t('eventAgendaExtraUi.rsvpInstrumentUpdated'));
    } catch (error) {
      console.error("EventDetails - Erreur mise à jour instrument :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpInstrumentUpdateError'));
    }
  };

  const handleAddInviteExterne = async (nom, fonction, instrument) => {
    if (!event.id) return;
    try {
      const currentInvites = event.invitesExternes || [];
      const newInvite = {
        id: `invite_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        nom,
        fonction,
        instrument,
        addedBy: user.uid,
        addedAt: new Date().toISOString()
      };
      const updatedInvites = [...currentInvites, newInvite];

      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, {
        invitesExternes: updatedInvites
      });

      triggerToast(t('eventAgendaExtraUi.rsvpGuestAdded'));
    } catch (error) {
      console.error("Erreur lors de l'ajout de l'invité externe :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpGuestAddError'));
    }
  };

  const handleRemoveInviteExterne = async (inviteId) => {
    if (!event.id) return;
    const isOk = await confirm({
      title: t('eventAgendaExtraUi.rsvpGuestRemoveTitle'),
      message: t('eventAgendaExtraUi.rsvpGuestRemoveMsg'),
      confirmText: t('eventAgendaExtraUi.rsvpGuestRemoveConfirm'),
      cancelText: t('eventCarpoolUi.confirmCancelBtn'),
      variant: 'danger'
    });
    if (!isOk) return;
    try {
      const currentInvites = event.invitesExternes || [];
      const updatedInvites = currentInvites.filter(inv => inv.id !== inviteId);
      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, {
        invitesExternes: updatedInvites
      });
      triggerToast(t('eventAgendaExtraUi.rsvpGuestRemoved'));
    } catch (error) {
      console.error("Erreur lors du retrait de l'invité externe :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpGuestRemoveError'));
    }
  };

  // Permet à un adhérent de demander une modification d'inscription au bureau (ex: après deadline ou pour ajuster sa présence)
  const handleRequestRegistrationChange = async (requestedStatus, messageText = '') => {
    if (!event?.id || !user?.uid) return;
    setSaving(true);
    try {
      const currentRequests = event.demandesModificationInscription || [];
      // On conserve les anciennes requêtes déjà traitées, mais on remplace toute demande en attente du même utilisateur
      const otherRequests = currentRequests.filter(req => req.userId !== user.uid || req.status !== 'pending');

      const safeInstrument = instrumentChoisi || resolveDefaultRsvpInstrument(profileData, workshopOptions);
      const newRequest = {
        id: `req_${user.uid}_${Date.now()}`,
        userId: user.uid,
        userName: `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || user?.displayName || t('eventCarpoolUi.memberFallback'),
        userEmail: user?.email || '',
        userAvatar: profileData?.photoURL || profileData?.avatar || null,
        currentStatus: existingResponse?.status || 'non_inscrit',
        requestedStatus, // 'present' | 'absent'
        instrumentChoisi: requestedStatus === 'present' ? safeInstrument : null,
        transport: requestedStatus === 'present' ? transport : null,
        besoinTransportInstrument: requestedStatus === 'present' ? !!besoinTransportInstrument : false,
        demandeRemboursementKm: (requestedStatus === 'present' && transport === 'propose_voiture') ? !!demandeRemboursementKm : false,
        message: (messageText || '').trim(),
        createdAt: new Date().toISOString(),
        status: 'pending'
      };

      const updatedRequests = [...otherRequests, newRequest];
      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, {
        demandesModificationInscription: updatedRequests
      });

      triggerToast(t('eventAgendaExtraUi.rsvpChangeReqSent'));
    } catch (error) {
      console.error("Erreur lors de la soumission de la demande de modification :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpChangeReqError'));
    } finally {
      setSaving(false);
    }
  };

  // Permet à un membre d'annuler sa demande en attente
  const handleCancelRegistrationChangeRequest = async (requestId) => {
    if (!event?.id || !user?.uid) return;
    try {
      const currentRequests = event.demandesModificationInscription || [];
      const updatedRequests = currentRequests.filter(r => r.id !== requestId && r.userId !== user.uid);
      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, {
        demandesModificationInscription: updatedRequests
      });
      triggerToast(t('eventAgendaExtraUi.rsvpChangeReqCancelled'));
    } catch (error) {
      console.error("Erreur lors de l'annulation de la demande :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpChangeReqCancelError'));
    }
  };

  // Traitement d'une demande par un membre du bureau ou administrateur
  const handleProcessRegistrationChangeRequest = async (requestItem, action) => {
    if (!event?.id || !requestItem) return;
    try {
      const currentRequests = event.demandesModificationInscription || [];
      const updatedRequests = currentRequests.map(r => {
        if (r.id === requestItem.id) {
          return {
            ...r,
            status: action === 'accept' ? 'accepted' : 'rejected',
            processedAt: new Date().toISOString(),
            processedBy: user.uid
          };
        }
        return r;
      });

      const eventUpdates = {
        demandesModificationInscription: updatedRequests
      };

      // Si acceptée, mise à jour effective du tableau des inscriptions
      if (action === 'accept') {
        const currentInscriptions = event.inscriptions || [];
        const otherInscriptions = currentInscriptions.filter(ins => ins.userId !== requestItem.userId);

        const newResponse = {
          userId: requestItem.userId,
          userName: requestItem.userName,
          status: requestItem.requestedStatus,
          transport: requestItem.requestedStatus === 'present' ? requestItem.transport : null,
          places: 0,
          instruments: "",
          instrumentChoisi: requestItem.requestedStatus === 'present' ? (requestItem.instrumentChoisi || 'Autre') : null,
          instrumentImposeParMestre: false,
          demandeRemboursementKm: (requestItem.requestedStatus === 'present' && requestItem.transport === 'propose_voiture') ? !!requestItem.demandeRemboursementKm : false,
          besoinTransportInstrument: requestItem.requestedStatus === 'present' ? !!requestItem.besoinTransportInstrument : false
        };

        eventUpdates.inscriptions = [...otherInscriptions, newResponse];

        // Retrait de la recherche de covoiturage si la personne passe absente
        if (requestItem.requestedStatus !== 'present' && event.covoiturage?.recherchePlace) {
          const freshRecherche = (event.covoiturage.recherchePlace || []).filter(p => p.uid !== requestItem.userId);
          if (freshRecherche.length !== event.covoiturage.recherchePlace.length) {
            eventUpdates.covoiturage = {
              ...event.covoiturage,
              recherchePlace: freshRecherche
            };
          }
        }
      }

      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, cleanFirestorePayload(eventUpdates));

      triggerToast(action === 'accept' ? t('eventAgendaExtraUi.rsvpChangeReqValidated') : t('eventAgendaExtraUi.rsvpChangeReqRefused'));
    } catch (error) {
      console.error("Erreur lors du traitement de la demande de modification :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpChangeReqProcessError'));
    }
  };

  /**
   * Cas 1 — Annulation tardive (Passage de Présent ➔ Absent après la date limite) :
   * Enregistre le désistement avec le motif et l'horodatage, et notifie les Mestres et responsables.
   *
   * @param {string} messageText Mot ou explication laissé par l'adhérent
   */
  const handleLateCancellation = async (messageText = '') => {
    if (!event?.id || !user?.uid) return;
    setSaving(true);

    // Vérification préventive pour les conducteurs avec passagers ou instruments tiers
    const situation = inspectDriverCarpoolSituation(event, user.uid);
    if (situation.isDriver && situation.hasThirdParty) {
      const warningMsg = buildDriverDepartureWarningMessage(situation, t);
      const isConfirmed = await confirm({
        title: t('eventAgendaExtraUi.rsvpDriverConfirmTitle'),
        message: warningMsg,
        confirmText: t('eventAgendaExtraUi.rsvpDriverConfirmBtn'),
        cancelText: t('eventCarpoolUi.confirmCancelBtn'),
        variant: 'warning'
      });
      if (!isConfirmed) {
        setSaving(false);
        return;
      }
    }

    try {
      const memberName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || user?.displayName || t('eventCarpoolUi.memberFallback');
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) {
          throw new Error(t('eventCarpoolUi.errEventNotFound'));
        }

        const freshEvent = eventDocSnap.data();
        const currentInscriptions = freshEvent.inscriptions || [];
        const currentCovoit = freshEvent.covoiturage || { voitures: [], recherchePlace: [] };

        const cascade = applyCarpoolAbsenceCascade(currentCovoit, currentInscriptions, user.uid);
        let updatedInscriptions = cascade.updatedInscriptions;

        const cancelledResponse = {
          userId: user.uid,
          userName: memberName,
          status: 'absent',
          transport: null,
          places: 0,
          instruments: "",
          instrumentChoisi: null,
          instrumentImposeParMestre: false,
          demandeRemboursementKm: false,
          besoinTransportInstrument: false,
          motifAnnulationTardive: (messageText || '').trim(),
          dateAnnulationTardive: new Date().toISOString()
        };

        const existingIdx = updatedInscriptions.findIndex(ins => ins.userId === user.uid);
        if (existingIdx >= 0) {
          updatedInscriptions[existingIdx] = {
            ...updatedInscriptions[existingIdx],
            ...cancelledResponse
          };
        } else {
          updatedInscriptions.push(cancelledResponse);
        }

        const eventUpdates = {
          inscriptions: updatedInscriptions,
          covoiturage: cascade.updatedCovoiturage
        };

        transaction.update(eventRef, cleanFirestorePayload(eventUpdates));
      });

      setStatus('absent');

      // Déclenchement de la notification in-app aux Mestres et responsables de date
      try {
        const eventTitle = event.titre || event.title || t('eventCommissionsUi.eventFallback');
        await notifyMembersByTag({
          groupId: event.groupId || profileData?.groupId,
          tags: ['mestre', 'admin', 'bureau', 'direction', 'organisateur'],
          title: t('eventAgendaExtraUi.rsvpLateCancelNotifTitle', { name: memberName }),
          message: messageText?.trim()
            ? t('eventAgendaExtraUi.rsvpLateCancelNotifBodyReason', { name: memberName, event: eventTitle, reason: messageText.trim() })
            : t('eventAgendaExtraUi.rsvpLateCancelNotifBodyNoReason', { name: memberName, event: eventTitle }),
          targetUrl: `/app/agenda?eventId=${event.id}&tab=rsvp`,
          icon: '⚠️',
          priority: 'high'
        });
      } catch (notifErr) {
        console.warn("useEventRSVP - Échec notification désistement tardif :", notifErr);
      }

      triggerToast(t('eventAgendaExtraUi.rsvpLateCancelSaved'));
    } catch (error) {
      console.error("useEventRSVP - Erreur lors de l'annulation tardive :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpLateCancelError'));
    } finally {
      setSaving(false);
    }
  };

  /**
   * Cas 2 — Inscription tardive (Demande de place après date limite) :
   * Enregistre l'adhérent avec le statut 'en_attente_tardive' (sans incrémenter les quotas validés)
   * et alerte les responsables pour arbitrage depuis la régie.
   *
   * @param {Object} params { message, instrumentChoisi }
   */
  const handleLateRegistration = async ({ message = '', instrumentChoisi: reqInstrument = null } = {}) => {
    if (!event?.id || !user?.uid) return;
    setSaving(true);

    try {
      const currentInscriptions = event.inscriptions || [];
      const updatedInscriptions = currentInscriptions.filter(ins => ins.userId !== user.uid);
      const memberName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || user?.displayName || t('eventCarpoolUi.memberFallback');

      const chosenInst = reqInstrument || instrumentChoisi || resolveDefaultRsvpInstrument(profileData, workshopOptions);

      const lateResponse = {
        userId: user.uid,
        userName: memberName,
        status: 'en_attente_tardive',
        transport: null,
        places: 0,
        instruments: "",
        instrumentChoisi: chosenInst,
        instrumentImposeParMestre: false,
        demandeRemboursementKm: false,
        besoinTransportInstrument: false,
        messageDemandeTardive: (message || '').trim(),
        dateDemandeTardive: new Date().toISOString()
      };

      updatedInscriptions.push(lateResponse);

      // Inscription miroir dans demandesModificationInscription pour compatibilité avec le bureau
      const currentRequests = event.demandesModificationInscription || [];
      const otherRequests = currentRequests.filter(req => req.userId !== user.uid || req.status !== 'pending');
      const newRequest = {
        id: `req_${user.uid}_${Date.now()}`,
        userId: user.uid,
        userName: memberName,
        userEmail: user?.email || '',
        userAvatar: profileData?.photoURL || profileData?.avatar || null,
        currentStatus: existingResponse?.status || 'non_inscrit',
        requestedStatus: 'present',
        instrumentChoisi: chosenInst,
        transport: null,
        message: (message || '').trim(),
        createdAt: new Date().toISOString(),
        status: 'pending',
        isLateRequest: true
      };

      const eventUpdates = {
        inscriptions: updatedInscriptions,
        demandesModificationInscription: [...otherRequests, newRequest]
      };

      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, cleanFirestorePayload(eventUpdates));

      setStatus('en_attente_tardive');

      // Alerte in-app aux responsables de date et mestres
      try {
        const eventTitle = event.titre || event.title || t('eventCommissionsUi.eventFallback');
        await notifyMembersByTag({
          groupId: event.groupId || profileData?.groupId,
          tags: ['mestre', 'admin', 'bureau', 'direction', 'organisateur'],
          title: t('eventAgendaExtraUi.rsvpLateRegNotifTitle', { name: memberName }),
          message: message?.trim()
            ? t('eventAgendaExtraUi.rsvpLateRegNotifBodyReason', { name: memberName, event: eventTitle, reason: message.trim() })
            : t('eventAgendaExtraUi.rsvpLateRegNotifBodyNoReason', { name: memberName, event: eventTitle }),
          targetUrl: `/app/agenda?eventId=${event.id}&tab=rsvp`,
          icon: '🎟️',
          priority: 'normal'
        });
      } catch (notifErr) {
        console.warn("useEventRSVP - Échec notification inscription tardive :", notifErr);
      }

      triggerToast(t('eventAgendaExtraUi.rsvpLateRegSaved'));
    } catch (error) {
      console.error("useEventRSVP - Erreur lors de l'inscription tardive :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpLateRegError'));
    } finally {
      setSaving(false);
    }
  };

  /**
   * Annulation par le membre de sa demande de place tardive en attente.
   */
  const handleCancelLateRegistration = async () => {
    if (!event?.id || !user?.uid) return;
    setSaving(true);
    try {
      const currentInscriptions = event.inscriptions || [];
      const updatedInscriptions = currentInscriptions.filter(ins => ins.userId !== user.uid);
      const currentRequests = event.demandesModificationInscription || [];
      const updatedRequests = currentRequests.filter(req => req.userId !== user.uid || req.status !== 'pending');

      const eventUpdates = {
        inscriptions: updatedInscriptions,
        demandesModificationInscription: updatedRequests
      };

      const eventRef = doc(db, 'events', event.id);
      await updateDoc(eventRef, cleanFirestorePayload(eventUpdates));
      setStatus('absent');
      triggerToast(t('eventAgendaExtraUi.rsvpLateRegCancelled'));
    } catch (error) {
      console.error("useEventRSVP - Erreur annulation demande tardive :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpLateRegCancelError'));
    } finally {
      setSaving(false);
    }
  };

  // Retrait immédiat de l'attente de re-confirmation hors-pupitre (passe en non-inscrit)
  const handleWithdrawReconfirm = async () => {
    if (!event?.id || !user?.uid) return;
    setSaving(true);
    try {
      const eventRef = doc(db, 'events', event.id);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(eventRef);
        if (!snap.exists()) return;
        const fresh = snap.data();
        const cascade = applyCarpoolAbsenceCascade(fresh.covoiturage || { voitures: [], recherchePlace: [] }, fresh.inscriptions || [], user.uid);
        tx.update(eventRef, cleanFirestorePayload({
          inscriptions: cascade.updatedInscriptions.filter((ins) => ins.userId !== user.uid),
          covoiturage: cascade.updatedCovoiturage
        }));
      });
      setStatus('confirm');
      triggerToast(t('eventAgendaExtraUi.rsvpWorkshopWithdrawn'));
    } catch (error) {
      console.error("useEventRSVP - Erreur retrait re-confirmation :", error);
      triggerToast(t('eventAgendaExtraUi.rsvpWorkshopWithdrawError'));
    } finally {
      setSaving(false);
    }
  };

  return {
    status, setStatus, transport, setTransport, demandeRemboursementKm, setDemandeRemboursementKm,
    besoinTransportInstrument, setBesoinTransportInstrument, saving, instrumentChoisi, setInstrumentChoisi,
    isInstrumentLocked, existingResponse, dependents, familyMembers, familyResponses,
    handleToggleFamilyMemberSelection, handleFamilyMemberStatusChange, handleFamilyMemberInstrumentChange, handleFamilySave,
    selectedManualUserId, setSelectedManualUserId, selectedManualInstrument, setSelectedManualInstrument,
    isManualRegisterOpen, setIsManualRegisterOpen, savingManualRegistration, handleStatusChange, handleSave,
    handleValidatePending, handleManualRegister, handleManualUnregister, handleUpdateStatus, handleUpdateMemberInstrument,
    handleAddInviteExterne, handleRemoveInviteExterne, handleRequestRegistrationChange, handleCancelRegistrationChangeRequest,
    handleProcessRegistrationChangeRequest, handleLateCancellation, handleLateRegistration, handleCancelLateRegistration,
    handleWithdrawReconfirm
  };
}
