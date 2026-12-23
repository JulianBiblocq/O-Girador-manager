import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

// Double vérification : appel t('<cle>') / tr('<cle>') dans le source + valeur non vide en FR et PT
const getLocaleValue = (dict, keyPath) => keyPath.split('.').reduce((acc, part) => acc?.[part], dict);
function assertI18nKeyUsed(source, keyPath, label = keyPath) {
  const escaped = keyPath.replace(/\./g, '\\.');
  const callRegex = new RegExp(`\\b(?:t|tr)\\(\\s*['"]${escaped}['"]`);
  assert.ok(callRegex.test(source), `${label} doit appeler t('${keyPath}')`);
  const frVal = getLocaleValue(fr, keyPath);
  const ptVal = getLocaleValue(pt, keyPath);
  assert.ok(typeof frVal === 'string' && frVal.trim().length > 0, `Clé FR manquante ou vide : ${keyPath}`);
  assert.ok(typeof ptVal === 'string' && ptVal.trim().length > 0, `Clé PT manquante ou vide : ${keyPath}`);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('===============================================================');
console.log('🧪 TEST UNITAIRE : LIENS CONTEXTUELS FIL FORUM ➔ TOUR DE CONTRÔLE & VARAL');
console.log('===============================================================\n');

// 1. Contrôle de présence de ThreadProjectContextBar.jsx
console.log('▶️ Test 1 : Vérification de présence de ThreadProjectContextBar.jsx...');
const barPath = path.join(rootDir, 'src/components/forum/thread/ThreadProjectContextBar.jsx');
assert.ok(fs.existsSync(barPath), 'ThreadProjectContextBar.jsx doit exister');
const barContent = fs.readFileSync(barPath, 'utf8');
console.log('  ✅ [PASS] Composant présent et lisible.\n');

// 2. Intégration dans ThreadView.jsx
console.log('▶️ Test 2 : Intégration de la barre contextuelle dans ThreadView.jsx...');
const threadViewPath = path.join(rootDir, 'src/components/ThreadView.jsx');
const threadViewContent = fs.readFileSync(threadViewPath, 'utf8');
assert.ok(threadViewContent.includes('ThreadProjectContextBar'), 'ThreadView doit importer ThreadProjectContextBar');
assert.ok(threadViewContent.includes('<ThreadProjectContextBar'), 'ThreadView doit rendre <ThreadProjectContextBar />');
assert.ok(threadViewContent.includes('onNavigateToView'), 'ThreadView doit recevoir et propager onNavigateToView');
console.log('  ✅ [PASS] ThreadView.jsx intègre correctement ThreadProjectContextBar sous l\'en-tête.\n');

// 3. Propagation depuis Forum.jsx et App.jsx
console.log('▶️ Test 3 : Câblage de onNavigateToView depuis App.jsx et Forum.jsx...');
const forumPath = path.join(rootDir, 'src/components/Forum.jsx');
const forumContent = fs.readFileSync(forumPath, 'utf8');
assert.ok(forumContent.includes('onNavigateToView = null'), 'Forum.jsx doit déclarer onNavigateToView dans ses props');
assert.ok(forumContent.includes('onNavigateToView={onNavigateToView}'), 'Forum.jsx doit transmettre onNavigateToView à ThreadView');

const appPath = path.join(rootDir, 'src/App.jsx');
const appContent = fs.readFileSync(appPath, 'utf8');
assert.ok(appContent.includes('onNavigateToView={handleNavigateToView}'), 'App.jsx doit passer handleNavigateToView à Forum');
assert.ok(appContent.includes('openHub: Boolean(extraOptions.openHub)'), 'App.jsx doit supporter openHub dans case agenda');
console.log('  ✅ [PASS] Chaîne de propagation onNavigateToView 100% connectée.\n');

// 4. Détection du contexte projet / commission et Règle Zéro Bloc Vide
console.log('▶️ Test 4 : Audit de la détection de contexte et règle zéro bloc vide...');
assert.ok(barContent.includes('if (!eventId && !commissionId)'), 'Doit vérifier l\'absence d\'eventId et commissionId');
assert.ok(barContent.includes('return null;'), 'Doit retourner null si aucun contexte projet/commission');
console.log('  ✅ [PASS] Règle zéro bloc vide respectée : masquage strict pour les discussions générales.\n');

// 5. Bouton Tour de Contrôle et Bouton Livret Varal
console.log('▶️ Test 5 : Boutons Tour de Contrôle et Livret Varal...');
assertI18nKeyUsed(barContent, 'commsUi.controlTowerBtn', 'ThreadProjectContextBar (Tour de Contrôle)');
assertI18nKeyUsed(barContent, 'commsUi.varalBookletBtn', 'ThreadProjectContextBar (Livret Varal)');
assert.ok(barContent.includes('DocumentViewerModal'), 'DocumentViewerModal intégré pour lecture in-situ');
assertI18nKeyUsed(barContent, 'commsUi.notPublishedTag', 'ThreadProjectContextBar (non publié)');

// 6. Support de openHub dans EventDetails.jsx (et son hook extrait useEventDetailsUrlState.js)
console.log('▶️ Test 6 : Réception de openHub dans EventDetails.jsx...');
const eventDetailsPath = path.join(rootDir, 'src/components/EventDetails.jsx');
const eventDetailsUrlHookPath = path.join(rootDir, 'src/hooks/useEventDetailsUrlState.js');
const eventDetailsContent = fs.readFileSync(eventDetailsPath, 'utf8');
const eventDetailsUrlHookContent = fs.existsSync(eventDetailsUrlHookPath)
  ? fs.readFileSync(eventDetailsUrlHookPath, 'utf8')
  : '';
const combinedEventDetails = `${eventDetailsContent}\n${eventDetailsUrlHookContent}`;
assert.ok(
  combinedEventDetails.includes('openHub') && combinedEventDetails.includes('showCommissionsHub'),
  'EventDetails doit réagir au paramètre openHub'
);
console.log('  ✅ [PASS] EventDetails.jsx réagit au paramètre openHub pour ouvrir la Tour de Contrôle.\n');

console.log('===============================================================');
console.log('🏆 TOUTES LES VALIDATIONS DES LIENS CONTEXTUELS SONT RÉUSSIES !');
console.log('===============================================================');
