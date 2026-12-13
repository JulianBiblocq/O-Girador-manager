/**
 * Fonctions pures de calcul d'occupation des véhicules et de jauge globale du convoi.
 * Extraites de `useEventCarpool.js` (protocole Boy-Scout / loi anti-monolithe).
 */

import {
  readCarTrunkBulkyCapacity,
  readPassengerBulkyCount
} from './carpoolBulkyUtils.js';

/**
 * Calcule le taux de remplissage et l'éligibilité au défraiement d'un véhicule.
 *
 * @param {Object} car Véhicule déclaré dans le covoiturage
 * @param {Object} [associationSettings] Paramètres de remboursement de l'association
 * @returns {Object} Indicateurs d'occupation et d'éligibilité
 */
export const calculateCarStatus = (car, associationSettings) => {
  const passengers = car?.passengers || car?.passagers || [];

  const totalBulky = passengers.reduce((sum, p) => sum + readPassengerBulkyCount(p, 0), 0);
  const trunkCapacity = readCarTrunkBulkyCapacity(car, 0);
  const bulkyInTrunk = Math.min(totalBulky, trunkCapacity);
  const bulkyOnSeats = Math.max(0, totalBulky - bulkyInTrunk);

  const physicalPassengers = passengers.reduce((sum, p) => sum + (p?.isPassenger ? 1 : 0), 0);

  // Prise en compte des places réservées hors-association (caméraman, technicien...)
  const placesReserveesExternes = Number(car?.placesReserveesExternes) || 0;
  const motifReserveesExternes = car?.motifReserveesExternes || '';

  const occupiedSeats = physicalPassengers + bulkyOnSeats + placesReserveesExternes;
  const availableSeats = (Number(car?.passengerSeats) || 0) - occupiedSeats;

  const isFull = availableSeats === 0;

  let isEligibleForReimbursement = false;
  if (associationSettings?.enableCarpoolReimbursement !== false) {
    const rule = associationSettings?.reimbursementRule || 'full_cars_only';
    if (rule === 'all_drivers') {
      isEligibleForReimbursement = true;
    } else {
      isEligibleForReimbursement = isFull;
    }
  }

  const isOverbooked = availableSeats < 0;

  return {
    totalBulky,
    totalAlfayas: totalBulky,
    bulkyInTrunk,
    alfayasInTrunk: bulkyInTrunk,
    bulkyOnSeats,
    alfayasOnSeats: bulkyOnSeats,
    trunkCapacity,
    physicalPassengers,
    placesReserveesExternes,
    motifReserveesExternes,
    occupiedSeats,
    availableSeats,
    isFull,
    isEligibleForReimbursement,
    isOverbooked
  };
};

/**
 * Calcule la jauge de besoin en transport vs l'offre actuelle en convoi.
 * Permet d'ouvrir plusieurs voitures proportionnellement au nombre d'inscrits en attente.
 *
 * @param {Object} event Événement Firestore
 * @param {Array} [voituresList=[]] Liste des voitures déclarées
 * @returns {Object} { demandeTransport, offreTransport, hasCarWithAvailableSeats, isCapacitySufficient }
 */
export const calculateCarpoolGauge = (event, voituresList = []) => {
  const safeVoitures = Array.isArray(voituresList) ? voituresList : [];
  const presentInscriptions = (event?.inscriptions || []).filter((ins) => ins.status === 'present');

  // Membres nécessitant une place en convoi
  const seekersFromInscriptions = presentInscriptions.filter((ins) => {
    if (safeVoitures.some((v) => v.chauffeurId === ins.userId)) return false;
    if (ins.transport === 'autonome' || (ins.transport === 'propre' && !ins.demandeRemboursementKm)) return false;
    return true;
  }).length;

  const inscriptionUserIds = new Set(presentInscriptions.map((ins) => ins.userId));
  const seekersFromQueue = (event?.covoiturage?.recherchePlace || []).filter(
    (p) => !inscriptionUserIds.has(p.uid) && p.cherchePassager !== false
  ).length;

  const externalGuests = (event?.invitesExternes || []).length;
  const demandeTransport = seekersFromInscriptions + seekersFromQueue + externalGuests;

  // Offre totale nette en places passagers dans les voitures existantes
  const offreTransport = safeVoitures.reduce((sum, v) => {
    const seats = Number(v.passengerSeats) || 0;
    const ext = Number(v.placesReserveesExternes) || 0;
    return sum + Math.max(0, seats - ext);
  }, 0);

  const hasCarWithAvailableSeats = safeVoitures.some((v) => {
    const status = calculateCarStatus(v, { enableCarpoolReimbursement: event?.enableCarpoolReimbursement !== false });
    return status.availableSeats > 0;
  });

  return {
    demandeTransport,
    offreTransport,
    hasCarWithAvailableSeats,
    isCapacitySufficient: offreTransport >= demandeTransport && hasCarWithAvailableSeats
  };
};
