/**
 * Seed Démo : Pôle Trésorerie (`transactions` + `expense_claims`).
 * 10 écritures comptables variées (solde net positif) et 2 notes de frais /
 * indemnités kilométriques dont 1 soumise par Yann-Bento.
 */

import { DEMO_GROUP_ID, getRelativeDateOnly } from './demoSeedHelpers.js';
import { getSeasonFromDate, DEFAULT_SEASON_START_MONTH } from '../../utils/seasonUtils.js';

export function buildDemoTreasurySeed() {
  const transactions = [
    { id: 'demo_tx_01', groupId: DEMO_GROUP_ID, date: getRelativeDateOnly(-42), type: 'recette', categorie: 'Prestations', libelle: 'Cachet Prestation — Festival des Marées', montant: 1450.00, compteId: 'acc_courant', modePaiement: 'Virement' },
    { id: 'demo_tx_02', groupId: DEMO_GROUP_ID, date: getRelativeDateOnly(-38), type: 'recette', categorie: 'Subventions', libelle: 'Subvention Vie Culturelle — Mairie Locoal-Mendon', montant: 800.00, compteId: 'acc_courant', modePaiement: 'Virement' },
    { id: 'demo_tx_03', groupId: DEMO_GROUP_ID, date: getRelativeDateOnly(-32), type: 'recette', categorie: 'Adhésions', libelle: 'Lot Cotisations Saison 2026-2027 (12 membres)', montant: 720.00, compteId: 'acc_courant', modePaiement: 'HelloAsso' },
    { id: 'demo_tx_04', groupId: DEMO_GROUP_ID, date: getRelativeDateOnly(-28), type: 'depense', categorie: 'Lutherie', libelle: 'Achat 5 peaux de chèvre naturelle & drisse marine', montant: 285.00, compteId: 'acc_courant', modePaiement: 'Carte' },
    { id: 'demo_tx_05', groupId: DEMO_GROUP_ID, date: getRelativeDateOnly(-24), type: 'depense', categorie: 'Costumerie', libelle: 'Tissus coton imprimé Cordel & rubans Baianas', montant: 215.50, compteId: 'acc_courant', modePaiement: 'Carte' },
    { id: 'demo_tx_06', groupId: DEMO_GROUP_ID, date: getRelativeDateOnly(-19), type: 'depense', categorie: 'Assurance', libelle: 'Assurance RC Associative & Parc Instruments', montant: 194.00, compteId: 'acc_courant', modePaiement: 'Prélèvement' },
    { id: 'demo_tx_07', groupId: DEMO_GROUP_ID, date: getRelativeDateOnly(-14), type: 'recette', categorie: 'Adhésions', libelle: 'Cotisations & Options Costumes (4 membres)', montant: 280.00, compteId: 'acc_caisse', modePaiement: 'Espèces' },
    { id: 'demo_tx_08', groupId: DEMO_GROUP_ID, date: getRelativeDateOnly(-10), type: 'depense', categorie: 'Local', libelle: 'Participation fluides & entretien Hangar Isthme', montant: 140.00, compteId: 'acc_courant', modePaiement: 'Virement' },
    { id: 'demo_tx_09', groupId: DEMO_GROUP_ID, date: getRelativeDateOnly(-6), type: 'depense', categorie: 'Matériel', libelle: 'Housses étanches Alfaias & mousquetons sangles', montant: 165.00, compteId: 'acc_courant', modePaiement: 'Carte' },
    { id: 'demo_tx_10', groupId: DEMO_GROUP_ID, date: getRelativeDateOnly(-2), type: 'recette', categorie: 'Prestations', libelle: 'Acompte Prestation — Fête Maritime de la Ria', montant: 450.00, compteId: 'acc_courant', modePaiement: 'Virement' }
  ];

  const claimDateYann = getRelativeDateOnly(-5);
  const claimDateMalo = getRelativeDateOnly(-11);
  const expenseClaims = [
    {
      id: 'demo_claim_yann_km',
      groupId: DEMO_GROUP_ID,
      userId: 'demo_membre_yann',
      userName: 'Yann-Bento Guégan',
      type: 'km',
      libelle: 'Indemnités kilométriques — Transport remorque Alfaias (Auray ↔ Locoal)',
      motif: 'Indemnités kilométriques — Transport remorque Alfaias (Auray ↔ Locoal)',
      dateDepense: claimDateYann,
      saison: getSeasonFromDate(claimDateYann, DEFAULT_SEASON_START_MONTH),
      distanceKm: 64,
      montant: 34.56,
      statut: 'en_attente',
      status: 'pending',
      createdAt: `${claimDateYann}T18:20:00.000Z`
    },
    {
      id: 'demo_claim_malo_lutherie',
      groupId: DEMO_GROUP_ID,
      userId: 'demo_user_malo',
      userName: 'Malo Kergourlay',
      type: 'achat',
      libelle: 'Vernis marin & papier abrasif pour atelier Alfaia #07',
      motif: 'Vernis marin & papier abrasif pour atelier Alfaia #07',
      dateDepense: claimDateMalo,
      saison: getSeasonFromDate(claimDateMalo, DEFAULT_SEASON_START_MONTH),
      montant: 42.80,
      statut: 'validee',
      status: 'approved',
      createdAt: `${claimDateMalo}T16:00:00.000Z`
    }
  ];

  return { transactions, expense_claims: expenseClaims };
}
