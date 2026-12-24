/**
 * Service de synchronisation bidirectionnelle entre le Pôle Diffusion (`gigs_pipeline`)
 * et l'Agenda associatif (`/events`).
 * Toutes les requêtes `/events` sont filtrées par `groupId` en conformité stricte avec `firestore.rules`.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp
} from 'firebase/firestore';
import { normalizeGigStatus, isGigConfirmedStatus } from '../utils/diffusionUtils.js';

/**
 * Supprime le préfixe visuel `[OPTION] - ` d'un titre d'événement lors de la confirmation.
 */
export function stripOptionPrefix(title = '') {
  return String(title || '').replace(/^\[OPTION\]\s*[-–—:]?\s*/i, '').trim();
}

/**
 * Assemble la chaîne d'horaires logistiques depuis les champs d'un dossier Diffusion.
 */
export function formatGigLogisticsHoraires(gig = {}) {
  const parts = [];
  if (gig.heureArrivee) parts.push(`Arrivée: ${gig.heureArrivee}`);
  if (gig.heureBalances) parts.push(`Balances: ${gig.heureBalances}`);
  if (gig.heurePassage) parts.push(`Passage: ${gig.heurePassage}`);
  return parts.join(' | ');
}

/**
 * Construit le patch de synchronisation vers `/events/{eventId}` à partir d'un dossier Diffusion.
 */
export function buildLinkedEventSyncPatch(gig = {}, existingEvent = {}) {
  const patch = {};
  const normalizedStatus = normalizeGigStatus(gig.status);
  const baseName = String(gig.eventName || '').trim() || stripOptionPrefix(existingEvent.titre || '');

  if (gig.date) patch.date = gig.date;
  if (gig.location !== undefined) patch.lieu = String(gig.location || '').trim();
  const horaires = formatGigLogisticsHoraires(gig);
  if (horaires) patch.horairesPassages = horaires;
  if (gig.amount !== undefined && gig.amount !== '') {
    const parsed = parseFloat(gig.amount);
    if (Number.isFinite(parsed) && parsed >= 0) {
      patch.montantRecette = parsed;
      const prevLines = Array.isArray(existingEvent.budgetRecettes) ? existingEvent.budgetRecettes : [];
      if (parsed === 0) {
        patch.budgetRecettes = [];
      } else {
        const firstLine = prevLines[0] || {};
        patch.budgetRecettes = [{
          id: firstLine.id || '1',
          libelle: firstLine.libelle || firstLine.intitule || 'Prestation',
          montant: parsed
        }];
      }
    }
  }

  if (normalizedStatus === '7_annule') {
    patch.status = 'annule';
    patch.isOption = false;
    patch.montantRecette = 0;
    patch.budgetRecettes = [];
    if (baseName) patch.titre = stripOptionPrefix(baseName);
  } else if (isGigConfirmedStatus(normalizedStatus)) {
    patch.isOption = false;
    patch.status = 'confirme';
    if (baseName) patch.titre = stripOptionPrefix(baseName);
  } else if (baseName) {
    patch.titre = existingEvent.isOption !== false ? `[OPTION] - ${stripOptionPrefix(baseName)}` : stripOptionPrefix(baseName);
  }

  return patch;
}

/**
 * Résout l'identifiant d'événement lié (avec filtre `groupId` obligatoire) et nettoie un `eventId` orphelin
 * si l'événement a été supprimé côté Agenda.
 */
export async function findOrRepairLinkedEventId(db, { gig, groupId }) {
  if (!db || !gig?.id) return null;
  const cleanGroupId = String(groupId || gig.groupId || '').trim();

  const directEventId = gig.eventId || gig.linkedEventId || null;
  if (directEventId) {
    const directSnap = await getDoc(doc(db, 'events', directEventId));
    if (directSnap.exists()) {
      return directEventId;
    }
    // Nettoyage automatique de la référence orpheline pour débloquer le bouclier anti-doublon
    await updateDoc(doc(db, 'gigs_pipeline', gig.id), {
      eventId: null,
      updatedAt: serverTimestamp()
    }).catch(() => {});
  }

  if (!cleanGroupId) return null;
  const eventsRef = collection(db, 'events');
  const q1 = query(eventsRef, where('groupId', '==', cleanGroupId), where('gigId', '==', gig.id));
  const snap1 = await getDocs(q1);
  if (!snap1.empty) {
    const foundId = snap1.docs[0].id;
    await updateDoc(doc(db, 'gigs_pipeline', gig.id), { eventId: foundId, updatedAt: serverTimestamp() }).catch(() => {});
    return foundId;
  }

  const q2 = query(eventsRef, where('groupId', '==', cleanGroupId), where('createdFromGigId', '==', gig.id));
  const snap2 = await getDocs(q2);
  if (!snap2.empty) {
    const foundId = snap2.docs[0].id;
    await updateDoc(doc(db, 'gigs_pipeline', gig.id), { eventId: foundId, updatedAt: serverTimestamp() }).catch(() => {});
    return foundId;
  }

  return null;
}

/**
 * Charge l'identifiant et les données actuelles de l'événement Agenda lié à un dossier Diffusion.
 */
export async function getLinkedEventForGig(db, { gig, groupId }) {
  if (!db || !gig?.id) return null;
  try {
    const eventId = await findOrRepairLinkedEventId(db, { gig, groupId });
    if (!eventId) return null;
    const evtSnap = await getDoc(doc(db, 'events', eventId));
    if (!evtSnap.exists()) return null;
    return { eventId, eventData: evtSnap.data() || {} };
  } catch (err) {
    console.warn('gigAgendaSyncService - Lecture événement lié ignorée :', err);
    return null;
  }
}

/**
 * Répercute une modification ou un changement de statut Diffusion sur l'événement Agenda lié.
 */
export async function syncGigToLinkedEvent(db, { gig, groupId }) {
  if (!db || !gig?.id) return null;
  try {
    const eventId = await findOrRepairLinkedEventId(db, { gig, groupId });
    if (!eventId) return null;
    const evtRef = doc(db, 'events', eventId);
    const evtSnap = await getDoc(evtRef);
    if (!evtSnap.exists()) return null;

    const patch = buildLinkedEventSyncPatch(gig, evtSnap.data() || {});
    if (Object.keys(patch).length === 0) return eventId;

    await updateDoc(evtRef, { ...patch, updatedAt: serverTimestamp() });
    return eventId;
  } catch (err) {
    console.warn('gigAgendaSyncService - Synchronisation événement ignorée :', err);
    return null;
  }
}

/**
 * Nettoie l'événement Agenda lié lors de la suppression d'un dossier Diffusion
 * (supprime si encore simple option, sinon marque annulé pour éviter toute date fantôme).
 */
export async function cleanupLinkedEventOnGigDelete(db, { gig, groupId }) {
  if (!db || !gig?.id) return { action: 'none' };
  try {
    const eventId = await findOrRepairLinkedEventId(db, { gig, groupId });
    if (!eventId) return { action: 'none' };
    const evtRef = doc(db, 'events', eventId);
    const evtSnap = await getDoc(evtRef);
    if (!evtSnap.exists()) return { action: 'none' };

    const evtData = evtSnap.data() || {};
    if (evtData.isOption === true) {
      await deleteDoc(evtRef);
      return { action: 'deleted', eventId };
    }
    await updateDoc(evtRef, {
      status: 'annule',
      isOption: false,
      gigId: null,
      updatedAt: serverTimestamp()
    });
    return { action: 'cancelled', eventId };
  } catch (err) {
    console.warn('gigAgendaSyncService - Nettoyage événement lors de suppression gig ignoré :', err);
    return { action: 'error' };
  }
}

/**
 * Détache `eventId: null` sur `gigs_pipeline/{gigId}` lorsqu'un événement lié est supprimé côté Agenda.
 */
export async function unlinkGigOnAgendaEventDelete(db, event) {
  const targetGigId = event?.gigId || event?.createdFromGigId || null;
  if (!db || !targetGigId) return false;
  try {
    await updateDoc(doc(db, 'gigs_pipeline', targetGigId), {
      eventId: null,
      updatedAt: serverTimestamp()
    });
    return true;
  } catch (err) {
    console.warn('gigAgendaSyncService - Nettoyage eventId sur gig ignoré :', err);
    return false;
  }
}
