import fs from 'fs';
import path from 'path';
import { resolvePieceTrainings } from '../src/utils/repertoireMatcher.js';

console.log('===============================================================');
console.log('🧪 TEST MISSION : OUVERTURE RÉPERTOIRE ADHÉRENTS & AISANCE');
console.log('===============================================================\n');

let allPassed = true;
function assert(desc, condition) {
  if (condition) {
    console.log(`  ✅ [PASS] ${desc}`);
  } else {
    console.error(`  ❌ [FAIL] ${desc}`);
    allPassed = false;
  }
}

// 1. Test unitaire : extension resolvePieceTrainings avec trainingIds
console.log('▶️ Test 1 : Extension de resolvePieceTrainings avec trainingIds & déduplication');
const mockTrainings = [
  { id: 'tr_preset_1', presetId: 'seq_123', title: 'Entraînement Preset A', startBpm: 60, targetBpm: 100 },
  { id: 'tr_manual_1', presetId: 'other_preset', title: 'Entraînement Manuel B', startBpm: 70, targetBpm: 110 },
  { id: 'tr_other', presetId: 'third_preset', title: 'Entraînement Inexistant C', startBpm: 80, targetBpm: 120 }
];

const resolvedPresetOnly = resolvePieceTrainings('seq_123', mockTrainings);
assert('Résolution classique par presetId', resolvedPresetOnly.length === 1 && resolvedPresetOnly[0].id === 'tr_preset_1');

const resolvedWithManual = resolvePieceTrainings('seq_123', mockTrainings, ['tr_manual_1']);
assert('Résolution combinée presetId + trainingIds', resolvedWithManual.length === 2 && resolvedWithManual.some(t => t.id === 'tr_manual_1'));

const resolvedDedup = resolvePieceTrainings('seq_123', mockTrainings, ['tr_preset_1']);
assert('Déduplication des entraînements par id', resolvedDedup.length === 1);

const resolvedNoPresetWithManual = resolvePieceTrainings(null, mockTrainings, ['tr_manual_1']);
assert('Résolution sans presetId mais avec trainingIds', resolvedNoPresetWithManual.length === 1 && resolvedNoPresetWithManual[0].id === 'tr_manual_1');

// 2. Contrôle statique : TabModules.jsx & MemberTabsVisibilityCard.jsx
console.log('\n▶️ Test 2 : Contrôle statique de TabModules.jsx & MemberTabsVisibilityCard.jsx (Feature Toggle)');
const tabModulesContent = fs.readFileSync(path.resolve('src/components/association-settings/TabModules.jsx'), 'utf-8');
const memberTabsContent = fs.readFileSync(path.resolve('src/components/association-settings/modules/MemberTabsVisibilityCard.jsx'), 'utf-8');
assert('TabModules intègre MemberTabsVisibilityCard', tabModulesContent.includes('MemberTabsVisibilityCard'));
assert('Contient le bloc Accès Adhérent au Répertoire', memberTabsContent.includes('repertoire'));
assert('Modifie features.repertoireEleves', memberTabsContent.includes('repertoireEleves'));

// 3. Contrôle statique : MestreRepertoireView -> MestreRepertoireHeader & useMestreRepertoireActions
console.log('\n▶️ Test 3 : Contrôle statique de MestreRepertoireView (Bandeau interactif & callable)');
const mestreRepContent = fs.readFileSync(path.resolve('src/components/mestre/MestreRepertoireView.jsx'), 'utf-8');
const mestreHeaderContent = fs.readFileSync(path.resolve('src/components/mestre/MestreRepertoireHeader.jsx'), 'utf-8');
const mestreActionsContent = fs.readFileSync(path.resolve('src/hooks/useMestreRepertoireActions.js'), 'utf-8');
const pedagogyServiceContent = fs.readFileSync(path.resolve('src/services/mestriaPedagogyService.js'), 'utf-8');
const frContent = fs.readFileSync(path.resolve('src/locales/fr.js'), 'utf-8');
const ptContent = fs.readFileSync(path.resolve('src/locales/pt.js'), 'utf-8');

assert('Accepte le prop features', mestreRepContent.includes('features'));
assert(
  'Monte MestreRepertoireHeader avec les clés statusOpenToGroup/statusHidden',
  mestreRepContent.includes('<MestreRepertoireHeader') &&
  mestreHeaderContent.includes("t('mestre.repertoire.statusOpenToGroup')") &&
  mestreHeaderContent.includes("t('mestre.repertoire.statusHidden')") &&
  frContent.includes('statusOpenToGroup:') && ptContent.includes('statusOpenToGroup:') &&
  frContent.includes('statusHidden:') && ptContent.includes('statusHidden:')
);
assert(
  'Met à jour repertoireEleves via callable toggleRepertoireEleves',
  mestreRepContent.includes('actions.handleToggleRepertoireEleves') &&
  mestreActionsContent.includes('toggleRepertoireEleves') &&
  pedagogyServiceContent.includes('toggle_repertoire_eleves')
);

// 4. Contrôle statique : App.jsx, appPolesConfig.js & appViewNavigationMap.js
console.log('\n▶️ Test 4 : Contrôle statique de App.jsx (Routage et sécurité)');
const appContent = fs.readFileSync(path.resolve('src/App.jsx'), 'utf-8');
const polesConfigContent = fs.readFileSync(path.resolve('src/config/appPolesConfig.js'), 'utf-8');
const viewMapContent = fs.readFileSync(path.resolve('src/utils/appViewNavigationMap.js'), 'utf-8');
assert('Import paresseux de MemberRepertoireView', appContent.includes('MemberRepertoireView = lazyWithRetry'));
assert(
  'Onglet repertoire déclaré dans POLES_CONFIG (appPolesConfig.js)',
  appContent.includes('POLES_CONFIG') &&
  appContent.includes('appPolesConfig') &&
  polesConfigContent.includes("id: 'repertoire'") &&
  polesConfigContent.includes("labelKey: 'tabRepertoire'")
);
const moduleAccessContent = fs.readFileSync(path.resolve('src/utils/moduleAccessUtils.js'), 'utf-8');
assert('Règle de visibilité isModuleEnabled pour repertoire', moduleAccessContent.includes("tabId === 'repertoire'"));
assert(
  'Navigation handleNavigateToView pour repertoire (STATIC_VIEW_ROUTE_MAP)',
  appContent.includes('STATIC_VIEW_ROUTE_MAP') &&
  viewMapContent.includes("repertoire: { poleId: 'mon-espace', tabId: 'repertoire' }")
);
assert('Rendu conditionnel currentTab === repertoire', appContent.includes("currentTab === 'repertoire'"));

// 5. Contrôle statique : RepertoirePieceModal.jsx
console.log('\n▶️ Test 5 : Contrôle statique de RepertoirePieceModal.jsx (trainingIds)');
const modalContent = fs.readFileSync(path.resolve('src/components/mestre/RepertoirePieceModal.jsx'), 'utf-8');
assert('Contient le sélecteur trainingIds', modalContent.includes('trainingIds') && modalContent.includes('selectedTrainingIds'));
assert('Souscrit aux entraînements du groupe', modalContent.includes('subscribeGroupTrainings'));

// 6. Contrôle des composants Adhérent (Architecture Split Layout)
console.log('\n▶️ Test 6 : Contrôle des composants Adhérent (MemberRepertoireView & tiroirs)');
const viewPath = path.resolve('src/components/member/MemberRepertoireView.jsx');
const headerActionsPath = path.resolve('src/components/member/MemberPupitreHeaderActions.jsx');
const progressHookPath = path.resolve('src/hooks/useMemberRepertoireProgress.js');
const aisancePath = path.resolve('src/components/member/PieceAisanceSection.jsx');
const trainingMiniCardsPath = path.resolve('src/components/repertoire/PupitreTrainingMiniCards.jsx');
const practiceLauncherPath = path.resolve('src/hooks/usePracticeLauncher.js');

assert('MemberRepertoireView.jsx existe', fs.existsSync(viewPath));
assert('MemberPupitreHeaderActions.jsx existe', fs.existsSync(headerActionsPath));
assert('useMemberRepertoireProgress.js existe', fs.existsSync(progressHookPath));
assert('PieceAisanceSection.jsx existe', fs.existsSync(aisancePath));
assert('PupitreTrainingMiniCards.jsx existe', fs.existsSync(trainingMiniCardsPath));

const memberViewContent = fs.readFileSync(viewPath, 'utf-8');
const headerActionsContent = fs.readFileSync(headerActionsPath, 'utf-8');
const progressHookContent = fs.readFileSync(progressHookPath, 'utf-8');
const aisanceContent = fs.readFileSync(aisancePath, 'utf-8');
const trainingMiniCardsContent = fs.readFileSync(trainingMiniCardsPath, 'utf-8');
const practiceLauncherContent = fs.readFileSync(practiceLauncherPath, 'utf-8');

assert(
  'MemberRepertoireView câble useMemberRepertoireProgress et MemberPupitreHeaderActions',
  memberViewContent.includes('useMemberRepertoireProgress') &&
  memberViewContent.includes('<MemberPupitreHeaderActions') &&
  memberViewContent.includes('<RepertoirePupitrePanel')
);
assert(
  'MemberPupitreHeaderActions gère les demandes de révision et clé i18n',
  headerActionsContent.includes('onToggleRevision') &&
  headerActionsContent.includes("t('pedagogy.revisionRequestedNotice')") &&
  frContent.includes('revisionRequestedNotice:') &&
  ptContent.includes('revisionRequestedNotice:')
);
assert(
  'MemberPupitreHeaderActions gère le curseur de confort (COMFORT_OPTIONS)',
  headerActionsContent.includes('COMFORT_OPTIONS') &&
  headerActionsContent.includes('onSetComfortLevel')
);
assert(
  'useMemberRepertoireProgress appelle memberRequestRevision et savePieceComfortAndVocal',
  progressHookContent.includes('memberRequestRevision') &&
  progressHookContent.includes('savePieceComfortAndVocal')
);
assert('PieceAisanceSection respecte Zéro Bloc Vide (return null)', aisanceContent.includes('return null;'));
assert(
  'PieceAisanceSection intègre toggleStageCompletion et usePracticeLauncher -> launchTrainingStage',
  aisanceContent.includes('toggleStageCompletion') &&
  aisanceContent.includes('usePracticeLauncher') &&
  practiceLauncherContent.includes('launchTrainingStage') &&
  trainingMiniCardsContent.includes('usePracticeLauncher')
);

console.log('\n===============================================================');
if (allPassed) {
  console.log('🏆 SUCCÈS TOTAL : TOUTES LES SPÉCIFICATIONS SONT VALIDÉES !');
  process.exit(0);
} else {
  console.error('❌ ÉCHEC : CERTAINES ASSERTIONS ONT ÉCHOUÉ.');
  process.exit(1);
}
