/**
 * Tests unitaires — Pôle Diffusion CRM (Passe 1/2) :
 * 1. `resolveEffectiveRelationHistory` (priorité `deja_joue > deja_echange > aucun` + croisement `gigs_pipeline`) ;
 * 2. `promoteHistoricalInterlocutor` (permutation propre principal ↔ historique sans doublon ni perte) ;
 * 3. `dernier_tarif_pratique`, `normalizeTarifAmount`, tri chronologique et auto-alimentation pipeline ;
 * 4. Filtres rapides (`nouveaux`, `deja_echange`, `deja_joue`, `booked`, `a_verifier`) et `markContactVerified` ;
 * 5. Fusion CSV non régressive (`historique_relation`, `annees_historique`, `a_verifier`, `motif_verification`, `dernier_tarif_pratique`) ;
 * 6. Attributs Brevo `HISTORIQUE_RELATION` et `ANNEES_HISTORIQUE` ;
 * 7. Données Démo, parité `1:1` FR/PT, plafonds Anti-Monolithe et neutralité SaaS.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import {
  normalizeRelationHistory,
  promoteRelationHistory,
  normalizeHistoryYears,
  mergeHistoryYears,
  normalizeTarifAmount,
  normalizeHistoricalInterlocutors,
  normalizeHistoricalPrestations,
  computeLastTarif,
  normalizeContactHistoryFields,
  resolveEffectiveRelationHistory,
  promoteHistoricalInterlocutor,
  findMatchingContactForGig
} from '../src/utils/diffusionHistoryUtils.js';
import { matchesQuickProspectFilter } from '../src/utils/diffusionProspectUtils.js';
import { buildContactEnrichmentPatchFromGig } from '../src/services/gigContactHistorySyncService.js';
import {
  parseDiffusionContactsCsv,
  buildMergedContactUpdate,
  exportDiffusionContactsCsv,
  downloadDiffusionCsvTemplate
} from '../src/utils/diffusionCsvUtils.js';
import { buildDemoDiffusionData } from '../src/data/demoDiffusionData.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';

const require = createRequire(import.meta.url);
const {
  DIFFUSION_BREVO_ATTRIBUTES,
  buildBrevoDiffusionPayload
} = require('../functions/helpers/diffusionBrevoApiHelper.js');

// 1. Normalisation & dérivation effective de l'antériorité relationnelle
assert.equal(normalizeRelationHistory('Déjà joué'), 'deja_joue');
assert.equal(normalizeRelationHistory('Já trocado'), 'deja_echange');
assert.equal(normalizeRelationHistory('', { allowEmpty: true }), undefined);
assert.equal(promoteRelationHistory('aucun', 'deja_echange'), 'deja_echange');
assert.equal(promoteRelationHistory('deja_joue', 'deja_echange'), 'deja_joue');
assert.equal(promoteRelationHistory('deja_echange', 'aucun'), 'deja_echange');

assert.equal(resolveEffectiveRelationHistory({ historique_relation: 'aucun' }, { status: null }), 'aucun');
assert.equal(resolveEffectiveRelationHistory({ historique_relation: 'aucun' }, { status: 'dossier_en_cours' }), 'deja_echange');
assert.equal(resolveEffectiveRelationHistory({ historique_relation: 'deja_echange' }, { status: 'dossier_en_cours' }), 'deja_echange');
assert.equal(resolveEffectiveRelationHistory({ historique_relation: 'deja_joue' }, { status: 'dossier_en_cours' }), 'deja_joue');
assert.equal(resolveEffectiveRelationHistory({ historique_relation: 'aucun' }, { status: 'deja_programme' }), 'deja_joue');
assert.equal(resolveEffectiveRelationHistory({ historique_relation: 'deja_echange' }, 'deja_programme'), 'deja_joue');

// 2. Permutation d'interlocuteur historique ↔ principal sans perte ni doublon
const contactWithHistory = {
  nom_contact: 'Claire Actuelle',
  email: 'claire@mairie.fr',
  telephone: '02 97 00 00 01',
  date_dernier_contact: '2026-04-10',
  interlocuteurs_historiques: [
    { id: 'i_2025', nom: 'Marc Nouveau', role: 'Culture', email: 'marc@mairie.fr', telephone: '', annee: '2025', notes: '' },
    { id: 'i_2023', nom: 'Paul Ancien', role: 'Événements', email: 'paul@mairie.fr', telephone: '02 97 00 00 02', annee: '2023', notes: '' }
  ]
};
const promoted = promoteHistoricalInterlocutor(contactWithHistory, 'i_2025');
assert.equal(promoted.nom_contact, 'Marc Nouveau');
assert.equal(promoted.email, 'marc@mairie.fr');
assert.equal(promoted.telephone, '02 97 00 00 01', 'Le téléphone principal est conservé si la cible est vide');
assert.equal(promoted.interlocuteurs_historiques.length, 2);
assert.ok(promoted.interlocuteurs_historiques.some((i) => i.email === 'claire@mairie.fr' && i.annee === '2026'));
// Double promotion sur le même email ne doit pas dupliquer
const promotedAgain = promoteHistoricalInterlocutor({
  ...promoted,
  interlocuteurs_historiques: [
    ...promoted.interlocuteurs_historiques,
    { id: 'i_dup', nom: 'Marc Dup', email: 'marc@mairie.fr', telephone: '', annee: '2024', notes: '' }
  ]
}, 'i_2023');
assert.equal(promotedAgain.interlocuteurs_historiques.filter((i) => i.email === 'marc@mairie.fr').length, 1);

// 3. Années historiques, tarifs, tri chronologique & auto-alimentation depuis gigs_pipeline
assert.equal(normalizeHistoryYears('2025, 2019, 2023, 2025, invalid'), '2019, 2023, 2025');
assert.equal(mergeHistoryYears('2023, 2025', '2021'), '2021, 2023, 2025');
assert.equal(normalizeTarifAmount('1 450,50 €'), 1450.5);
assert.equal(normalizeTarifAmount('R$ 2.300,75'), 2300.75);
assert.equal(normalizeTarifAmount('1,200.40'), 1200.4);
assert.equal(normalizeTarifAmount(''), null);
assert.equal(normalizeTarifAmount('', { allowEmpty: true }), undefined);

const sortedInterlocutors = normalizeHistoricalInterlocutors([
  { id: 'a', nom: 'A', annee: '2021' },
  { id: 'b', nom: 'B', annee: '2025' },
  { id: 'c', nom: 'C', annee: '' }
]);
assert.deepEqual(sortedInterlocutors.map((i) => i.id), ['b', 'a', 'c']);

const sortedPrestations = normalizeHistoricalPrestations([
  { id: 'p1', annee: '2023', evenement: 'Fête 2023', montant: 1200 },
  { id: 'p2', annee: '2025', evenement: 'Fête 2025', montant: null },
  { id: 'p3', annee: '2024', evenement: 'Fête 2024', montant: 1380.45 }
]);
assert.deepEqual(sortedPrestations.map((p) => p.id), ['p2', 'p3', 'p1']);
assert.equal(computeLastTarif(sortedPrestations, 900), 1380.45, 'Ignore les tarifs null et retient la prestation chiffrée la plus récente');
assert.equal(computeLastTarif([], 1100), 1100, 'Conserve le tarif explicite si aucune prestation chiffrée');

const normalizedFields = normalizeContactHistoryFields({
  historique_relation: 'deja_joue',
  annees_historique: '2025, 2022',
  a_verifier: true,
  motif_verification: '  Nouvelle équipe  ',
  prestations_historiques: sortedPrestations
});
assert.equal(normalizedFields.dernier_tarif_pratique, 1380.45);
assert.equal(normalizedFields.motif_verification, 'Nouvelle équipe');

// Auto-alimentation non destructive depuis un dossier confirmé (idempotente)
assert.equal(buildContactEnrichmentPatchFromGig({}, { id: 'g0', status: '3_devis', amount: 1000 }), null);
const patchContract = buildContactEnrichmentPatchFromGig(
  { historique_relation: 'deja_echange', annees_historique: '2022', prestations_historiques: [] },
  { id: 'g1', status: '4_contrat_envoye', date: '2026-07-18', eventName: 'Festival Ria', amount: 1450 },
  'EUR'
);
assert.equal(patchContract.historique_relation, 'deja_joue');
assert.equal(patchContract.annees_historique, '2022, 2026');
assert.equal(patchContract.prestations_historiques.length, 1);
assert.equal(patchContract.dernier_tarif_pratique, 1450);

const patchPaid = buildContactEnrichmentPatchFromGig(
  patchContract,
  { id: 'g1', status: '6_paye', date: '2026-07-18', eventName: 'Festival Ria', amount: 1500 },
  'EUR'
);
assert.equal(patchPaid.prestations_historiques.length, 1, 'Passage 4_contrat -> 6_paye met à jour sans doublon');
assert.equal(patchPaid.dernier_tarif_pratique, 1500);

// Résolution contact ↔ gig
const matchedByEmail = findMatchingContactForGig(
  { contactId: '', contactEmail: 'CULTURE@MAIRIE.FR' },
  [{ id: 'c1', email: 'culture@mairie.fr' }]
);
assert.equal(matchedByEmail?.id, 'c1');

// 4. Filtres rapides (`nouveaux`, `deja_echange`, `deja_joue`, `booked`, `a_verifier`)
const cNew = { id: 'n1', historique_relation: 'aucun', a_verifier: false };
const cExch = { id: 'e1', historique_relation: 'deja_echange', a_verifier: true, motif_verification: 'Vérifier email' };
const cPlayed = { id: 'p1', historique_relation: 'deja_joue', a_verifier: false };
assert.equal(matchesQuickProspectFilter(cNew, 'nouveaux', { pipelineState: { status: null } }), true);
assert.equal(matchesQuickProspectFilter(cNew, 'deja_echange', { pipelineState: { status: 'dossier_en_cours' } }), true);
assert.equal(matchesQuickProspectFilter(cExch, 'deja_echange', { pipelineState: { status: null } }), true);
assert.equal(matchesQuickProspectFilter(cExch, 'a_verifier'), true);
assert.equal(matchesQuickProspectFilter(cPlayed, 'deja_joue', { pipelineState: { status: null } }), true);
assert.equal(matchesQuickProspectFilter(cPlayed, 'booked', { pipelineState: { status: null } }), true);
assert.equal(matchesQuickProspectFilter(cNew, 'deja_joue', { pipelineState: { status: 'deja_programme' } }), true);

// 5. Fusion CSV non régressive & export/gabarit
const existingCsvContact = {
  id: 'ex1',
  nom_structure: 'Mairie Historique',
  email: 'mairie@hist.fr',
  historique_relation: 'deja_joue',
  annees_historique: '2023',
  dernier_tarif_pratique: 1450,
  a_verifier: true,
  motif_verification: 'Changement direction'
};
const csvDowngradeAttempt = [
  'Structure;Email;Historique relation;Années historique;Dernier tarif pratiqué;À vérifier;Motif vérification',
  'Mairie Historique;mairie@hist.fr;deja_echange;2025;;;'
].join('\n');
const parsedCsv = parseDiffusionContactsCsv(csvDowngradeAttempt, [existingCsvContact]);
const mergedCsv = buildMergedContactUpdate(existingCsvContact, parsedCsv.duplicates[0].contact);
assert.equal('historique_relation' in mergedCsv, false, 'Ne doit jamais rétrograder deja_joue vers deja_echange');
assert.equal(mergedCsv.annees_historique, '2023, 2025');
assert.equal('dernier_tarif_pratique' in mergedCsv, false, 'Cellule vide ne doit pas écraser dernier_tarif_pratique');
assert.equal('a_verifier' in mergedCsv, false, 'Cellule vide ne doit pas écraser a_verifier');
assert.equal('motif_verification' in mergedCsv, false, 'Cellule vide ne doit pas écraser motif_verification');

const csvUpgradeAttempt = [
  'Structure;Email;Historique relation;Dernier tarif pratiqué;À vérifier;Motif vérification',
  'Nouvelle Asso;n@hist.fr;deja_joue;1 600,00;oui;À confirmer'
].join('\n');
const parsedNew = parseDiffusionContactsCsv(csvUpgradeAttempt, []);
assert.equal(parsedNew.validNew[0].contact.historique_relation, 'deja_joue');
assert.equal(parsedNew.validNew[0].contact.dernier_tarif_pratique, 1600);
assert.equal(parsedNew.validNew[0].contact.a_verifier, true);
assert.equal(parsedNew.validNew[0].contact.motif_verification, 'À confirmer');

const exportedCsv = exportDiffusionContactsCsv([existingCsvContact], 'Demo');
assert.ok(exportedCsv.includes('"deja_joue"') && exportedCsv.includes('"2023"') && exportedCsv.includes('"1450"'));
const templateCsv = downloadDiffusionCsvTemplate();
assert.ok(templateCsv.includes('Historique relation') && templateCsv.includes('Dernier tarif pratiqué'));

// 6. Mapping attributs Brevo `HISTORIQUE_RELATION` et `ANNEES_HISTORIQUE`
assert.ok(DIFFUSION_BREVO_ATTRIBUTES.includes('HISTORIQUE_RELATION'));
assert.ok(DIFFUSION_BREVO_ATTRIBUTES.includes('ANNEES_HISTORIQUE'));
const brevoPayload = buildBrevoDiffusionPayload(
  { email: 'test@mairie.fr', historique_relation: 'deja_joue', annees_historique: '2025, 2021, 2025' },
  'groupe_test',
  42
);
assert.equal(brevoPayload.attributes.HISTORIQUE_RELATION, 'deja_joue');
assert.equal(brevoPayload.attributes.ANNEES_HISTORIQUE, '2021, 2025');

// 7. Données Démo, parité FR/PT 1:1, plafonds Anti-Monolithe & neutralité SaaS
const demo = buildDemoDiffusionData('demo_group');
const mairieDemo = demo.contactsDiffusion.find((c) => c.id === 'demo_contact_mairie_locoal');
const festivalDemo = demo.contactsDiffusion.find((c) => c.id === 'demo_contact_comite_etel');
assert.equal(mairieDemo.historique_relation, 'deja_joue');
assert.equal(mairieDemo.a_verifier, true);
assert.equal(mairieDemo.interlocuteurs_historiques.length, 2);
assert.equal(mairieDemo.prestations_historiques.length, 2);
assert.equal(mairieDemo.dernier_tarif_pratique, 1450);
assert.equal(festivalDemo.historique_relation, 'deja_echange');

function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) keys.push(...flattenKeys(v, full));
    else keys.push(full);
  }
  return keys.sort();
}
assert.deepEqual(flattenKeys(fr.diffusion.crm), flattenKeys(pt.diffusion.crm), 'Parité 1:1 FR/PT sur diffusion.crm');
assert.deepEqual(flattenKeys(fr.diffusion.quote), flattenKeys(pt.diffusion.quote), 'Parité 1:1 FR/PT sur diffusion.quote');

const ceilings = [
  ['src/utils/diffusionHistoryNormalizers.js', 145],
  ['src/utils/diffusionHistoryUtils.js', 145],
  ['src/utils/diffusionCsvHistoryHelper.js', 145],
  ['src/services/gigContactHistorySyncService.js', 145],
  ['src/components/diffusion/DiffusionContactBadges.jsx', 95],
  ['src/components/diffusion/DiffusionContactHistoryFields.jsx', 145],
  ['src/components/diffusion/DiffusionHistoricalInterlocutorsSection.jsx', 130],
  ['src/components/diffusion/DiffusionHistoricalPrestationsSection.jsx', 130],
  ['src/components/diffusion/GigPricingMemoryBanner.jsx', 95],
  ['src/data/demoDiffusionHistoryEnrichments.js', 95],
  ['src/data/demoDiffusionContactsExtra.js', 155],
  ['src/data/demoDiffusionData.js', 220],
  ['src/utils/diffusionProspectNormalizers.js', 155],
  ['src/utils/diffusionProspectUtils.js', 155],
  ['src/hooks/useDiffusionContactsData.js', 120],
  ['src/components/diffusion/DiffusionContactRow.jsx', 155],
  ['src/utils/diffusionCsvParser.js', 190],
  ['src/utils/diffusionCsvUtils.js', 190],
  ['functions/helpers/diffusionBrevoApiHelper.js', 145],
  ['functions/helpers/diffusionBrevoSyncHelper.js', 145]
];
for (const [file, maxLines] of ceilings) {
  const txt = fs.readFileSync(file, 'utf8');
  const lines = countUsefulLines(txt);
  assert.ok(lines <= maxLines, `${file} dépasse son plafond (${lines} > ${maxLines} L utiles)`);
  assert.equal(/samambaia/i.test(txt), false, `Zéro référence samambaia dans ${file}`);
}

console.log('✅ Tous les tests Diffusion CRM Passe 1/2 (historique, multi-interlocuteurs, mémoire tarifaire) sont PASS.');
