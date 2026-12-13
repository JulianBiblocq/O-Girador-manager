import { useState } from 'react';
import { doc, runTransaction } from 'firebase/firestore';
import { db } from '../firebase';
import useConfirm from './useConfirm';
import { useTranslation } from '../components/LanguageContext';
import {
  buildDriverDepartureWarningMessage
} from '../utils/carpoolCascadeUtils';
import {
  getCarpoolBulkyTerminology,
  readCarTrunkBulkyCapacity,
  readPassengerBulkyCount,
  readProfileTrunkBulkyCapacity,
  buildCarTrunkCapacityFields,
  buildPassengerBulkyCountFields
} from '../utils/carpoolBulkyUtils';
import { calculateCarStatus, calculateCarpoolGauge } from '../utils/carpoolGaugeUtils';

export { getCarpoolBulkyTerminology, calculateCarStatus, calculateCarpoolGauge };

export function useEventCarpool({
  event, user, profileData, demandeRemboursementKm: _demandeRemboursementKm,
  setDemandeRemboursementKm, enableCarpoolReimbursement, reimbursementRule, onToast = null, t = null
}) {
  const { t: contextT } = useTranslation();
  const tr = typeof t === 'function' ? t : contextT;
  const { confirm } = useConfirm();
  const emitToast = (key, rawMessage = '') => {
    if (typeof onToast !== 'function') return;
    onToast(rawMessage || tr(key));
  };
  const [showProposerForm, setShowProposerForm] = useState(false);
  
  // Pré-remplissage depuis le profil membre
  const defaultSeats = profileData?.defaultPassengerSeats !== undefined ? profileData.defaultPassengerSeats : 3;
  const defaultTrunk = readProfileTrunkBulkyCapacity(profileData, 1);

  const [voitureForm, setVoitureForm] = useState({
    passengerSeats: defaultSeats,
    ...buildCarTrunkCapacityFields(defaultTrunk),
    placesReserveesExternes: 0,
    motifReserveesExternes: '',
    materielCharge: '',
    materielTransporte: '',
    retourDirect: false
  });

  const [joiningVoitureId, setJoiningVoitureId] = useState(null);
  const [joinForm, setJoinForm] = useState({
    isPassenger: true,
    ...buildPassengerBulkyCountFields(0),
    doitRentrerDirect: false
  });
  const [submittingCovoit, setSubmittingCovoit] = useState(false);

  const handleProposerVoiture = async (e) => {
    if (e) e.preventDefault();
    if (!user?.uid) return;

    setSubmittingCovoit(true);
    try {
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) {
          throw new Error(tr('eventCarpoolUi.errEventNotFound'));
        }

        const eventData = eventDocSnap.data();
        const currentCovoit = eventData.covoiturage || { voitures: [], recherchePlace: [] };
        const voitures = currentCovoit.voitures || [];

        if (voitures.some(v => v.chauffeurId === user.uid)) {
          throw new Error(tr('eventCarpoolUi.errAlreadyProposing'));
        }

        // Règle proportionnelle : vérifier si la capacité actuelle est déjà suffisante
        const gauge = calculateCarpoolGauge(eventData, voitures);
        const isUserAuthorized = profileData?.role === 'mestre' || profileData?.role === 'super-admin' || profileData?.isSystemAdmin === true;

        if (!isUserAuthorized && gauge.isCapacitySufficient) {
          throw new Error(
            tr('eventCarpoolUi.errCapacitySufficient', {
              offered: gauge.offreTransport,
              requested: gauge.demandeTransport
            })
          );
        }

        const trunkCap = readCarTrunkBulkyCapacity(voitureForm, 0);
        const newVoiture = {
          id: `voiture_${user.uid}`,
          chauffeurId: user.uid,
          chauffeurNom: `${profileData?.prenom} ${profileData?.nom}`,
          passengerSeats: parseInt(voitureForm.passengerSeats, 10) || 0,
          ...buildCarTrunkCapacityFields(trunkCap),
          placesReserveesExternes: Math.max(0, parseInt(voitureForm.placesReserveesExternes, 10) || 0),
          motifReserveesExternes: (voitureForm.motifReserveesExternes || '').trim(),
          materielCharge: (voitureForm.materielCharge || '').trim(),
          materielTransporte: (voitureForm.materielTransporte || '').trim(),
          retourDirect: Boolean(voitureForm.retourDirect),
          messages: [],
          passengers: []
        };

        const recherchePlace = (currentCovoit.recherchePlace || []).filter(item => item.uid !== user.uid);

        const currentInscriptions = eventData.inscriptions || [];
        const updatedInscriptions = currentInscriptions.map(ins => {
          if (ins.userId === user.uid) {
            return { ...ins, transport: 'propose_voiture' };
          }
          return ins;
        });

        transaction.update(eventRef, {
          covoiturage: { ...currentCovoit, voitures: [...voitures, newVoiture], recherchePlace },
          inscriptions: updatedInscriptions
        });
      });

      setShowProposerForm(false);
      setVoitureForm({
        passengerSeats: defaultSeats,
        ...buildCarTrunkCapacityFields(defaultTrunk),
        placesReserveesExternes: 0,
        motifReserveesExternes: '',
        materielCharge: '',
        materielTransporte: '',
        retourDirect: false
      });
      emitToast('agendaToasts.carpoolAddedSuccess');
    } catch (err) {
      console.error("EventDetails - Erreur handleProposerVoiture :", err);
      emitToast('agendaToasts.carpoolAddError', err?.message || '');
    } finally {
      setSubmittingCovoit(false);
    }
  };

  const handleConfirmJoin = async (voiture) => {
    if (!user?.uid) return;

    const cleanPassengers = (voiture.passengers || []).filter(p => p.uid !== user.uid);
    const bulkyCount = readPassengerBulkyCount(joinForm, 0);
    const candidatePassenger = {
      uid: user.uid,
      nom: `${profileData?.prenom} ${profileData?.nom}`,
      isPassenger: joinForm.isPassenger,
      ...buildPassengerBulkyCountFields(bulkyCount),
      doitRentrerDirect: Boolean(joinForm.doitRentrerDirect)
    };
    const simulatedCar = {
      ...voiture,
      passengers: [...cleanPassengers, candidatePassenger]
    };

    const status = calculateCarStatus(simulatedCar, { enableCarpoolReimbursement, reimbursementRule });

    if (status.isOverbooked) {
      emitToast('agendaToasts.carpoolNotEnoughSpace');
      return;
    }

    setSubmittingCovoit(true);
    try {
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) {
          throw new Error(tr('eventCarpoolUi.errEventNotFound'));
        }

        const eventData = eventDocSnap.data();
        const currentCovoit = eventData.covoiturage || { voitures: [], recherchePlace: [] };
        const voitures = currentCovoit.voitures || [];

        const freshVoiture = voitures.find(v => v.id === voiture.id);
        if (!freshVoiture) {
          throw new Error(tr('eventCarpoolUi.errCarUnavailable'));
        }

        const freshCleanPassengers = (freshVoiture.passengers || []).filter(p => p.uid !== user.uid);
        const freshSimulatedCar = {
          ...freshVoiture,
          passengers: [...freshCleanPassengers, candidatePassenger]
        };

        const freshStatus = calculateCarStatus(freshSimulatedCar, { enableCarpoolReimbursement, reimbursementRule });
        if (freshStatus.isOverbooked) {
          throw new Error(tr('eventCarpoolUi.errCarFilledConcurrent'));
        }

        const updatedVoitures = voitures.map(v => {
          const cleanP = (v.passengers || []).filter(p => p.uid !== user.uid);
          if (v.id === voiture.id) {
            return {
              ...v,
              passengers: [...cleanP, candidatePassenger]
            };
          }
          return {
            ...v,
            passengers: cleanP
          };
        });

        const recherchePlace = (currentCovoit.recherchePlace || []).filter(item => item.uid !== user.uid);

        transaction.update(eventRef, {
          covoiturage: { ...currentCovoit, voitures: updatedVoitures, recherchePlace }
        });
      });

      setJoiningVoitureId(null);
    } catch (err) {
      console.error("EventDetails - Erreur handleConfirmJoin :", err);
      emitToast('agendaToasts.carpoolJoinError', err?.message || '');
    } finally {
      setSubmittingCovoit(false);
    }
  };

  const handleQuitterVoiture = async (voitureId) => {
    if (!user?.uid) return;

    setSubmittingCovoit(true);
    try {
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) return;

        const eventData = eventDocSnap.data();
        const currentCovoit = eventData.covoiturage || { voitures: [], recherchePlace: [] };
        const voitures = currentCovoit.voitures || [];

        const updatedVoitures = voitures.map(voiture => {
          if (voiture.id === voitureId) {
            const cleanP = (voiture.passengers || voiture.passagers || []).filter(p => p.uid !== user.uid);
            return {
              ...voiture,
              passengers: cleanP
            };
          }
          return voiture;
        });

        transaction.update(eventRef, {
          covoiturage: {
            ...currentCovoit,
            voitures: updatedVoitures
          }
        });
      });

    } catch (err) {
      console.error("EventDetails - Erreur handleQuitterVoiture :", err);
      emitToast('agendaToasts.carpoolLeaveError');
    } finally {
      setSubmittingCovoit(false);
    }
  };

  const handleRetirerVoiture = async (voitureId) => {
    if (!user?.uid) return;

    // Détection préalable de tiers dans le véhicule pour boîte de confirmation préventive
    const currentCars = event?.covoiturage?.voitures || [];
    const targetCar = currentCars.find(v => v.id === voitureId);
    if (targetCar) {
      const thirdPartyItems = (targetCar.passengers || targetCar.passagers || []).filter(p => p && p.uid !== user.uid);
      if (thirdPartyItems.length > 0) {
        const passCount = thirdPartyItems.filter(p => p.isPassenger !== false).length;
        const instCount = thirdPartyItems.reduce((sum, p) => sum + (readPassengerBulkyCount(p, 0) || (p.isPassenger === false ? 1 : 0)), 0);
        const warningMsg = buildDriverDepartureWarningMessage({
          passengersCount: passCount,
          instrumentsCount: instCount,
          hasThirdParty: true
        }, tr);
        const isConfirmed = await confirm({
          title: tr('eventCarpoolUi.confirmRemoveCarTitle'),
          message: warningMsg,
          confirmText: tr('eventCarpoolUi.confirmRemoveCarBtn'),
          cancelText: tr('eventCarpoolUi.confirmCancelBtn'),
          variant: 'warning'
        });
        if (!isConfirmed) return;
      }
    }

    setSubmittingCovoit(true);
    try {
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) return;

        const eventData = eventDocSnap.data();
        const currentCovoit = eventData.covoiturage || { voitures: [], recherchePlace: [] };
        const voitures = currentCovoit.voitures || [];

        const voitureToDelete = voitures.find(v => v.id === voitureId);
        if (!voitureToDelete) return;

        const passengersToQueue = (voitureToDelete.passengers || voitureToDelete.passagers || []).filter(p => p && p.uid !== user.uid);
        
        let recherchePlace = [...(currentCovoit.recherchePlace || [])];
        let currentInscriptions = [...(eventData.inscriptions || [])];

        passengersToQueue.forEach(p => {
          const isPhysical = p.isPassenger !== false;
          const hasInst = Boolean(p.isPassenger === false || readPassengerBulkyCount(p, 0) > 0);
          const existingIdx = recherchePlace.findIndex(r => r.uid === p.uid);

          if (existingIdx >= 0) {
            recherchePlace[existingIdx] = {
              ...recherchePlace[existingIdx],
              cherchePassager: recherchePlace[existingIdx].cherchePassager || isPhysical,
              chercheInstrument: recherchePlace[existingIdx].chercheInstrument || hasInst,
              doitRentrerDirect: recherchePlace[existingIdx].doitRentrerDirect || Boolean(p.doitRentrerDirect)
            };
          } else {
            recherchePlace.push({
              uid: p.uid,
              nom: p.nom || p.name || tr('eventCarpoolUi.memberFallback'),
              cherchePassager: isPhysical,
              chercheInstrument: hasInst,
              doitRentrerDirect: Boolean(p.doitRentrerDirect),
              ...(p.isInvite ? { isInvite: true } : {})
            });
          }

          if (!p.isInvite) {
            currentInscriptions = currentInscriptions.map(ins => {
              if (ins.userId === p.uid && ins.transport !== 'cherche_place' && ins.transport !== 'cherche') {
                return {
                  ...ins,
                  transport: 'cherche_place'
                };
              }
              return ins;
            });
          }
        });

        const updatedVoitures = voitures.filter(v => v.id !== voitureId);

        const updatedInscriptions = currentInscriptions.map(ins => {
          if (ins.userId === user.uid) {
            return {
              ...ins,
              demandeRemboursementKm: false
            };
          }
          return ins;
        });

        transaction.update(eventRef, {
          covoiturage: { ...currentCovoit, voitures: updatedVoitures, recherchePlace },
          inscriptions: updatedInscriptions
        });
      });

      emitToast('agendaToasts.carpoolRemovedSuccess');
    } catch (err) {
      console.error("EventDetails - Erreur handleRetirerVoiture :", err);
      emitToast('agendaToasts.carpoolRemoveError');
    } finally {
      setSubmittingCovoit(false);
    }
  };

  const handleToggleRemboursement = async (e) => {
    const newValue = e.target.checked;
    setDemandeRemboursementKm(newValue);

    if (!user?.uid) return;

    setSubmittingCovoit(true);
    try {
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) return;

        const eventData = eventDocSnap.data();
        const currentInscriptions = eventData.inscriptions || [];
        
        const updatedInscriptions = currentInscriptions.map(ins => {
          if (ins.userId === user.uid) {
            return {
              ...ins,
              demandeRemboursementKm: newValue
            };
          }
          return ins;
        });

        transaction.update(eventRef, {
          inscriptions: updatedInscriptions
        });
      });
    } catch (err) {
      console.error("EventDetails - Erreur handleToggleRemboursement :", err);
      emitToast('agendaToasts.carpoolReimbursementError');
      setDemandeRemboursementKm(!newValue);
    } finally {
      setSubmittingCovoit(false);
    }
  };

  const handleChercherPlace = async (options = {}) => {
    if (!user?.uid) return;
    const { cherchePassager = true, chercheInstrument = false, doitRentrerDirect = false } = options;

    setSubmittingCovoit(true);
    try {
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) return;

        const eventData = eventDocSnap.data();
        const currentCovoit = eventData.covoiturage || { voitures: [], recherchePlace: [] };
        let recherchePlace = currentCovoit.recherchePlace || [];
        const voitures = currentCovoit.voitures || [];

        // Retirer existing entry to autoriser mise à jour de type
        recherchePlace = recherchePlace.filter(p => p.uid !== user.uid);

        const updatedVoitures = voitures.map(voiture => ({
          ...voiture,
          passengers: (voiture.passengers || voiture.passagers || []).filter(p => p.uid !== user.uid)
        }));

        recherchePlace.push({
          uid: user.uid,
          nom: `${profileData?.prenom} ${profileData?.nom}`,
          cherchePassager: !!cherchePassager,
          chercheInstrument: !!chercheInstrument,
          doitRentrerDirect: Boolean(doitRentrerDirect)
        });

        const currentInscriptions = eventData.inscriptions || [];
        const updatedInscriptions = currentInscriptions.map(ins => {
          if (ins.userId === user.uid) {
            return { ...ins, transport: 'cherche' };
          }
          return ins;
        });

        transaction.update(eventRef, {
          covoiturage: { ...currentCovoit, voitures: updatedVoitures, recherchePlace },
          inscriptions: updatedInscriptions
        });
      });

    } catch (err) {
      console.error("EventDetails - Erreur handleChercherPlace :", err);
      emitToast('agendaToasts.carpoolWaitlistError');
    } finally {
      setSubmittingCovoit(false);
    }
  };

  const handleAnnulerCherchePlace = async () => {
    if (!user?.uid) return;

    setSubmittingCovoit(true);
    try {
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) return;

        const eventData = eventDocSnap.data();
        const currentCovoit = eventData.covoiturage || { voitures: [], recherchePlace: [] };
        const recherchePlace = (currentCovoit.recherchePlace || []).filter(p => p.uid !== user.uid);

        transaction.update(eventRef, {
          covoiturage: {
            ...currentCovoit,
            recherchePlace: recherchePlace
          }
        });
      });

    } catch (err) {
      console.error("EventDetails - Erreur handleAnnulerCherchePlace :", err);
      emitToast('agendaToasts.carpoolCancelSearchError');
    } finally {
      setSubmittingCovoit(false);
    }
  };

  const handleAssignPassenger = async (voitureId, passengerUid, passengerNom, isInvite) => {
    setSubmittingCovoit(true);
    try {
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) {
          throw new Error(tr('eventCarpoolUi.errEventNotFound'));
        }

        const eventData = eventDocSnap.data();
        const currentCovoit = eventData.covoiturage || { voitures: [], recherchePlace: [] };
        const voitures = currentCovoit.voitures || [];
        const recherchePlace = currentCovoit.recherchePlace || [];

        const freshVoiture = voitures.find(v => v.id === voitureId);
        if (!freshVoiture) {
          throw new Error(tr('eventCarpoolUi.errCarUnavailable'));
        }

        const cleanPassengers = (freshVoiture.passengers || []).filter(p => p.uid !== passengerUid);
        const candidatePassenger = {
          uid: passengerUid,
          nom: passengerNom,
          isPassenger: true,
          ...buildPassengerBulkyCountFields(0),
          isInvite: !!isInvite
        };

        const freshSimulatedCar = {
          ...freshVoiture,
          passengers: [...cleanPassengers, candidatePassenger]
        };

        const freshStatus = calculateCarStatus(freshSimulatedCar, { 
          enableCarpoolReimbursement: !!eventData.enableCarpoolReimbursement, 
          reimbursementRule: eventData.reimbursementRule || 'full_cars_only' 
        });

        if (freshStatus.isOverbooked) {
          throw new Error(tr('eventCarpoolUi.errCarNoSpaceLeft'));
        }

        // Mise à jour de la liste des voitures
        const updatedVoitures = voitures.map(v => {
          if (v.id === voitureId) {
            return {
              ...v,
              passengers: [...cleanPassengers, candidatePassenger]
            };
          }
          return v;
        });

        // Retirer de la liste d'attente si présent
        const updatedRecherchePlace = recherchePlace.filter(p => p.uid !== passengerUid);

        // Mettre à jour les inscriptions s'il s'agit d'un membre (pas d'un invité externe)
        let updatedInscriptions = eventData.inscriptions || [];
        if (!isInvite) {
          updatedInscriptions = updatedInscriptions.map(ins => {
            if (ins.userId === passengerUid) {
              return { ...ins, transport: 'covoit' };
            }
            return ins;
          });
        }

        transaction.update(eventRef, {
          covoiturage: { ...currentCovoit, voitures: updatedVoitures, recherchePlace: updatedRecherchePlace },
          inscriptions: updatedInscriptions
        });
      });
    } catch (err) {
      console.error("Erreur d'assignation du passager :", err);
      emitToast('agendaToasts.carpoolAssignError', err?.message || '');
    } finally {
      setSubmittingCovoit(false);
    }
  };

  const handleRemovePassenger = async (voitureId, passengerUid) => {
    setSubmittingCovoit(true);
    try {
      const eventRef = doc(db, 'events', event.id);

      await runTransaction(db, async (transaction) => {
        const eventDocSnap = await transaction.get(eventRef);
        if (!eventDocSnap.exists()) return;

        const eventData = eventDocSnap.data();
        const currentCovoit = eventData.covoiturage || { voitures: [], recherchePlace: [] };
        const voitures = currentCovoit.voitures || [];

        const voiture = voitures.find(v => v.id === voitureId);
        if (!voiture) return;

        // Déterminer si le passager est un invité
        const passengerObj = (voiture.passengers || []).find(p => p.uid === passengerUid);
        const isInvite = passengerObj ? !!passengerObj.isInvite : false;

        const cleanP = (voiture.passengers || []).filter(p => p.uid !== passengerUid);

        const updatedVoitures = voitures.map(v => {
          if (v.id === voitureId) {
            return {
              ...v,
              passengers: cleanP
            };
          }
          return v;
        });

        // Mettre à jour les inscriptions s'il s'agissait d'un membre
        let updatedInscriptions = eventData.inscriptions || [];
        if (!isInvite) {
          updatedInscriptions = updatedInscriptions.map(ins => {
            if (ins.userId === passengerUid) {
              return { ...ins, transport: '' }; // réinitialiser
            }
            return ins;
          });
        }

        transaction.update(eventRef, {
          covoiturage: {
            ...currentCovoit,
            voitures: updatedVoitures
          },
          inscriptions: updatedInscriptions
        });
      });
    } catch (err) {
      console.error("Error removing passenger:", err);
      emitToast('agendaToasts.carpoolRemovePassengerError');
    } finally {
      setSubmittingCovoit(false);
    }
  };

  const handleSendCarMessage = async (voitureId, messageText) => {
    if (!user?.uid || !messageText?.trim() || !event?.id) return;

    const newMsg = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      senderId: user.uid,
      senderName: `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || tr('eventCarpoolUi.memberFallback'),
      text: messageText.trim(),
      createdAt: new Date().toISOString()
    };

    const eventRef = doc(db, 'events', event.id);
    await runTransaction(db, async (transaction) => {
      const eventDocSnap = await transaction.get(eventRef);
      if (!eventDocSnap.exists()) return;

      const eventData = eventDocSnap.data();
      const currentCovoit = eventData.covoiturage || { voitures: [], recherchePlace: [] };
      const voitures = (currentCovoit.voitures || []).map((v) => {
        if (v.id === voitureId) {
          return {
            ...v,
            messages: [...(v.messages || []), newMsg]
          };
        }
        return v;
      });

      transaction.update(eventRef, {
        covoiturage: {
          ...currentCovoit,
          voitures
        }
      });
    });
  };

  return {
    showProposerForm,
    setShowProposerForm,
    voitureForm,
    setVoitureForm,
    joiningVoitureId,
    setJoiningVoitureId,
    joinForm,
    setJoinForm,
    submittingCovoit,
    handleProposerVoiture,
    handleConfirmJoin,
    handleQuitterVoiture,
    handleRetirerVoiture,
    handleToggleRemboursement,
    handleChercherPlace,
    handleAnnulerCherchePlace,
    handleAssignPassenger,
    handleRemovePassenger,
    handleSendCarMessage
  };
}
