/**
 * Service d'auto-alimentation non destructive du carnet CRM (`contacts_diffusion`)
 * lorsqu'un dossier `gigs_pipeline` atteint un statut confirmé (`4_contrat`, `5_facture`, `6_paye`).
 */

import { collection, doc, getDoc, getDocs, updateDoc, serverTimestamp } from 'firebase/firestore';
import { isGigConfirmedStatus } from '../utils/diffusionUtils.js';
import { resolveCurrencyCode, toIsoDateString } from '../utils/treasuryMathUtils.js';
import {
  computeLastTarif,
  extractHistoryYear,
  findMatchingContactForGig,
  foldHistoryKey,
  mergeHistoryYears,
  normalizeHistoricalPrestations,
  normalizeTarifAmount
} from '../utils/diffusionHistoryUtils.js';

/**
 * Construit le patch d'enrichissement d'une fiche contact à partir d'un dossier confirmé.
 * Fonction pure testable unitairement : retourne `null` si le dossier n'est pas confirmé.
 */
export function buildContactEnrichmentPatchFromGig(contact = {}, gig = {}, defaultCurrency = 'EUR') {
  if (!gig || !isGigConfirmedStatus(gig.status)) return null;
  const gigYear = extractHistoryYear(toIsoDateString(gig.date));
  const patch = {
    historique_relation: 'deja_joue',
    annees_historique: mergeHistoryYears(contact?.annees_historique, gigYear)
  };

  const amount = normalizeTarifAmount(gig.amount);
  if (typeof amount === 'number' && amount > 0) {
    const currency = String(defaultCurrency || 'EUR').trim().toUpperCase() || 'EUR';
    const eventName = String(gig.eventName || '').trim();
    const eventKey = foldHistoryKey(eventName);
    const gigEntryId = gig.id ? `gig_${gig.id}` : '';
    const existingList = normalizeHistoricalPrestations(contact?.prestations_historiques, currency);
    const matchIndex = existingList.findIndex((item) => (
      (gigEntryId && item.id === gigEntryId)
      || (gigYear && eventKey && item.annee === gigYear && foldHistoryKey(item.evenement) === eventKey)
    ));
    const entry = {
      id: matchIndex >= 0 ? existingList[matchIndex].id : (gigEntryId || `gig_${Date.now()}`),
      annee: gigYear,
      evenement: eventName,
      montant: amount,
      devise: currency,
      notes: matchIndex >= 0 ? existingList[matchIndex].notes : ''
    };
    const nextList = [...existingList];
    if (matchIndex >= 0) nextList[matchIndex] = entry;
    else nextList.push(entry);
    const normalizedList = normalizeHistoricalPrestations(nextList, currency);
    patch.prestations_historiques = normalizedList;
    patch.dernier_tarif_pratique = computeLastTarif(normalizedList, contact?.dernier_tarif_pratique);
  }

  return patch;
}

/**
 * Résout une fiche `contacts_diffusion` en base (priorité `contactId`, puis `contactEmail` normalisé).
 */
export async function fetchMatchingContactForGig(db, { gig, groupId } = {}) {
  if (!db || !gig) return null;
  const cleanGroupId = String(groupId || gig.groupId || '').trim();
  if (!cleanGroupId) return null;
  if (gig.contactId) {
    const directSnap = await getDoc(doc(db, 'associations', cleanGroupId, 'contacts_diffusion', gig.contactId));
    if (directSnap.exists()) return { id: directSnap.id, ...directSnap.data() };
  }
  if (String(gig.contactEmail || '').trim()) {
    const listSnap = await getDocs(collection(db, 'associations', cleanGroupId, 'contacts_diffusion'));
    const list = listSnap.docs.map((snap) => ({ id: snap.id, ...snap.data() }));
    return findMatchingContactForGig({ contactEmail: gig.contactEmail }, list);
  }
  return null;
}

/**
 * Répercute en base Firestore un dossier confirmé vers sa fiche contact associée
 * (par `contactId`, sinon par `contactEmail` normalisé). Non bloquant en cas d'erreur.
 */
export async function syncConfirmedGigToContactHistory(db, { gig, groupId, currency = '' } = {}) {
  if (!db || !gig || !isGigConfirmedStatus(gig.status)) return null;
  const cleanGroupId = String(groupId || gig.groupId || '').trim();
  if (!cleanGroupId) return null;

  try {
    const contactData = await fetchMatchingContactForGig(db, { gig, groupId: cleanGroupId });
    if (!contactData?.id) return null;

    let resolvedCurrency = String(currency || '').trim().toUpperCase();
    if (!resolvedCurrency) {
      const assocSnap = await getDoc(doc(db, 'associations', cleanGroupId));
      resolvedCurrency = resolveCurrencyCode(assocSnap.exists() ? assocSnap.data() : 'EUR');
    }

    const patch = buildContactEnrichmentPatchFromGig(contactData, gig, resolvedCurrency);
    if (!patch) return null;

    await updateDoc(doc(db, 'associations', cleanGroupId, 'contacts_diffusion', contactData.id), {
      ...patch,
      updatedAt: serverTimestamp()
    });
    return contactData.id;
  } catch (err) {
    console.warn('gigContactHistorySyncService - Enrichissement contact ignoré :', err);
    return null;
  }
}
