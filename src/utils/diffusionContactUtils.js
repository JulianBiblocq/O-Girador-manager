/**
 * Utilitaires purs du carnet CRM Diffusion : tri par priorité de relance, pré-remplissage d'une prestation
 * et construction d'un pseudo-dossier de relance depuis une fiche contact.
 */

import { isToRelance, toGigDateMs } from './diffusionUtils.js';
import { normalizeProspectStatus, normalizeTargetMonth } from './diffusionProspectNormalizers.js';
import { normalizeContactHistoryFields } from './diffusionHistoryUtils.js';

/**
 * Trie les contacts : relances échues ou imminentes d'abord (les plus urgentes en tête),
 * puis `createdAt` décroissant ; les fiches anciennes sans `createdAt` restent listées en fin de liste.
 */
export function sortContactsByRelancePriority(contacts = []) {
  const list = Array.isArray(contacts) ? [...contacts] : [];
  return list.sort((a, b) => {
    const aDue = isToRelance(a.date_prochaine_relance);
    const bDue = isToRelance(b.date_prochaine_relance);
    if (aDue !== bDue) return aDue ? -1 : 1;
    if (aDue && bDue) {
      const diff = toGigDateMs(a.date_prochaine_relance) - toGigDateMs(b.date_prochaine_relance);
      if (diff !== 0) return diff;
    }
    const createdDiff = toGigDateMs(b.createdAt) - toGigDateMs(a.createdAt);
    if (createdDiff !== 0) return createdDiff;
    return String(a.nom_structure || a.nom_contact || '').localeCompare(String(b.nom_structure || b.nom_contact || ''));
  });
}

/**
 * Construit les valeurs initiales d'un nouveau dossier de prestation depuis une fiche contact CRM
 * (structure, nom, e-mail, téléphone et ville).
 */
export function buildGigPrefillFromContact(contact = {}, contactNoteLabel = '') {
  const structure = String(contact.nom_structure || contact.nom_contact || '').trim();
  const contactName = String(contact.nom_contact || '').trim();
  return {
    organizer: structure,
    contactId: contact.id || null,
    contactEmail: String(contact.email || '').trim(),
    contactPhone: String(contact.telephone || '').trim(),
    location: String(contact.ville || '').trim(),
    notes: contactName && contactNoteLabel ? `${contactNoteLabel} ${contactName}` : ''
  };
}

/**
 * Construit un pseudo-dossier compatible avec `GigRelanceEmailModal` à partir d'une fiche contact CRM.
 */
export function buildRelanceGigFromContact(contact = {}, groupId = '') {
  return {
    id: null,
    groupId,
    contactId: contact.id || null,
    organizer: String(contact.nom_structure || contact.nom_contact || '').trim(),
    contactEmail: String(contact.email || '').trim(),
    statut_prospection: contact.statut_prospection || 'non_contacte',
    ne_pas_relancer: contact.ne_pas_relancer === true,
    eventName: '',
    date: ''
  };
}

/** Construit la charge utile normalisée d'une fiche `contacts_diffusion` à sauvegarder. */
export function buildDiffusionContactPayload(form = {}, defaultCurrency = 'EUR') {
  return {
    nom_structure: String(form.nom_structure || '').trim(),
    nom_contact: String(form.nom_contact || '').trim(),
    email: String(form.email || '').trim(),
    telephone: String(form.telephone || '').trim(),
    ville: String(form.ville || '').trim(),
    type: form.type || 'Festival',
    notes: String(form.notes || '').trim(),
    date_dernier_contact: form.date_dernier_contact || '',
    date_prochaine_relance: form.date_prochaine_relance || '',
    relation_directe: Boolean(form.relation_directe),
    statut_prospection: normalizeProspectStatus(form.statut_prospection),
    mois_cible: normalizeTargetMonth(form.mois_cible),
    ne_pas_relancer: Boolean(form.ne_pas_relancer),
    ...normalizeContactHistoryFields(form, defaultCurrency)
  };
}
