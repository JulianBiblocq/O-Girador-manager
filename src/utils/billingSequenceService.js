/**
 * Service de numérotation chronologique légale sans collision (Devis / Factures / Contrats)
 * et calculs financiers exacts en centimes entiers (HT, TVA, TTC, acompte, solde).
 *
 * Contrat Firestore partagé (Palier 4C) :
 * `/associations/{groupId}/counters/billing_${year}` (`groupId`, `year`, `quoteSeq`, `invoiceSeq`, `contractSeq`, `updatedAt`).
 */

import { doc, runTransaction, updateDoc, serverTimestamp } from 'firebase/firestore';
import { isDemoMode } from '../demo/demoManager.js';
import { parseAmountFloat, toCents, fromCents } from './treasuryMathUtils.js';

const SEQUENCE_CONFIG = {
  devis: { field: 'quoteSeq', prefix: 'DEV' },
  facture: { field: 'invoiceSeq', prefix: 'FAC' },
  contrat: { field: 'contractSeq', prefix: 'CTR' }
};

const demoMemoryCounters = new Map();

/**
 * Formate un numéro comptable chronologique continu (ex. `FAC-2026-0001`).
 */
export function formatBillingNumber(type = 'facture', year = new Date().getFullYear(), seq = 1) {
  const cfg = SEQUENCE_CONFIG[type] || SEQUENCE_CONFIG.facture;
  const safeSeq = Math.max(1, Math.floor(Number(seq) || 1));
  return `${cfg.prefix}-${year}-${String(safeSeq).padStart(4, '0')}`;
}

/**
 * Retourne un aperçu visuel avant allocation atomique en base (sans consommer de numéro).
 */
export function previewNextBillingNumberLabel(type = 'facture', year = new Date().getFullYear()) {
  const cfg = SEQUENCE_CONFIG[type] || SEQUENCE_CONFIG.facture;
  return `${cfg.prefix}-${year}-AUTO`;
}

/**
 * Alloue de manière atomique et sans doublon le prochain numéro séquentiel pour `groupId` / `year`.
 */
export async function allocateNextBillingNumber(
  db,
  { groupId, type = 'facture', year = new Date().getFullYear() }
) {
  const cleanGroupId = String(groupId || '').trim();
  if (!cleanGroupId) {
    throw new Error("Identifiant d'association (groupId) manquant pour la numérotation.");
  }
  const cfg = SEQUENCE_CONFIG[type] || SEQUENCE_CONFIG.facture;
  const safeYear = Math.floor(Number(year) || new Date().getFullYear());
  const counterId = `billing_${safeYear}`;

  if (isDemoMode()) {
    const key = `${cleanGroupId.toLowerCase()}::${counterId}::${cfg.field}`;
    const nextSeq = (demoMemoryCounters.get(key) || 0) + 1;
    demoMemoryCounters.set(key, nextSeq);
    return { numero: formatBillingNumber(type, safeYear, nextSeq), seq: nextSeq, year: safeYear, counterId };
  }

  const counterRef = doc(db, 'associations', cleanGroupId, 'counters', counterId);
  let allocatedSeq = 1;

  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(counterRef);
    const current = snap.exists() ? (snap.data() || {}) : {};
    const prevSeq = Math.max(0, Math.floor(Number(current[cfg.field]) || 0));
    allocatedSeq = prevSeq + 1;

    transaction.set(
      counterRef,
      {
        groupId: cleanGroupId,
        year: safeYear,
        quoteSeq: Math.max(0, Math.floor(Number(current.quoteSeq) || 0)),
        invoiceSeq: Math.max(0, Math.floor(Number(current.invoiceSeq) || 0)),
        contractSeq: Math.max(0, Math.floor(Number(current.contractSeq) || 0)),
        [cfg.field]: allocatedSeq,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  });

  return {
    numero: formatBillingNumber(type, safeYear, allocatedSeq),
    seq: allocatedSeq,
    year: safeYear,
    counterId
  };
}

/**
 * Normalise les lignes saisies (chaînes) en nombres exacts : quantité > 0 (1 par défaut) et prix unitaire arrondi au centime.
 */
export function normalizeBillingLines(lignes = []) {
  return (Array.isArray(lignes) ? lignes : []).map((ligne) => {
    const qty = parseAmountFloat(ligne?.quantite);
    return {
      description: String(ligne?.description || '').trim(),
      quantite: qty > 0 ? qty : 1,
      prixUnitaire: fromCents(toCents(ligne?.prixUnitaire))
    };
  });
}

/**
 * Attribue (une seule fois, de façon idempotente et atomique) le numéro de contrat `CTR-YYYY-0001`
 * d'un dossier Diffusion et le mémorise dans `gigs_pipeline/{id}.contractNumber` : aucun aperçu ne ré-incrémente le compteur.
 */
export async function ensureGigContractNumber(db, { gig, groupId }) {
  if (gig?.contractNumber) return gig.contractNumber;
  const cleanGroupId = String(groupId || gig?.groupId || '').trim();
  if (!gig?.id || !cleanGroupId) {
    throw new Error("Dossier ou identifiant d'association manquant pour la numérotation du contrat.");
  }
  const gigRef = doc(db, 'gigs_pipeline', gig.id);

  if (isDemoMode()) {
    const alloc = await allocateNextBillingNumber(db, { groupId: cleanGroupId, type: 'contrat' });
    await updateDoc(gigRef, { contractNumber: alloc.numero }).catch(() => {});
    return alloc.numero;
  }

  const year = new Date().getFullYear();
  const counterRef = doc(db, 'associations', cleanGroupId, 'counters', `billing_${year}`);
  let numero = '';
  await runTransaction(db, async (transaction) => {
    const [gigSnap, counterSnap] = await Promise.all([transaction.get(gigRef), transaction.get(counterRef)]);
    const existing = gigSnap.exists() ? gigSnap.data()?.contractNumber : '';
    if (existing) {
      numero = existing;
      return;
    }
    const current = counterSnap.exists() ? (counterSnap.data() || {}) : {};
    const seq = Math.max(0, Math.floor(Number(current.contractSeq) || 0)) + 1;
    numero = formatBillingNumber('contrat', year, seq);
    transaction.set(counterRef, {
      groupId: cleanGroupId,
      year,
      quoteSeq: Math.max(0, Math.floor(Number(current.quoteSeq) || 0)),
      invoiceSeq: Math.max(0, Math.floor(Number(current.invoiceSeq) || 0)),
      contractSeq: seq,
      updatedAt: serverTimestamp()
    }, { merge: true });
    transaction.update(gigRef, { contractNumber: numero, updatedAt: serverTimestamp() });
  });
  return numero;
}

/**
 * Calcule les totaux de lignes (HT, TVA, TTC, acompte, solde) en centimes entiers exacts.
 */
export function computeBillingTotalsCents(
  lignes = [],
  { tvaRate = 0, acomptePct = 0, acompteMontant = null } = {}
) {
  const safeLines = Array.isArray(lignes) ? lignes : [];
  let totalHTCents = 0;

  for (const item of safeLines) {
    const qty = Math.max(0, parseAmountFloat(item?.quantite ?? 1));
    const unitCents = toCents(item?.prixUnitaire ?? 0);
    totalHTCents += Math.round(qty * unitCents);
  }

  const rate = Math.max(0, parseAmountFloat(tvaRate));
  const tvaCents = Math.round((totalHTCents * rate) / 100);
  const totalTTCCents = totalHTCents + tvaCents;

  let acompteCents = 0;
  if (acompteMontant !== null && acompteMontant !== undefined && acompteMontant !== '') {
    acompteCents = Math.min(totalTTCCents, Math.max(0, toCents(acompteMontant)));
  } else {
    const pct = Math.min(100, Math.max(0, parseAmountFloat(acomptePct)));
    acompteCents = Math.min(totalTTCCents, Math.round((totalTTCCents * pct) / 100));
  }
  const soldeCents = Math.max(0, totalTTCCents - acompteCents);

  return {
    totalHTCents,
    tvaCents,
    totalTTCCents,
    acompteCents,
    soldeCents,
    totalHT: fromCents(totalHTCents),
    totalTVA: fromCents(tvaCents),
    totalTTC: fromCents(totalTTCCents),
    acompteMontant: fromCents(acompteCents),
    soldeMontant: fromCents(soldeCents)
  };
}
