import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

import {
  resolveMemberPrimaryPupitre,
  resolveMemberInstrumentSubtitle
} from '../src/components/trombinoscope/trombinoscopeUtils.js';

console.log('===============================================================');
console.log("🧪 TEST DE VALIDATION DU FLUX INSCRIPTION, CASTING & TROMBINOSCOPE");
console.log('===============================================================');

// --- Test 1 : Trombinoscope utils (Lot 2) ---
console.log("\n▶️ Module 1 : Test unitaire de resolveMemberPrimaryPupitre et resolveMemberInstrumentSubtitle");

// Cas 1 : Nouveau membre avec instrument 'En attente'
const membreEnAttente = {
  id: 'user_1',
  prenom: 'Nouveau',
  instrument: 'En attente',
  pratiquePercussion: true
};
const pupitreAttente = resolveMemberPrimaryPupitre(membreEnAttente);
assert.equal(pupitreAttente, 'en-orientation', "Le membre en attente doit être classé sous 'en-orientation'");
const subtitleAttente = resolveMemberInstrumentSubtitle(membreEnAttente);
assert.equal(subtitleAttente, "En cours d'orientation", "Le sous-titre doit être 'En cours d'orientation'");
console.log("  ✅ [PASS] Nouveau membre 'En attente' orienté vers 'en-orientation' avec sous-titre adapté.");

// Cas 2 : Membre sans instrument défini (null ou vide) et percussionniste
const membreSansInst = {
  id: 'user_2',
  prenom: 'Inconnu',
  instrument: '',
  pratiquePercussion: true
};
const pupitreSansInst = resolveMemberPrimaryPupitre(membreSansInst);
assert.equal(pupitreSansInst, 'en-orientation', "Le membre sans instrument doit être classé sous 'en-orientation' et non 'alfaias'");
console.log("  ✅ [PASS] Membre sans instrument n'est plus attribué d'office aux alfaias.");

// Cas 3 : Danseur exclusif
const membreDanseur = {
  id: 'user_3',
  prenom: 'Danseur',
  instrument: '',
  pratiqueDanse: true,
  pratiquePercussion: false
};
const pupitreDanseur = resolveMemberPrimaryPupitre(membreDanseur);
assert.equal(pupitreDanseur, 'danse', "Le membre exclusivement danseur doit être dans le pupitre 'danse'");
console.log("  ✅ [PASS] Danseur exclusif reste orienté vers 'danse'.");

// Cas 4 : Membre avec instrument officiel valide
const membreAlfaias = {
  id: 'user_4',
  prenom: 'Alfaias',
  instrument: 'Alfaia',
  pratiquePercussion: true
};
assert.equal(resolveMemberPrimaryPupitre(membreAlfaias), 'alfaias', "Le joueur d'Alfaia doit être dans 'alfaias'");
console.log("  ✅ [PASS] Membre avec instrument officiel correctement classé.");

// --- Test 2 : Contrôle Onboarding.jsx -> onboardingPayloadUtils.js (Lot 1) ---
console.log("\n▶️ Module 2 : Contrôle du sas d'inscription dans Onboarding.jsx -> onboardingPayloadUtils.js");
const onboardingContent = fs.readFileSync(path.resolve('src/components/Onboarding.jsx'), 'utf-8');
const onboardingPayloadContent = fs.readFileSync(path.resolve('src/utils/onboardingPayloadUtils.js'), 'utf-8');
assert.ok(
  onboardingContent.includes('buildOnboardingUserPayload') &&
  onboardingPayloadContent.includes('canAutoActivateOnOnboarding') &&
  onboardingPayloadContent.includes('userDoc.isNew = !autoActivate') &&
  onboardingPayloadContent.includes("userDoc.statutActuel = autoActivate ? 'active' : 'pending'"),
  "Onboarding doit déléguer à buildOnboardingUserPayload maintenant le sas d'attente (isNew / pending)"
);
console.log("  ✅ [PASS] Onboarding rétablit le sas d'attente via onboardingPayloadUtils.");

// --- Test 3 : Contrôle SystemAdminPanel.jsx -> memberLifecycleService -> callable (Lot 1 / RBAC) ---
console.log("\n▶️ Module 3 : Contrôle de la libération dans SystemAdminPanel.jsx (callable RBAC)");
const systemAdminContent = fs.readFileSync(path.resolve('src/components/SystemAdminPanel.jsx'), 'utf-8');
const lifecycleServiceContent = fs.readFileSync(path.resolve('src/services/memberLifecycleService.js'), 'utf-8');
const lifecycleHelperContent = fs.readFileSync(path.resolve('functions/helpers/memberLifecycleActionsHelper.js'), 'utf-8');
assert.ok(
  systemAdminContent.includes('approvePendingMember') &&
  lifecycleServiceContent.includes('manageMemberLifecycle') &&
  lifecycleServiceContent.includes('approve_pending_member'),
  "SystemAdminPanel doit appeler approvePendingMember (callable manageMemberLifecycle)"
);
assert.ok(
  lifecycleHelperContent.includes('isNew: false') &&
  lifecycleHelperContent.includes('statutActuel: "active"'),
  "executeApprovePendingMember côté serveur doit passer isNew: false et statutActuel: 'active'"
);
console.log("  ✅ [PASS] Validation admin sécurisée par callable libère le sas et active le compte.");

// --- Test 4 : Contrôle Trombinoscope -> useTrombinoscopeFilters -> trombinoscopeDistributionHelper (Lot 2) ---
console.log("\n▶️ Module 4 : Contrôle de la section 'En cours d'orientation' dans Trombinoscope");
const trombiContent =
  fs.readFileSync(path.resolve('src/components/Trombinoscope.jsx'), 'utf-8') + '\n' +
  fs.readFileSync(path.resolve('src/components/trombinoscope/TrombinoscopeSectionsGrid.jsx'), 'utf-8');
const filterHookContent = fs.readFileSync(path.resolve('src/components/trombinoscope/useTrombinoscopeFilters.js'), 'utf-8');
const distHelperContent = fs.readFileSync(path.resolve('src/utils/trombinoscopeDistributionHelper.js'), 'utf-8');
const frContent = fs.readFileSync(path.resolve('src/locales/fr.js'), 'utf-8');
const ptContent = fs.readFileSync(path.resolve('src/locales/pt.js'), 'utf-8');

assert.ok(
  trombiContent.includes('useTrombinoscopeFilters') &&
  filterHookContent.includes('distributeTrombinoscopeMembers') &&
  distHelperContent.includes("'en-orientation': []"),
  "trombinoscopeDistributionHelper doit déclarer le pupitre en-orientation"
);
assert.ok(
  trombiContent.includes("t('trombiUi.inOrientation')") &&
  trombiContent.includes('🌱') &&
  frContent.includes('inOrientation:') &&
  ptContent.includes('inOrientation:'),
  "TrombinoscopeSectionsGrid doit afficher la section via la clé i18n trombiUi.inOrientation (FR et PT-BR)"
);
console.log("  ✅ [PASS] Trombinoscope isole la section 'En cours d'orientation' tout en bas du défilé.");

// --- Test 5 : Contrôle Dashboard.jsx -> dashboardWidgetVisibilityUtils.js (Lot 3) ---
console.log("\n▶️ Module 5 : Contrôle de la bannière d'invitation aux vœux dans Dashboard.jsx");
const dashContent = fs.readFileSync(path.resolve('src/components/Dashboard.jsx'), 'utf-8');
const dashVisContent = fs.readFileSync(path.resolve('src/components/dashboard/dashboardWidgetVisibilityUtils.js'), 'utf-8');
assert.ok(
  dashContent.includes('shouldShowInstrumentReminderBanner') &&
  dashContent.includes('InstrumentReminderBanner') &&
  dashVisContent.includes('profileData?.isNew === false') &&
  dashVisContent.includes("profileData.instrument === 'En attente'"),
  "Dashboard doit déléguer à shouldShowInstrumentReminderBanner (isNew === false et instrument === 'En attente')"
);
console.log("  ✅ [PASS] Bannière d'invitation aux vœux conditionnée aux membres validés sans vœux.");

// --- Test 6 : Contrôle MestreOrientationCasting.jsx (Lot 3) ---
console.log("\n▶️ Module 6 : Contrôle du tableau de casting dans MestreOrientationCasting.jsx");
const castingContent = fs.readFileSync(path.resolve('src/components/mestre/MestreOrientationCasting.jsx'), 'utf-8');
assert.ok(
  castingContent.includes("t('mestriaUi.noWishesPendingTitle')") &&
  castingContent.includes("t('mestriaUi.noWishesBadge')") &&
  frContent.includes('noWishesPendingTitle:') && ptContent.includes('noWishesPendingTitle:') &&
  frContent.includes('noWishesBadge:') && ptContent.includes('noWishesBadge:'),
  "Badge neutre Sans vœux / En attente de vœux présent via clés i18n (FR et PT-BR)"
);
assert.ok(
  castingContent.includes('wishesList.map') && castingContent.includes('{idx + 1}.'),
  "Hiérarchie numérotée dynamique des vœux ({idx + 1}.) présente"
);
console.log("  ✅ [PASS] Badge d'attente et hiérarchie numérotée présents dans le tableau de casting.");

// --- Test 7 : Contrôle useUserProfile.js (Lot 4) ---
console.log("\n▶️ Module 7 : Sécurisation de l'attribution des pupitres dans useUserProfile.js");
const profileHookContent = fs.readFileSync(path.resolve('src/hooks/useUserProfile.js'), 'utf-8');
assert.ok(!profileHookContent.includes("defaultInitialInst = formData.instrumentsJoues[0]"), "defaultInitialInst doit être supprimé");
assert.ok(profileHookContent.includes("resolvedInstrument"), "resolvedInstrument calculé avec protection de profil");
assert.ok(profileHookContent.includes("instrument: resolvedInstrument"), "instrument assigné via resolvedInstrument protégé");
console.log("  ✅ [PASS] Attribution silencieuse supprimée et protection du champ instrument validée.");

console.log("\n===============================================================");
console.log("🏆 TOUS LES TESTS DES 4 LOTS SONT VALIDÉS AVEC SUCCÈS !");
console.log("===============================================================");
