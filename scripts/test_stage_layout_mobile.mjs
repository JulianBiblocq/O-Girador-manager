/**
 * Test unitaire automatisé pour l'optimisation mobile du Plan de Scène
 * Valide les 4 actions demandées dans la mission :
 * 1. Encart d'en-tête personnalisé "Ta position" (rôle exact, voisins direct immédiats SANS numéro de rang/ligne)
 * 2. Nettoyage conditionnel de la grille (masquage danse si vide, masquage colonnes vides, allègement cases vides)
 * 3. Gabarit compact & repérage contrasté
 * 4. En-tête des pupitres compact avec abréviations courtes
 */

import assert from 'node:assert/strict';
import {
  formatCompactMemberName,
  isStageDancer,
  resolveExactRole,
  getProximityNeighbors,
  getVisibleStageColumns,
  hasDancersOnStage,
  getCompactInstrumentStats,
  isRowStaggered,
  toggleStaggeredRow
} from '../src/components/event-details/stage-layout/stageLayoutUtils.js';
import { getUniverseDefaultPupitreSpecialties } from '../src/constants/universeDefaults.js';

console.log('🧪 Démarrage des tests de l\'optimisation mobile du Plan de Scène...');

// Spécialités dynamiques multi-univers (contrat Lot 7)
const specialtiesMap = getUniverseDefaultPupitreSpecialties('maracatu');

// Données de test
const presentMembers = [
  { id: 'user_1', name: 'Julian Biblocq', instrument: 'Caixa' },
  { id: 'user_2', name: 'Sophie Martin', instrument: 'Alfaia' },
  { id: 'user_3', name: 'Benoit Dubois', instrument: 'Alfaia' },
  { id: 'user_4', name: 'Clara Bernard', instrument: 'Caixa' },
  { id: 'user_5', name: 'Alexandre Danse', instrument: 'Danse' },
  { id: 'user_mestre', name: 'Mestre Bateria', instrument: 'Apito' }
];

// Placements actifs :
// Ligne 1 : col 2 (user_2, Alfaia Meião), col 4 (user_3, Alfaia Marcante) -> col 1, 3, 5 vides
// Ligne 2 : col 2 (user_1, Caixa), col 4 (user_4, Tarol)
// Row 0 : col 0 (user_mestre, Mestre)
// Row -1 : col 3 (user_5, Danse)
const activePlacements = {
  user_mestre: { row: 0, col: 0 },
  user_2: { row: 1, col: 2, voice: 'meião' },
  user_3: { row: 1, col: 4, voice: 'marcante' },
  user_1: { row: 2, col: 2, voice: 'caixa' },
  user_4: { row: 2, col: 4, voice: 'tarol' },
  user_5: { row: -1, col: 3 }
};

// --------------------------------------------------------------------------
// TEST 1 : Rôle exact (instrument et nuance de jeu)
// --------------------------------------------------------------------------
console.log('\n--- 1️⃣ Test de la résolution du rôle exact ---');
const roleUser2 = resolveExactRole({
  member: presentMembers.find(m => m.id === 'user_2'),
  placement: activePlacements['user_2'],
  specialtiesMap
});
assert.strictEqual(roleUser2, 'Alfaia — Meião', 'Le rôle d\'Alfaia doit inclure sa nuance Meião');
console.log('  ✅ Alfaia — Meião résolu :', roleUser2);

const roleUser2Neutral = resolveExactRole({
  member: presentMembers.find(m => m.id === 'user_2'),
  placement: { row: 1, col: 2 },
  specialtiesMap
});
assert.strictEqual(roleUser2Neutral, 'Alfaia', 'Sans sous-rôle renseigné, le pupitre neutre doit être affiché');
console.log('  ✅ État neutre Alfaia résolu :', roleUser2Neutral);

const roleUser4 = resolveExactRole({
  member: presentMembers.find(m => m.id === 'user_4'),
  placement: activePlacements['user_4'],
  specialtiesMap
});
assert.strictEqual(roleUser4, 'Caixa — Tarol', 'Le rôle Caixa avec voice tarol doit afficher Caixa — Tarol');
console.log('  ✅ Caixa — Tarol résolu :', roleUser4);

const roleMestre = resolveExactRole({
  member: presentMembers.find(m => m.id === 'user_mestre'),
  placement: activePlacements['user_mestre'],
  specialtiesMap
});
assert.strictEqual(roleMestre, 'Mestre — Apito', 'Le mestre en 0,0 doit afficher Mestre — Apito');
console.log('  ✅ Mestre résolu :', roleMestre);

const roleDanse = resolveExactRole({
  member: presentMembers.find(m => m.id === 'user_5'),
  placement: activePlacements['user_5'],
  specialtiesMap
});
assert.strictEqual(roleDanse, 'Danse', 'Le membre placé sur row < 0 doit afficher Danse');
console.log('  ✅ Danseur résolu :', roleDanse);

// --------------------------------------------------------------------------
// TEST 2 : Repères de proximité immédiats (SANS numéro de rang ni de ligne)
// --------------------------------------------------------------------------
console.log('\n--- 2️⃣ Test des voisins directs immédiats ---');
const neighborsUser2 = getProximityNeighbors({
  currentUserId: 'user_2',
  activePlacements,
  presentMembers,
  specialtiesMap
});
// Sur row 1, user_2 est en col 2, user_3 est en col 4
assert.strictEqual(neighborsUser2.leftNeighbor, null, 'user_2 n\'a aucun voisin à gauche (bord de scène)');
assert.ok(neighborsUser2.rightNeighbor, 'user_2 doit avoir user_3 à droite');
assert.strictEqual(neighborsUser2.rightNeighbor.name, 'Benoit Dubois', 'Le voisin direct de droite est Benoit Dubois');
assert.strictEqual(neighborsUser2.rightNeighbor.role, 'Alfaia — Marcante', 'Le rôle du voisin doit être renseigné');
assert.strictEqual(neighborsUser2.row, undefined, 'Aucune propriété row ne doit être exposée');
assert.strictEqual(neighborsUser2.line, undefined, 'Aucune propriété line ne doit être exposée');
console.log('  ✅ Voisins immédiats user_2 : Gauche = null (Bord), Droite = Benoit Dubois (Alfaia — Marcante)');

const neighborsUser4 = getProximityNeighbors({
  currentUserId: 'user_4',
  activePlacements,
  presentMembers,
  specialtiesMap
});
// Sur row 2, user_4 est en col 4, user_1 est en col 2
assert.ok(neighborsUser4.leftNeighbor, 'user_4 doit avoir user_1 à sa gauche');
assert.strictEqual(neighborsUser4.leftNeighbor.name, 'Julian Biblocq');
assert.strictEqual(neighborsUser4.rightNeighbor, null, 'user_4 n\'a aucun voisin à droite');
console.log('  ✅ Voisins immédiats user_4 : Gauche = Julian Biblocq (Caixa), Droite = null (Bord)');

// --------------------------------------------------------------------------
// TEST 3 : Nettoyage conditionnel des colonnes vides
// --------------------------------------------------------------------------
console.log('\n--- 3️⃣ Test du masquage des colonnes entièrement vides ---');
// Grille de 5 colonnes au total. Les membres de percussions (row >= 1) sont placés aux colonnes 2 et 4 uniquement.
const visibleColsMember = getVisibleStageColumns({
  totalCols: 5,
  activePlacements,
  isEditingMode: false
});
assert.deepStrictEqual(visibleColsMember, [2, 4], 'En vue adhérent, seules les colonnes occupées 2 et 4 doivent être visibles');
console.log('  ✅ Colonnes visibles en mode membre (resserrées) :', visibleColsMember);

// En mode édition Mestre, TOUTES les colonnes doivent rester visibles
const visibleColsMestre = getVisibleStageColumns({
  totalCols: 5,
  activePlacements,
  isEditingMode: true
});
assert.deepStrictEqual(visibleColsMestre, [1, 2, 3, 4, 5], 'En mode Mestre, toutes les 5 colonnes doivent être visibles');
console.log('  ✅ Colonnes visibles en mode Mestre (complètes) :', visibleColsMestre);

// --------------------------------------------------------------------------
// TEST 4 : Détection de l'avant-scène / Danse
// --------------------------------------------------------------------------
console.log('\n--- 4️⃣ Test de masquage de l\'avant-scène danse ---');
assert.strictEqual(hasDancersOnStage(activePlacements), true, 'Doit détecter que user_5 est sur l\'avant-scène');

const placementsWithoutDancers = {
  user_1: { row: 1, col: 2 },
  user_2: { row: 2, col: 2 }
};
assert.strictEqual(hasDancersOnStage(placementsWithoutDancers), false, 'Doit détecter l\'absence de danseurs');
console.log('  ✅ Détection présence / absence de danseurs validée avec succès');

// --------------------------------------------------------------------------
// TEST 5 : En-tête des pupitres dynamique multi-univers (Lot 7)
// --------------------------------------------------------------------------
console.log('\n--- 5️⃣ Test des cartouches compacts de pupitres ---');
const stats = getCompactInstrumentStats({
  activePlacements,
  presentMembers,
  specialtiesMap,
  associationPupitres: ['Alfaia', 'Caixa', 'Danse']
});
const alfaiaStat = stats.pupitres.find((p) => p.pupitreKey === 'alfaias');
const caixaStat = stats.pupitres.find((p) => p.pupitreKey === 'caixas');
assert.ok(alfaiaStat && alfaiaStat.compactLabel.includes('Marc.') && alfaiaStat.compactLabel.includes('Meio.'), 'Le cartouche Alfaias doit abréger Marc. et Meio.');
assert.ok(caixaStat && caixaStat.compactLabel.includes('Cx.') && caixaStat.compactLabel.includes('Tar.'), 'Le cartouche Caixas doit abréger Cx. et Tar.');
assert.strictEqual(stats.danceCount, 1);
assert.strictEqual(stats.totalPlaced, 6);
console.log('  ✅ Badge Alfaias compact :', alfaiaStat.compactLabel);
console.log('  ✅ Badge Caixas compact :', caixaStat.compactLabel);
console.log('  ✅ Compteur Danse / Total :', stats.danceCount, '/', stats.totalPlaced);

// --------------------------------------------------------------------------
// TEST 6 : Gestion des rangées en quinconce (staggeredRows)
// --------------------------------------------------------------------------
console.log('\n--- 6️⃣ Test de la gestion des rangées en quinconce (staggeredRows) ---');


// Test isRowStaggered avec un tableau d'index
assert.strictEqual(isRowStaggered(1, [1, 3]), true, 'La rangée 1 doit être reconnue en quinconce');
assert.strictEqual(isRowStaggered(2, [1, 3]), false, 'La rangée 2 ne doit pas être en quinconce');
assert.strictEqual(isRowStaggered('3', [1, 3]), true, 'La rangée "3" (string) doit être reconnue en quinconce');
assert.strictEqual(isRowStaggered(-1, [-1]), true, 'La rangée danse -1 doit être reconnue en quinconce');
assert.strictEqual(isRowStaggered(1, null), false, 'null doit renvoyer false sans planter');
assert.strictEqual(isRowStaggered(1, { 1: true }), true, 'Rétrocompatibilité objet: { 1: true } doit renvoyer true');
console.log('  ✅ isRowStaggered validé avec tableau, string, danse (-1) et objet legacy');

// Test toggleStaggeredRow
const toggled1 = toggleStaggeredRow(2, [1, 3]);
assert.deepStrictEqual(toggled1, [1, 3, 2], 'Ajout du rang 2 au tableau');
const toggled2 = toggleStaggeredRow(1, toggled1);
assert.deepStrictEqual(toggled2, [3, 2], 'Retrait du rang 1 du tableau');
const toggledDanse = toggleStaggeredRow(-1, []);
assert.deepStrictEqual(toggledDanse, [-1], 'Ajout du rang danse -1');
console.log('  ✅ toggleStaggeredRow validé (ajout, bascule et rangs danse)');

console.log('\n===============================================================');
console.log('🏆 TOUS LES TESTS DU PLAN DE SCÈNE MOBILE SONT 100% VALIDÉS !');
console.log('===============================================================');

