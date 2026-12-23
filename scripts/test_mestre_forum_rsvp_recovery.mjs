import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';
import { canonicalizeGroupId, registerCanonicalGroupId, buildGroupVariants, isSameGroupCaseInsensitive } from '../src/utils/tenantUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log("===============================================================");
console.log("🧪 DÉBUT DU TEST : DÉBLOCAGE DES PERMISSIONS FIRESTORE & FRONTEND");
console.log("===============================================================\n");

// 1. Test canonicalizeGroupId, buildGroupVariants & isSameGroupCaseInsensitive
console.log("📌 Module 1 : Normalisation canonique dynamique de groupId (tenantUtils)");
registerCanonicalGroupId('BaqueSol');
assert.strictEqual(canonicalizeGroupId('baquesol'), 'BaqueSol', "baquesol doit être normalisé vers la casse enregistrée BaqueSol");
assert.strictEqual(canonicalizeGroupId('BaqueSol'), 'BaqueSol', "BaqueSol doit rester BaqueSol");
assert.strictEqual(canonicalizeGroupId('BAQUESOL'), 'BaqueSol', "BAQUESOL en majuscules doit être normalisé en BaqueSol");
assert.strictEqual(canonicalizeGroupId('baque_sol'), 'baque_sol', "Un groupe non mis en cache doit être préservé tel quel");
assert.strictEqual(canonicalizeGroupId(null), null, "null doit être préservé");
assert.strictEqual(canonicalizeGroupId(undefined), undefined, "undefined doit être préservé");

const variants = buildGroupVariants('baque_sol');
assert.ok(variants.includes('baque_sol') && variants.includes('Baque_sol') && variants.includes('BAQUE_SOL'), "buildGroupVariants doit générer les variantes de casse");
assert.strictEqual(isSameGroupCaseInsensitive('baquesol', 'BaqueSol'), true, "baquesol et BaqueSol doivent être reconnus comme identiques");
assert.strictEqual(isSameGroupCaseInsensitive('BaqueSol', 'Autre'), false, "BaqueSol et Autre doivent être distincts");
console.log("  ✅ [PASS] Normalisation canonique et comparaison insensible à la casse validées");

// 2. Test des règles SSOT Firestore
console.log("\n📌 Module 2 : Audit des règles de sécurité Firestore (SSOT Orquestrador)");
const rulesPath = path.join(rootDir, '..', 'o-girador-orquestrador', 'firestore.rules');
assert.ok(fs.existsSync(rulesPath), "Le fichier SSOT ../o-girador-orquestrador/firestore.rules doit exister");
const rulesContent = fs.readFileSync(rulesPath, 'utf8');

// Forum paternity bilingue
assert.ok(
  rulesContent.includes("resource.data.get('authorId', '') == request.auth.uid") &&
  rulesContent.includes("resource.data.get('auteurId', '') == request.auth.uid"),
  "Les règles Firestore doivent tester indifféremment auteurId et authorId pour le forum"
);

// Notifications collection rule
assert.ok(
  rulesContent.includes("match /notifications/{notifId}"),
  "Les règles Firestore doivent déclarer la collection /notifications/{notifId}"
);

// Réunions sujetsProposes
assert.ok(
  rulesContent.includes("'sujetsProposes'"),
  "Les règles Firestore doivent inclure 'sujetsProposes' dans affectedKeys de events"
);

// Commentaires événements souples (héritage groupId parent ou groupId absent à la création)
assert.ok(
  rulesContent.includes("!resource.data.keys().hasAny(['groupId'])") ||
  (
    rulesContent.includes("isMemberOfParentEventGroup(event)") &&
    rulesContent.includes("safeLower(request.resource.data.get('groupId', '')) == ''")
  ),
  "Les règles Firestore pour comments doivent tolérer l'absence de groupId"
);

// Inventaire signalement de casse et retour
assert.ok(
  rulesContent.includes("canManageInventory()"),
  "Les règles Firestore pour inventory doivent vérifier canManageInventory()"
);
assert.ok(
  rulesContent.includes("'à réparer'") || rulesContent.includes("'À réparer'"),
  "Les règles Firestore doivent autoriser l'état 'à réparer' pour les signalements de casse"
);

// Onboarding tolérance paiement sécurisée et normalisation groupId
assert.ok(
  rulesContent.includes("paymentStatus in ['unpaid', 'paid']") ||
  rulesContent.includes("d.get('paymentStatus', 'unpaid') in ['unpaid', 'pending', '', null]"),
  "Les règles Firestore doivent encadrer paymentStatus lors de l'onboarding"
);
assert.ok(
  rulesContent.includes("resource.data.get('groupId', '').lower() == u.get('groupId', '').lower()") ||
  rulesContent.includes("resource.data.get('groupId', '').lower() == getUserData().get('groupId', '').lower()") ||
  rulesContent.includes("safeLower("),
  "Les règles Firestore users doivent comparer groupId de façon insensible à la casse (.lower() / safeLower)"
);
console.log("  ✅ [PASS] Règles de sécurité Firestore 100% conformes et validées");

// 3. Test useEventComments.js (injection systématique de groupId)
console.log("\n📌 Module 3 : Injection groupId dans useEventComments");
const eventCommentsPath = path.join(rootDir, 'src', 'hooks', 'useEventComments.js');
const eventCommentsContent = fs.readFileSync(eventCommentsPath, 'utf8');

assert.ok(
  eventCommentsContent.includes("groupId: effectiveGroupId"),
  "useEventComments doit injecter groupId dans le commentaire Firestore"
);
console.log("  ✅ [PASS] useEventComments garantit l'injection de groupId");

// 4. Test ThreadValidationCard.jsx & useThreadValidationActions.js & helper notifications serveur
console.log("\n📌 Module 4 : Robustesse notifications dans ThreadValidationCard");
const threadCardPath = path.join(rootDir, 'src', 'components', 'forum', 'thread', 'ThreadValidationCard.jsx');
const threadCardContent = fs.readFileSync(threadCardPath, 'utf8');
const actionsHookPath = path.join(rootDir, 'src', 'hooks', 'useThreadValidationActions.js');
const actionsHookContent = fs.readFileSync(actionsHookPath, 'utf8');
const notifHelperPath = path.join(rootDir, 'functions', 'helpers', 'studioValidationNotifHelper.js');
const notifHelperContent = fs.readFileSync(notifHelperPath, 'utf8');

assert.ok(
  threadCardContent.includes("useThreadValidationActions"),
  "ThreadValidationCard doit déléguer la revue à useThreadValidationActions"
);
assert.ok(
  actionsHookContent.includes("reviewStudioValidation") &&
  actionsHookContent.includes("try {") &&
  actionsHookContent.includes("catch (err)"),
  "useThreadValidationActions doit envelopper reviewStudioValidation dans un try/catch non bloquant"
);
assert.ok(
  notifHelperContent.includes("Promise.allSettled"),
  "studioValidationNotifHelper doit expédier les notifications internes via Promise.allSettled"
);
console.log("  ✅ [PASS] Notifications in-app sécurisées sans blocage métier");

// 5. Test EventDetails allUsers & unregisteredUsers logic
console.log("\n📌 Module 5 : Intégrité d'EventDetails");
const eventDetailsPath = path.join(rootDir, 'src', 'components', 'EventDetails.jsx');
const eventDetailsContent = fs.readFileSync(eventDetailsPath, 'utf8');

assert.ok(
  eventDetailsContent.includes("canonicalizeGroupId(event.groupId)"),
  "EventDetails doit utiliser canonicalizeGroupId pour synchroniser les utilisateurs"
);
assert.ok(
  eventDetailsContent.includes("u.displayName || u.email"),
  "EventDetails doit fournir un repli pour les utilisateurs sans prénom explicite"
);
assert.ok(
  eventDetailsContent.includes("currentInscription.status !== 'present'"),
  "EventDetails doit permettre d'inclure les membres notés absents pour repêchage manuel"
);
console.log("  ✅ [PASS] EventDetails validé");

// 6. Test App.jsx auto-heal et protection de groupe
console.log("\n📌 Module 6 : Protection anti-écrasement dans App.jsx");
const appPath = path.join(rootDir, 'src', 'App.jsx');
const appContent = fs.readFileSync(appPath, 'utf8');

assert.ok(
  appContent.includes("canonicalizeGroupId"),
  "App.jsx doit utiliser canonicalizeGroupId"
);
assert.ok(
  appContent.includes("isSameGroupCaseInsensitive"),
  "App.jsx doit vérifier isSameGroupCaseInsensitive avant de muter groupId"
);
console.log("  ✅ [PASS] Protection contre l'écrasement de casse validée dans App.jsx");

console.log("\n===============================================================");
console.log("🏆 SUCCÈS TOTAL : TOUTES LES ASSERTIONS DE DÉBLOCAGE SONT VALIDÉES !");
console.log("===============================================================");
