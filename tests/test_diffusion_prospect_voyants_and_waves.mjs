/**
 * Tests unitaires — Pôle Diffusion CRM (Voyants, Contact direct, Croisement `gigs_pipeline`,
 * Filtre mensuel, non-écrasement booléen CSV, double barrière `ne_pas_relancer`, vagues de 60).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  PROSPECT_STATUSES,
  DEFAULT_WAVE_SIZE,
  normalizeProspectStatus,
  getNextProspectStatus,
  advanceProspectStatusOnSend,
  normalizeTargetMonth,
  normalizeBooleanFlag,
  buildContactPipelineIndex,
  resolveContactPipelineState,
  matchesQuickProspectFilter,
  splitEligibleContactsIntoWaves
} from '../src/utils/diffusionProspectUtils.js';
import {
  parseDiffusionContactsCsv,
  buildMergedContactUpdate,
  exportDiffusionContactsCsv,
  downloadDiffusionCsvTemplate
} from '../src/utils/diffusionCsvUtils.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';

// 1. Cycle 4 états & avancement automatique à l'envoi
assert.deepEqual(PROSPECT_STATUSES, ['non_contacte', 'contact_1', 'relance_2', 'interesse_n1']);
assert.equal(getNextProspectStatus('non_contacte'), 'contact_1');
assert.equal(getNextProspectStatus('contact_1'), 'relance_2');
assert.equal(getNextProspectStatus('relance_2'), 'interesse_n1');
assert.equal(getNextProspectStatus('interesse_n1'), 'non_contacte');
assert.equal(getNextProspectStatus(undefined), 'contact_1');

assert.equal(advanceProspectStatusOnSend('non_contacte'), 'contact_1');
assert.equal(advanceProspectStatusOnSend('contact_1'), 'relance_2');
assert.equal(advanceProspectStatusOnSend('relance_2'), null);
assert.equal(advanceProspectStatusOnSend('interesse_n1'), null);

assert.equal(normalizeProspectStatus('', { allowEmpty: true }), undefined);
assert.equal(normalizeProspectStatus('1er contact'), 'contact_1');
assert.equal(normalizeProspectStatus('Interessado'), 'interesse_n1');

// 2. Normalisation mois cible récurrent '01'..'12' (FR/PT/EN/YYYY-MM)
assert.equal(normalizeTargetMonth('1'), '01');
assert.equal(normalizeTargetMonth('06'), '06');
assert.equal(normalizeTargetMonth('2026-09'), '09');
assert.equal(normalizeTargetMonth('2027-12-03'), '12');
assert.equal(normalizeTargetMonth('Février'), '02');
assert.equal(normalizeTargetMonth('março'), '03');
assert.equal(normalizeTargetMonth('Fevereiro'), '02');
assert.equal(normalizeTargetMonth('outubro'), '10');
assert.equal(normalizeTargetMonth('dezembro'), '12');
assert.equal(normalizeTargetMonth(''), '');
assert.equal(normalizeTargetMonth('13'), '');

// 3. Normalisation booléens (non-écrasement cellules vides)
assert.equal(normalizeBooleanFlag('', { allowEmpty: true }), undefined);
assert.equal(normalizeBooleanFlag(null, { allowEmpty: true }), undefined);
assert.equal(normalizeBooleanFlag(undefined, { allowEmpty: true }), undefined);
assert.equal(normalizeBooleanFlag('oui', { allowEmpty: true }), true);
assert.equal(normalizeBooleanFlag('sim', { allowEmpty: true }), true);
assert.equal(normalizeBooleanFlag('non', { allowEmpty: true }), false);
assert.equal(normalizeBooleanFlag('não', { allowEmpty: true }), false);

// 4. Croisement mémoire `gigs_pipeline` hors `7_annule`, priorité contactId puis email + dédoublonnage
const gigs = [
  { id: 'g1', contactId: 'c1', contactEmail: 'a@test.fr', status: '4_contrat_envoye' },
  { id: 'g2', contactId: 'c1', contactEmail: 'a@test.fr', status: '6_paye' },
  { id: 'g3', contactId: '', contactEmail: 'B@TEST.FR', status: '3_devis' },
  { id: 'g4', contactId: 'c3', contactEmail: 'c@test.fr', status: '7_annule' }
];
const idx = buildContactPipelineIndex(gigs);
assert.deepEqual(
  resolveContactPipelineState({ id: 'c1', email: 'a@test.fr' }, idx),
  { status: 'deja_programme', confirmedCount: 2, inProgressCount: 0, totalActiveCount: 2 }
);
assert.deepEqual(
  resolveContactPipelineState({ id: 'c2', email: 'b@test.fr' }, idx),
  { status: 'dossier_en_cours', confirmedCount: 0, inProgressCount: 1, totalActiveCount: 1 }
);
assert.deepEqual(
  resolveContactPipelineState({ id: 'c3', email: 'c@test.fr' }, idx),
  { status: null, confirmedCount: 0, inProgressCount: 0, totalActiveCount: 0 },
  'Les dossiers 7_annule doivent être ignorés'
);

// 5. Filtres rapides
const todayIso = new Date().toISOString().split('T')[0];
const cDueMonth = { id: 'm1', mois_cible: '06', ne_pas_relancer: false };
const cBlocked = { id: 'm2', mois_cible: '06', date_prochaine_relance: todayIso, ne_pas_relancer: true };
const cBooked = { id: 'm3', mois_cible: '06', ne_pas_relancer: false };
const cDirectN1 = { id: 'm4', relation_directe: true, statut_prospection: 'interesse_n1' };

assert.equal(matchesQuickProspectFilter(cDueMonth, 'due_this_month', { currentMonth: '06', pipelineState: { status: null } }), true);
assert.equal(matchesQuickProspectFilter(cBlocked, 'due_this_month', { currentMonth: '06', pipelineState: { status: null } }), false);
assert.equal(matchesQuickProspectFilter(cBooked, 'due_this_month', { currentMonth: '06', pipelineState: { status: 'deja_programme' } }), false);
assert.equal(matchesQuickProspectFilter(cBlocked, 'relances_dues', { currentMonth: '06' }), false);
assert.equal(matchesQuickProspectFilter(cBlocked, 'blocked'), true);
assert.equal(matchesQuickProspectFilter(cDirectN1, 'direct_only'), true);
assert.equal(matchesQuickProspectFilter(cDirectN1, 'interested_n1'), true);
assert.equal(matchesQuickProspectFilter(cBooked, 'booked', { pipelineState: { status: 'deja_programme' } }), true);

// 6. CSV rétrocompatible & non-écrasement booléen/enum
const existingContact = {
  id: 'ex1',
  nom_structure: 'Mairie Test',
  email: 'mairie@test.fr',
  relation_directe: true,
  statut_prospection: 'interesse_n1',
  mois_cible: '06',
  ne_pas_relancer: true
};
const csvUpdateEmpty = [
  'Structure;Email;Relation directe;Statut prospection;Mois cible;Ne pas relancer',
  'Mairie Test;mairie@test.fr;;;;'
].join('\n');
const parsedEmpty = parseDiffusionContactsCsv(csvUpdateEmpty, [existingContact]);
assert.equal(parsedEmpty.duplicates.length, 1);
const mergedEmpty = buildMergedContactUpdate(existingContact, parsedEmpty.duplicates[0].contact);
assert.equal('relation_directe' in mergedEmpty, false, 'Cellule vide ne doit jamais écraser relation_directe');
assert.equal('statut_prospection' in mergedEmpty, false, 'Cellule vide ne doit jamais écraser statut_prospection');
assert.equal('mois_cible' in mergedEmpty, false, 'Cellule vide ne doit jamais écraser mois_cible');
assert.equal('ne_pas_relancer' in mergedEmpty, false, 'Cellule vide ne doit jamais écraser ne_pas_relancer');

const csvWithValues = [
  'Structure;Email;Relation directe;Statut prospection;Mois cible;Ne pas relancer',
  'Festival Neuf;fest@neuf.fr;oui;1er contact;2026-07;non'
].join('\n');
const parsedNew = parseDiffusionContactsCsv(csvWithValues, []);
assert.equal(parsedNew.validNew[0].contact.relation_directe, true);
assert.equal(parsedNew.validNew[0].contact.statut_prospection, 'contact_1');
assert.equal(parsedNew.validNew[0].contact.mois_cible, '07');
assert.equal(parsedNew.validNew[0].contact.ne_pas_relancer, false);

const exportedWave = exportDiffusionContactsCsv([existingContact], 'Asso Test', undefined, 'Vague_1');
assert.ok(exportedWave.includes('"true"') && exportedWave.includes('"interesse_n1"') && exportedWave.includes('"06"'));
const template = downloadDiffusionCsvTemplate();
assert.ok(template.includes('Relation directe') && template.includes('Ne pas relancer'));

// 7. Découpe déterministe en vagues de 60 avec exclusions et priorisation
assert.equal(DEFAULT_WAVE_SIZE, 60);
const manyContacts = [];
for (let i = 1; i <= 125; i++) {
  manyContacts.push({
    id: `c_${String(i).padStart(3, '0')}`,
    nom_structure: `Structure ${String(i).padStart(3, '0')}`,
    email: `contact${i}@test.fr`,
    relation_directe: i > 120,
    date_prochaine_relance: i === 50 ? todayIso : '',
    ne_pas_relancer: false
  });
}
manyContacts.push({ id: 'no_mail', nom_structure: 'Sans Mail', email: '' });
manyContacts.push({ id: 'blocked_1', nom_structure: 'Bloqué', email: 'b@x.fr', ne_pas_relancer: true });
manyContacts.push({ id: 'booked_1', nom_structure: 'Programmé', email: 'p@x.fr' });

const waveRes = splitEligibleContactsIntoWaves(manyContacts, {
  gigs: [{ id: 'g_booked', contactId: 'booked_1', status: '5_facture_emise' }]
});
assert.equal(waveRes.eligibleContacts.length, 125);
assert.equal(waveRes.excludedNoEmail, 1);
assert.equal(waveRes.excludedBlocked, 1);
assert.equal(waveRes.excludedBooked, 1);
assert.equal(waveRes.waves.length, 3);
assert.equal(waveRes.waves[0].count, 60);
assert.equal(waveRes.waves[1].count, 60);
assert.equal(waveRes.waves[2].count, 5);
assert.equal(waveRes.waves[0].directCount, 5, 'Les contacts directs doivent passer en Vague 1');
assert.equal(waveRes.waves[0].contacts[5].id, 'c_050', 'Les relances dues doivent passer juste après les directs');

// 8. Vérification chiffrée de la Loi Anti-Monolithe sur les fichiers créés/modifiés
const ceilings = [
  ['src/utils/diffusionProspectNormalizers.js', 155],
  ['src/utils/diffusionProspectUtils.js', 155],
  ['src/hooks/useDiffusionContactsData.js', 120],
  ['src/components/diffusion/DiffusionWaveStatsStrip.jsx', 155],
  ['src/components/diffusion/DiffusionWaveDraftModal.jsx', 150],
  ['src/components/diffusion/DiffusionContactsModals.jsx', 155],
  ['src/components/diffusion/DiffusionContactsManager.jsx', 175],
  ['src/components/diffusion/GigsPipelineManager.jsx', 230],
  ['src/utils/diffusionCsvParser.js', 190],
  ['src/utils/diffusionCsvUtils.js', 190],
  ['functions/helpers/diffusionBrevoApiHelper.js', 145],
  ['functions/helpers/diffusionBrevoSyncHelper.js', 145],
  ['functions/helpers/diffusionBrevoHtmlBuilder.js', 145]
];
for (const [file, maxLines] of ceilings) {
  const count = countUsefulLines(fs.readFileSync(file, 'utf8'));
  assert.ok(count <= maxLines, `${file} dépasse son plafond (${count} > ${maxLines} L utiles)`);
}

console.log('✅ Tous les tests Diffusion Voyants, Croisement gigs_pipeline & Vagues de 60 sont PASS.');
