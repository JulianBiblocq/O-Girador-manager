/**
 * Calcul unifié du covoiturage, des indemnités kilométriques et des dépenses directes d'événements.
 * Partagé entre Dashboard, Grand Livre, Événements et Remboursements Km.
 */

import { parseAmountFloat, toCents, fromCents } from './treasuryMathUtils.js';
import { readCarTrunkBulkyCapacity, readPassengerBulkyCount } from './carpoolBulkyUtils.js';

/**
 * Calcule le taux de remplissage et l'éligibilité au défraiement d'un véhicule de covoiturage.
 * Prend en compte les passagers physiques, les instruments volumineux sur sièges et les places externes réservées.
 *
 * @param {Object} car Objet véhicule dans `event.covoiturage.voitures`
 * @param {Object} associationSettings Paramètres de l'association
 * @returns {{ isFull: boolean, isEligibleForReimbursement: boolean }} État d'éligibilité
 */
export function calculateCarStatusUnified(car, associationSettings) {
  const passengers = Array.isArray(car?.passengers) ? car.passengers : [];
  const totalBulky = passengers.reduce((sum, p) => sum + readPassengerBulkyCount(p, 0), 0);
  const trunkCap = readCarTrunkBulkyCapacity(car, 0);
  const bulkyInTrunk = Math.min(totalBulky, trunkCap);
  const bulkyOnSeats = totalBulky - bulkyInTrunk;
  const physicalPassengers = passengers.reduce((sum, p) => sum + (p?.isPassenger ? 1 : 0), 0);
  const externalSeats = Number(car?.placesReserveesExternes) || 0;
  const occupiedSeats = physicalPassengers + bulkyOnSeats + externalSeats;
  const availableSeats = (Number(car?.passengerSeats) || 0) - occupiedSeats;
  const isFull = availableSeats <= 0;

  let isEligibleForReimbursement = false;
  if (associationSettings?.enableCarpoolReimbursement !== false) {
    const rule = associationSettings?.reimbursementRule || 'full_cars_only';
    isEligibleForReimbursement = rule === 'all_drivers' ? true : isFull;
  }
  return { isFull, isEligibleForReimbursement };
}

/**
 * Collecte la liste unifiée des conducteurs (convoi + transport individuel) d'un événement,
 * avec montant calculé en centimes entiers et état de remboursement persisté sur l'événement.
 *
 * @param {Object} event Document événement Firestore
 * @param {Object} associationSettings Paramètres de l'association
 * @returns {Array<Object>} Liste des conducteurs évalués
 */
export function collectEventKilometricDrivers(event, associationSettings) {
  if (!event) return [];
  const distance = parseAmountFloat(event.distanceAllerRetourKm);
  if (distance <= 0) return [];

  const indemniteKm = parseAmountFloat(associationSettings?.indemniteKilometrique);
  const enableReimbursement = associationSettings?.enableCarpoolReimbursement !== false;
  const persistedMap = event.kmReimbursements && typeof event.kmReimbursements === 'object'
    ? event.kmReimbursements
    : {};
  const inscriptions = Array.isArray(event.inscriptions) ? event.inscriptions : [];

  const drivers = [];
  const seenIds = new Set();

  // 1. Conducteurs déclarés dans le convoi
  const voitures = Array.isArray(event.covoiturage?.voitures) ? event.covoiturage.voitures : [];
  voitures.forEach((voiture) => {
    if (!voiture?.chauffeurId || seenIds.has(voiture.chauffeurId)) return;
    seenIds.add(voiture.chauffeurId);
    const carStatus = calculateCarStatusUnified(voiture, associationSettings);
    const userIns = inscriptions.find((ins) => ins.userId === voiture.chauffeurId);
    const wantsRefund = userIns?.status === 'present' && userIns?.demandeRemboursementKm === true;
    const isEligible = Boolean(enableReimbursement && indemniteKm > 0 && carStatus.isEligibleForReimbursement && wantsRefund);
    const refundCents = isEligible ? toCents(distance * indemniteKm) : 0;
    const paidEntry = persistedMap[voiture.chauffeurId];

    drivers.push({
      id: voiture.chauffeurId,
      nom: voiture.chauffeurNom || userIns?.userName || userIns?.nom || 'Membre',
      type: 'convoi',
      distance,
      isEligible,
      refundCents,
      refundAmount: fromCents(refundCents),
      isPaid: Boolean(paidEntry?.paid === true),
      transactionId: paidEntry?.transactionId || null
    });
  });

  // 2. Conducteurs individuels présents (hors statut autonome)
  inscriptions.forEach((ins) => {
    if (!ins?.userId || seenIds.has(ins.userId)) return;
    const isValidDriverMode = ins.transport !== 'autonome' && (ins.transport === 'propose_voiture' || ins.transport === 'propre');
    if (ins.status === 'present' && isValidDriverMode && ins.demandeRemboursementKm === true) {
      seenIds.add(ins.userId);
      const isEligible = Boolean(enableReimbursement && indemniteKm > 0);
      const refundCents = isEligible ? toCents(distance * indemniteKm) : 0;
      const paidEntry = persistedMap[ins.userId];

      drivers.push({
        id: ins.userId,
        nom: ins.userName || ins.nom || 'Membre',
        type: 'individuel',
        distance,
        isEligible,
        refundCents,
        refundAmount: fromCents(refundCents),
        isPaid: Boolean(paidEntry?.paid === true),
        transactionId: paidEntry?.transactionId || null
      });
    }
  });

  return drivers;
}

/**
 * Calcule le total des dépenses directes d'un événement en centimes entiers
 * (priorité à `budgetDepenses`, repli rétrocompatible sur `montantDepense`).
 *
 * @param {Object} event Document événement Firestore
 * @returns {number} Montant des dépenses en centimes entiers
 */
export function computeEventExpensesCents(event) {
  if (!event) return 0;
  if (Array.isArray(event.budgetDepenses) && event.budgetDepenses.length > 0) {
    return event.budgetDepenses.reduce((sum, item) => sum + Math.max(0, toCents(item?.montant)), 0);
  }
  return Math.max(0, toCents(event.montantDepense));
}
