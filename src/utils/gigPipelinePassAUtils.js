/**
 * Fonctions pures de construction du patch Diffusion lors de la sauvegarde d'un Devis ou d'une Facture,
 * et helpers non régressifs de suivi prospection CRM (100 % testables sans initialisation Firebase).
 */

import { getGigWorkflowStepIndex, isGigConfirmedStatus } from './diffusionUtils.js';
import { advanceProspectStatusOnSend, PROSPECT_STATUSES } from './diffusionProspectUtils.js';
import { normalizeProspectStatus } from './diffusionProspectNormalizers.js';
import { buildDiffusionContactPayload } from './diffusionContactUtils.js';
import { foldHistoryKey } from './diffusionHistoryUtils.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Construit le patch de liaison sur `gigs_pipeline` lors de l'enregistrement d'un Devis ou d'une Facture.
 * Les champs plats de signature (`signatureStatus`, `signedPdfPath`) ne sont JAMAIS écrits ici
 * afin de rester strictement dédiés au Contrat (zéro collision entre les 3 pièces).
 */
export function buildGigBillingSyncPatch({
  docType,
  docId,
  finalNumero,
  totals,
  billingData,
  currentStatus
}) {
  const currentIdx = getGigWorkflowStepIndex(currentStatus);
  if (docType === 'devis') {
    const patch = {
      quoteId: docId,
      quoteNumber: finalNumero,
      amount: totals.totalTTC
    };
    if (currentIdx < getGigWorkflowStepIndex('3_devis')) {
      patch.status = '3_devis';
    }
    return patch;
  }

  const patch = {
    invoiceNumber: finalNumero,
    invoiceId: docId,
    amount: totals.totalTTC,
    acomptePct: billingData.acomptePct,
    acompteMontant: billingData.acompteMontant,
    soldeMontant: billingData.soldeMontant
  };
  if (currentIdx < getGigWorkflowStepIndex('5_facture')) {
    patch.status = '5_facture_emise';
  }
  return patch;
}

/**
 * Calcule le patch non régressif à appliquer sur une fiche `contacts_diffusion` lors d'un envoi ou d'une relance.
 */
export function buildNonRegressiveContactPatch(existingData = {}, {
  todayStr,
  nextRelanceDate = '',
  prospectStatus = '',
  onlyAdvanceFromNonContacted = false
} = {}) {
  const updates = {
    date_dernier_contact: todayStr || new Date().toISOString().split('T')[0]
  };
  if (ISO_DATE_RE.test(nextRelanceDate)) {
    updates.date_prochaine_relance = nextRelanceDate;
  }

  const currentStatus = normalizeProspectStatus(existingData?.statut_prospection);
  if (onlyAdvanceFromNonContacted) {
    if (currentStatus === 'non_contacte') {
      updates.statut_prospection = 'contact_1';
    }
    return updates;
  }

  if (PROSPECT_STATUSES.includes(prospectStatus)) {
    const currentIdx = PROSPECT_STATUSES.indexOf(currentStatus);
    const nextIdx = PROSPECT_STATUSES.indexOf(prospectStatus);
    if (nextIdx > currentIdx) {
      updates.statut_prospection = prospectStatus;
    }
  }
  return updates;
}

/**
 * Calcule le blocage `ne_pas_relancer` et le prochain statut prospection autorisé lors d'une relance
 * en privilégiant systématiquement la vraie fiche CRM liée.
 */
export function resolveRelanceContactGuard(gig = {}, linkedContact = null) {
  const hasRealGigId = Boolean(gig?.id);
  const source = linkedContact || (!hasRealGigId ? gig : null);
  const isBlocked = Boolean(gig?.ne_pas_relancer === true || linkedContact?.ne_pas_relancer === true);
  const nextAutoStatus = source?.statut_prospection !== undefined
    ? advanceProspectStatusOnSend(source.statut_prospection)
    : null;

  return {
    isBlocked,
    nextAutoStatus,
    resolvedContactId: linkedContact?.id || gig?.contactId || ''
  };
}

/**
 * Recherche une fiche `contacts_diffusion` existante correspondant au dossier :
 * 1) E-mail normalisé (`trim().toLowerCase()`)
 * 2) Couple normalisé `(nom_structure, ville)`.
 */
export function findExistingContactForGigPromotion(gig = {}, existingContacts = []) {
  const list = Array.isArray(existingContacts) ? existingContacts : [];
  const cleanEmail = String(gig?.contactEmail || '').trim().toLowerCase();
  if (cleanEmail) {
    const byEmail = list.find((c) => String(c?.email || '').trim().toLowerCase() === cleanEmail);
    if (byEmail) return byEmail;
  }

  const orgKey = foldHistoryKey(gig?.organizer || '');
  const cityKey = foldHistoryKey(gig?.location || '');
  if (orgKey && cityKey) {
    const byOrgCity = list.find((c) => {
      const cOrg = foldHistoryKey(c?.nom_structure || c?.nom_contact || '');
      const cCity = foldHistoryKey(c?.ville || '');
      return Boolean(cOrg && cCity && cOrg === orgKey && cCity === cityKey);
    });
    if (byOrgCity) return byOrgCity;
  }
  return null;
}

/**
 * Construit les données normalisées d'une nouvelle fiche contact créée depuis un dossier `gigs_pipeline`.
 */
export function buildContactDraftFromGig(gig = {}, defaultCurrency = 'EUR') {
  const confirmed = isGigConfirmedStatus(gig?.status);
  return buildDiffusionContactPayload({
    nom_structure: String(gig?.organizer || gig?.eventName || '').trim(),
    nom_contact: '',
    email: String(gig?.contactEmail || '').trim(),
    telephone: String(gig?.contactPhone || '').trim(),
    ville: String(gig?.location || '').trim(),
    type: String(gig?.eventType || 'Festival').trim() || 'Festival',
    notes: String(gig?.notes || '').trim(),
    date_dernier_contact: new Date().toISOString().split('T')[0],
    statut_prospection: 'contact_1',
    historique_relation: confirmed ? 'deja_joue' : 'deja_echange'
  }, defaultCurrency);
}
