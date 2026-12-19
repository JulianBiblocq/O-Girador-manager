/**
 * Collecteur des recettes/dépenses d'événements et indemnités kilométriques en attente
 * pour le moteur comptable unifié de Trésorerie.
 */

import { toCents, toIsoDateString } from './treasuryMathUtils.js';
import { collectEventKilometricDrivers, computeEventExpensesCents } from './treasuryCarpoolUtils.js';

const EVENT_TYPE_LABELS = {
  prestation: 'Prestation',
  repetition: 'Répétition',
  stage: 'Stage',
  atelier: 'Atelier',
  reunion: 'Réunion'
};

/**
 * Détermine si un événement doit être exclu des agrégations financières
 * (événement annulé, option non confirmée ou statut en attente de confirmation).
 *
 * @param {Object} event Document événement Agenda
 * @returns {boolean} true si l'événement doit être exclu
 */
export function isEventExcludedFromLedger(event) {
  if (!event) return true;
  const status = String(event.status || '').trim().toLowerCase();
  if (status === 'annule' || status === 'a_confirmer') return true;
  return event.isOption === true;
}

/**
 * Collecte les écritures budgétaires d'événements et frais km non encore convertis en transactions.
 *
 * @param {Object} params Événements, paramètres d'association, index anti-doublon et pushEntry
 */
export function collectEventLedgerEntries({ events = [], associationSettings = null, txIndex, inRange, pushEntry }) {
  (events || []).forEach((event) => {
    if (isEventExcludedFromLedger(event)) return;
    const dateStr = toIsoDateString(event.date) || toIsoDateString(event.dateDebut) || toIsoDateString(event.createdAt);
    if (!inRange(dateStr)) return;

    const displayType = EVENT_TYPE_LABELS[event.type] || event.type || 'Événement';
    const gigRefId = event.gigId || event.createdFromGigId;
    const hasSettledGigTx = txIndex.coveredEventIds.has(event.id) || Boolean(gigRefId && txIndex.coveredGigIds.has(gigRefId));

    if (!hasSettledGigTx) {
      if (Array.isArray(event.budgetRecettes) && event.budgetRecettes.length > 0) {
        event.budgetRecettes.forEach((item, idx) => {
          pushEntry({
            id: `evt_rec_${event.id}_${idx}`,
            date: dateStr,
            category: `Événement (${displayType})`,
            dashboardCategory: 'Événements',
            label: `${item.intitule || 'Recette'} - ${event.titre || 'Événement'}`,
            amountCents: toCents(item.montant),
            type: 'recette',
            source: 'event_budget',
            settled: false
          });
        });
      } else {
        pushEntry({
          id: `evt_rec_${event.id}`,
          date: dateStr,
          category: `Événement (${displayType})`,
          dashboardCategory: 'Événements',
          label: `Revenus - ${event.titre || 'Événement'}`,
          amountCents: toCents(event.montantRecette),
          type: 'recette',
          source: 'event_budget',
          settled: false
        });
      }
    }

    if (Array.isArray(event.budgetDepenses) && event.budgetDepenses.length > 0) {
      event.budgetDepenses.forEach((item, idx) => {
        pushEntry({
          id: `evt_dep_${event.id}_${idx}`,
          date: dateStr,
          category: 'Frais Événement',
          dashboardCategory: 'Événements',
          label: `${item.intitule || 'Dépense'} - ${event.titre || 'Événement'}`,
          amountCents: toCents(item.montant),
          type: 'depense',
          source: 'event_budget',
          settled: false
        });
      });
    } else {
      pushEntry({
        id: `evt_dep_${event.id}`,
        date: dateStr,
        category: 'Frais Événement',
        dashboardCategory: 'Événements',
        label: `Frais - ${event.titre || 'Événement'}`,
        amountCents: computeEventExpensesCents(event),
        type: 'depense',
        source: 'event_budget',
        settled: false
      });
    }

    collectEventKilometricDrivers(event, associationSettings).forEach((driver) => {
      if (!driver.isEligible || driver.refundCents <= 0) return;
      if (driver.isPaid || txIndex.reimbursedKmKeys.has(`${event.id}__${driver.id}`) || txIndex.reimbursedKmKeys.has(`${event.id}_${driver.id}`)) {
        return;
      }
      pushEntry({
        id: `km_${event.id}_${driver.id}`,
        date: dateStr,
        category: 'Défraiement Covoiturage',
        dashboardCategory: 'Frais Kilométriques',
        label: `Remboursement Km ${driver.nom} - ${event.titre || 'Événement'}`,
        amountCents: driver.refundCents,
        type: 'depense',
        source: 'event_km_pending',
        settled: false
      });
    });
  });
}
