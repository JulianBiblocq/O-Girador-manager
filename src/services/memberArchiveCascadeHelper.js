/**
 * Calcul pur du nettoyage RSVP, covoiturage et plan de scène lors de l'archivage d'un membre.
 * Extrait de `memberArchiveService.js` (protocole anti-monolithe).
 */

import { readPassengerBulkyCount } from '../utils/carpoolBulkyUtils.js';

/**
 * Calcule le patch Firestore à appliquer sur un événement futur pour retirer les UIDs ciblés,
 * tout en rebasculant les passagers tiers orphelins dans la file `recherchePlace`.
 * Retourne `null` si aucun membre ciblé n'est présent sur cet événement.
 */
export function computeEventArchiveCleanupPayload(eventData, userIdsToRemove = []) {
  const targetIdsSet = new Set(userIdsToRemove);
  const rawInscriptions = Array.isArray(eventData?.inscriptions) ? eventData.inscriptions : [];
  const rawCovoit = eventData?.covoiturage || { voitures: [], recherchePlace: [] };
  const rawVoitures = Array.isArray(rawCovoit.voitures) ? rawCovoit.voitures : [];
  const rawRecherche = Array.isArray(rawCovoit.recherchePlace) ? rawCovoit.recherchePlace : [];
  const rawPlacements = eventData?.stageLayout?.placements || {};

  const hasInscriptions = rawInscriptions.some((ins) => targetIdsSet.has(ins.userId) || targetIdsSet.has(ins.uid));
  const hasDriver = rawVoitures.some((v) => targetIdsSet.has(v.chauffeurId));
  const hasPassenger = rawVoitures.some((v) => (v.passengers || v.passagers || []).some((p) => p && targetIdsSet.has(p.uid)));
  const hasRecherche = rawRecherche.some((r) => r && targetIdsSet.has(r.uid));
  const hasPlacement = Object.keys(rawPlacements).some((uid) => targetIdsSet.has(uid));

  if (!hasInscriptions && !hasDriver && !hasPassenger && !hasRecherche && !hasPlacement) {
    return null;
  }

  let updatedInscriptions = [...rawInscriptions];
  let updatedVoitures = [...rawVoitures];
  let updatedRecherche = [...rawRecherche];

  for (const uid of userIdsToRemove) {
    const driverCar = updatedVoitures.find((v) => v.chauffeurId === uid);
    if (driverCar) {
      const thirdPartyItems = (driverCar.passengers || driverCar.passagers || []).filter(
        (p) => p && !targetIdsSet.has(p.uid)
      );

      thirdPartyItems.forEach((p) => {
        const isPhysicalPassenger = p.isPassenger !== false;
        const hasBulkyInstruments = Boolean(p.isPassenger === false || readPassengerBulkyCount(p, 0) > 0);
        const existingIdx = updatedRecherche.findIndex((r) => r.uid === p.uid);

        if (existingIdx >= 0) {
          updatedRecherche[existingIdx] = {
            ...updatedRecherche[existingIdx],
            cherchePassager: updatedRecherche[existingIdx].cherchePassager || isPhysicalPassenger,
            chercheInstrument: updatedRecherche[existingIdx].chercheInstrument || hasBulkyInstruments,
            doitRentrerDirect: updatedRecherche[existingIdx].doitRentrerDirect || Boolean(p.doitRentrerDirect)
          };
        } else {
          updatedRecherche.push({
            uid: p.uid,
            nom: p.nom || p.name || 'Membre',
            cherchePassager: isPhysicalPassenger,
            chercheInstrument: hasBulkyInstruments,
            doitRentrerDirect: Boolean(p.doitRentrerDirect),
            ...(p.isInvite ? { isInvite: true } : {})
          });
        }

        if (!p.isInvite) {
          updatedInscriptions = updatedInscriptions.map((ins) => (
            ins.userId === p.uid && ins.transport !== 'cherche_place' && ins.transport !== 'cherche'
              ? { ...ins, transport: 'cherche_place' }
              : ins
          ));
        }
      });

      updatedVoitures = updatedVoitures.filter((v) => v.chauffeurId !== uid);
    }

    updatedVoitures = updatedVoitures.map((v) => {
      const passengers = v.passengers || v.passagers || [];
      if (!passengers.some((p) => p && p.uid === uid)) return v;
      return { ...v, passengers: passengers.filter((p) => p && p.uid !== uid) };
    });

    updatedRecherche = updatedRecherche.filter((r) => r && r.uid !== uid);
  }

  updatedInscriptions = updatedInscriptions.filter(
    (ins) => !targetIdsSet.has(ins.userId) && !targetIdsSet.has(ins.uid)
  );

  let updatedStageLayout = eventData?.stageLayout ? { ...eventData.stageLayout } : null;
  if (updatedStageLayout && updatedStageLayout.placements) {
    const cleanPlacements = { ...updatedStageLayout.placements };
    let hasPlacementsModified = false;
    userIdsToRemove.forEach((uid) => {
      if (cleanPlacements[uid]) {
        delete cleanPlacements[uid];
        hasPlacementsModified = true;
      }
    });
    if (hasPlacementsModified) {
      updatedStageLayout.placements = cleanPlacements;
    }
  }

  const updatePayload = {
    inscriptions: updatedInscriptions,
    covoiturage: {
      ...rawCovoit,
      voitures: updatedVoitures,
      recherchePlace: updatedRecherche
    }
  };
  if (updatedStageLayout) {
    updatePayload.stageLayout = updatedStageLayout;
  }
  return updatePayload;
}
