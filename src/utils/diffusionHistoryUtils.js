/**
 * Helpers métier d'historique relationnel CRM Diffusion :
 * calcul du dernier tarif pratiqué, dérivation effective avec `gigs_pipeline`,
 * filtrage rapide, permutation d'interlocuteur et résolution contact ↔ prestation.
 */

import {
  extractHistoryYear,
  foldHistoryKey,
  normalizeRelationHistory,
  normalizeHistoryYears,
  normalizeTarifAmount,
  normalizeHistoricalInterlocutors,
  normalizeHistoricalPrestations
} from './diffusionHistoryNormalizers.js';

export * from './diffusionHistoryNormalizers.js';

/** Calcule le dernier tarif pratiqué depuis la prestation chiffrée la plus récente. */
export function computeLastTarif(prestations = [], explicitTarif = null) {
  const sorted = normalizeHistoricalPrestations(prestations);
  const priced = sorted.find((p) => typeof p.montant === 'number' && p.montant > 0);
  if (priced) return priced.montant;
  const fallback = normalizeTarifAmount(explicitTarif);
  return typeof fallback === 'number' && fallback > 0 ? fallback : null;
}

/** Normalise l'ensemble des 7 champs d'historique d'une fiche contact. */
export function normalizeContactHistoryFields(raw = {}, defaultCurrency = 'EUR') {
  const prestations = normalizeHistoricalPrestations(raw.prestations_historiques, defaultCurrency);
  return {
    historique_relation: normalizeRelationHistory(raw.historique_relation),
    annees_historique: normalizeHistoryYears(raw.annees_historique),
    a_verifier: raw.a_verifier === true,
    motif_verification: String(raw.motif_verification || '').trim(),
    interlocuteurs_historiques: normalizeHistoricalInterlocutors(raw.interlocuteurs_historiques),
    prestations_historiques: prestations,
    dernier_tarif_pratique: computeLastTarif(prestations, raw.dernier_tarif_pratique)
  };
}

/** Dérive l'antériorité effective en croisant la fiche avec l'état `gigs_pipeline`. */
export function resolveEffectiveRelationHistory(contact = {}, gigsMatch = null) {
  const base = normalizeRelationHistory(contact?.historique_relation);
  const status = typeof gigsMatch === 'string' ? gigsMatch : (gigsMatch?.status || null);
  if (status === 'deja_programme') return 'deja_joue';
  if (status === 'dossier_en_cours' && base === 'aucun') return 'deja_echange';
  return base;
}

/** Évalue les filtres rapides liés à l'historique et à la vérification (`null` si hors périmètre). */
export function matchesRelationQuickFilter(contact = {}, filterKey = '', pipelineState = null) {
  if (filterKey === 'a_verifier') return contact.a_verifier === true;
  if (filterKey === 'nouveaux') return resolveEffectiveRelationHistory(contact, pipelineState) === 'aucun';
  if (filterKey === 'deja_echange') return resolveEffectiveRelationHistory(contact, pipelineState) === 'deja_echange';
  if (filterKey === 'deja_joue' || filterKey === 'booked' || filterKey === 'deja_programmes') {
    return resolveEffectiveRelationHistory(contact, pipelineState) === 'deja_joue';
  }
  return null;
}

/** Permute un interlocuteur historique en contact principal sans perte ni doublon. */
export function promoteHistoricalInterlocutor(contact = {}, interlocutorId) {
  const currentList = normalizeHistoricalInterlocutors(contact.interlocuteurs_historiques);
  const target = currentList.find((item) => item.id === interlocutorId);
  if (!target) return contact;
  const remaining = currentList.filter((item) => item.id !== interlocutorId);
  const prevName = String(contact.nom_contact || '').trim();
  const prevEmail = String(contact.email || '').trim();
  const prevPhone = String(contact.telephone || '').trim();
  const prevEmailKey = prevEmail.toLowerCase();
  const prevNamePhoneKey = `${foldHistoryKey(prevName)}|${foldHistoryKey(prevPhone)}`;
  const alreadyPresent = remaining.some((item) => (
    (prevEmailKey && item.email.toLowerCase() === prevEmailKey)
    || (!prevEmailKey && `${foldHistoryKey(item.nom)}|${foldHistoryKey(item.telephone)}` === prevNamePhoneKey)
  ));
  if ((prevName || prevEmail || prevPhone) && !alreadyPresent) {
    remaining.push({
      id: `prev_${Date.now()}`,
      nom: prevName,
      role: '',
      email: prevEmail,
      telephone: prevPhone,
      annee: extractHistoryYear(contact.date_dernier_contact),
      notes: ''
    });
  }
  return {
    ...contact,
    nom_contact: target.nom,
    email: target.email || contact.email || '',
    telephone: target.telephone || contact.telephone || '',
    interlocuteurs_historiques: normalizeHistoricalInterlocutors(remaining)
  };
}

/** Résout la fiche contact correspondant à un dossier (`contactId` puis `email`). */
export function findMatchingContactForGig(gig = {}, contacts = []) {
  const list = Array.isArray(contacts) ? contacts : [];
  const targetId = String(gig?.contactId || '').trim();
  if (targetId) {
    const byId = list.find((c) => c && c.id === targetId);
    if (byId) return byId;
  }
  const targetMail = String(gig?.contactEmail || '').trim().toLowerCase();
  if (!targetMail) return null;
  return list.find((c) => c && String(c.email || '').trim().toLowerCase() === targetMail) || null;
}
