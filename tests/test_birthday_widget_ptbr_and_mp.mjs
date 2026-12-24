/**
 * Test unitaire dédié — Widget Anniversaires :
 * - Normalisation robuste du genre (rei / rainha / estrela) et zéro repli sur 'femme'
 * - Maintien volontaire en PT-BR (FR et PT-BR) + bouton Parabéns
 * - Absence totale de « Fêter » / « fêter » / « reine du mois » / « roi du mois »
 * - Chaîne complète d'ouverture MP avec pré-remplissage bilingue sans envoi automatique
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeGenderToken,
  resolveBirthdayGender,
  normalizeMemberGenderField,
  getLocalizedBirthdayRole
} from '../src/utils/birthdayRoleUtils.js';
import { buildInitialMemberFormData } from '../src/utils/memberProfileModalUtils.js';
import { buildProfileFormData } from '../src/utils/userProfileFormUtils.js';
import { buildInitialOnboardingFormData } from '../src/utils/onboardingValidationUtils.js';
import { buildOnboardingUserPayload } from '../src/utils/onboardingPayloadUtils.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

function createTranslator(dict) {
  return (keyPath, params = {}) => {
    let val = dict;
    for (const part of keyPath.split('.')) {
      val = val?.[part];
    }
    if (typeof val !== 'string') return keyPath;
    return Object.entries(params).reduce(
      (acc, [k, v]) => acc.replace(new RegExp(`\\{\\{?${k}\\}\\}?`, 'g'), String(v)),
      val
    );
  };
}

function extractPlaceholders(str) {
  return Array.from(String(str || '').matchAll(/\{\{?([a-zA-Z0-9_]+)\}\}?\}/g))
    .concat(Array.from(String(str || '').matchAll(/\{([a-zA-Z0-9_]+)\}/g)))
    .map((m) => m[1])
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .sort();
}

const tFr = createTranslator(fr);
const tPt = createTranslator(pt);

console.log('🧪 1. Normalisation robuste du genre (majuscules, accents, PT-BR, repli sexe, vide)');
assert.equal(normalizeGenderToken('  Féminin  '), 'feminin');
for (const maleInput of ['M', 'm', 'Homme', 'homme', 'masculin', 'Masculin', 'masculino', 'MALE', 'homem', 'Homem']) {
  assert.equal(resolveBirthdayGender(maleInput), 'male', `Attendu 'male' pour "${maleInput}"`);
}
for (const femaleInput of ['F', 'f', 'Femme', 'femme', 'Féminin', 'feminin', 'feminino', 'FEMALE', 'mulher', 'Mulher']) {
  assert.equal(resolveBirthdayGender(femaleInput), 'female', `Attendu 'female' pour "${femaleInput}"`);
}
for (const neutralInput of ['', '   ', null, undefined, 'autre', 'Outro', 'non-binaire', 'inconnu']) {
  assert.equal(resolveBirthdayGender(neutralInput), 'neutral', `Attendu 'neutral' pour "${neutralInput}"`);
}
assert.equal(resolveBirthdayGender({ genre: '', sexe: 'Homme' }), 'male', 'Repli sur member.sexe si member.genre vide');
assert.equal(resolveBirthdayGender({ genre: 'femme', sexe: 'Homme' }), 'female', 'Priorité stricte à member.genre');
assert.equal(resolveBirthdayGender({ genre: '', sexe: '' }), 'neutral', 'Jamais de repli sur féminin si vide');

console.log('🧪 2. Zéro repli forcé sur "femme" dans Profil, Modale Admin & Onboarding');
assert.equal(normalizeMemberGenderField(''), 'autre');
assert.equal(normalizeMemberGenderField(undefined), 'autre');
assert.equal(normalizeMemberGenderField('Homem'), 'homme');
assert.equal(normalizeMemberGenderField('Mulher'), 'femme');
assert.equal(buildInitialMemberFormData({ prenom: 'Vincent', genre: '' }).genre, 'autre');
assert.equal(buildInitialMemberFormData({ prenom: 'Vincent', sexe: 'M' }).genre, 'homme');
assert.equal(buildProfileFormData({ prenom: 'Vincent' }).genre, 'autre');
assert.equal(buildInitialOnboardingFormData({ prenom: 'Vincent' }).genre, 'autre');
const onboardingPayload = buildOnboardingUserPayload({
  formData: { firstName: 'Vincent', lastName: 'Test', genre: '' },
  user: { uid: 'u1', email: 'v@test.local' },
  verifiedGroupId: 'testgroup',
  isFieldVisible: () => true
});
assert.equal(onboardingPayload.genre, 'autre', 'Onboarding ne force jamais genre="femme" sur champ vide');

console.log('🧪 3. Rendu PT-BR maintenu volontairement en FR comme en PT-BR');
for (const [label, t] of [['FR', tFr], ['PT-BR', tPt]]) {
  const maleTitle = getLocalizedBirthdayRole('Homme', t);
  const femaleTitle = getLocalizedBirthdayRole('Féminin', t);
  const neutralTitle = getLocalizedBirthdayRole('', t);

  assert.equal(maleTitle, 'o rei do mês', `[${label}] Titre masculin`);
  assert.equal(femaleTitle, 'a rainha do mês', `[${label}] Titre féminin`);
  assert.equal(neutralTitle, 'a estrela do mês', `[${label}] Titre neutre`);

  assert.ok(
    t('lot9Ui.birthdayMemberCelebrate', { name: 'Vincent', artTitle: maleTitle }).includes('Vincent é o rei do mês'),
    `[${label}] Carte membre masculin`
  );
  assert.ok(
    t('lot9Ui.birthdayMemberCelebrate', { name: 'Maria', artTitle: femaleTitle }).includes('Maria é a rainha do mês'),
    `[${label}] Carte membre féminin`
  );
  assert.ok(
    t('lot9Ui.birthdayMemberCelebrate', { name: 'Alex', artTitle: neutralTitle }).includes('Alex é a estrela do mês'),
    `[${label}] Carte membre neutre`
  );

  assert.ok(
    t('lot9Ui.birthdaySelfCelebrate', { name: 'Vincent', artTitle: maleTitle }).includes('Parabéns, Vincent! Você é o rei do mês'),
    `[${label}] Bannière utilisateur connecté masculin`
  );
  assert.ok(
    t('lot9Ui.birthdaySelfCelebrate', { name: 'Maria', artTitle: femaleTitle }).includes('Parabéns, Maria! Você é a rainha do mês'),
    `[${label}] Bannière utilisateur connecté féminin`
  );
  assert.ok(
    t('lot9Ui.birthdaySelfCelebrate', { name: 'Alex', artTitle: neutralTitle }).includes('Parabéns, Alex! Você é a estrela do mês'),
    `[${label}] Bannière utilisateur connecté neutre`
  );
}

console.log('🧪 4. Bouton Parabéns, infobulles bilingues, parité 1:1 et brouillons MP');
assert.equal(tFr('lot9Ui.birthdayCongratsBtn'), 'Parabéns');
assert.equal(tPt('lot9Ui.birthdayCongratsBtn'), 'Parabéns');
assert.equal(
  tFr('lot9Ui.birthdayCongratsTooltip', { name: 'Vincent' }),
  'Envoyer un message de Parabéns à Vincent'
);
assert.equal(
  tPt('lot9Ui.birthdayCongratsTooltip', { name: 'Vincent' }),
  'Enviar uma mensagem de Parabéns para Vincent'
);
assert.equal(
  tFr('lot9Ui.birthdayCongratsMsg', { name: 'Vincent' }),
  'Parabéns Vincent ! Joyeux anniversaire ! 🎉 '
);
assert.equal(
  tPt('lot9Ui.birthdayCongratsMsg', { name: 'Vincent' }),
  'Parabéns, Vincent! Feliz aniversário! 🎉 '
);

const birthdayKeys = [
  'birthdayQueen',
  'birthdayKing',
  'birthdayStar',
  'birthdayArtFem',
  'birthdayArtMasc',
  'birthdayArtStar',
  'birthdaySelfCelebrate',
  'birthdayMemberCelebrate',
  'birthdayYouTag',
  'birthdayYouFallback',
  'birthdayCongratsBtn',
  'birthdayCongratsMsg',
  'birthdayCongratsTooltip',
  'birthdayExpandTooltip',
  'birthdayCollapseTooltip'
];
for (const key of birthdayKeys) {
  assert.equal(typeof fr.lot9Ui[key], 'string', `Clé FR présente : lot9Ui.${key}`);
  assert.equal(typeof pt.lot9Ui[key], 'string', `Clé PT présente : lot9Ui.${key}`);
  assert.deepEqual(
    extractPlaceholders(fr.lot9Ui[key]),
    extractPlaceholders(pt.lot9Ui[key]),
    `Parité stricte des placeholders pour lot9Ui.${key}`
  );
}

console.log('🧪 5. Absence totale de "Fêter", "fêter", "reine du mois" et "roi du mois"');
const forbiddenRegex = /Fêter|fêter|reine du mois|roi du mois/;
const auditedFiles = [
  'src/components/WidgetAnniversaires.jsx',
  'src/utils/birthdayRoleUtils.js',
  'src/locales/fr.js',
  'src/locales/pt.js'
];
for (const relPath of auditedFiles) {
  const content = fs.readFileSync(path.resolve(relPath), 'utf8');
  const match = content.match(forbiddenRegex);
  assert.equal(match, null, `Terme interdit "${match?.[0]}" détecté dans ${relPath}`);
}

console.log('🧪 6. Vérification bout-en-bout du câblage MP (pré-remplissage sans envoi automatique)');
const widgetSrc = fs.readFileSync(path.resolve('src/components/WidgetAnniversaires.jsx'), 'utf8');
const duoSrc = fs.readFileSync(path.resolve('src/components/dashboard/DashboardBirthdaysOrdersDuo.jsx'), 'utf8');
const launcherSrc = fs.readFileSync(path.resolve('src/hooks/useForumPrivateChatLauncher.js'), 'utf8');
const forumSrc = fs.readFileSync(path.resolve('src/components/Forum.jsx'), 'utf8');
const chatViewSrc = fs.readFileSync(path.resolve('src/components/PrivateChatView.jsx'), 'utf8');
const composerStateSrc = fs.readFileSync(path.resolve('src/hooks/usePrivateChatComposerState.js'), 'utf8');

assert.ok(widgetSrc.includes("t('lot9Ui.birthdayCongratsMsg',"), 'WidgetAnniversaires interpole le prénom dans birthdayCongratsMsg');
assert.ok(widgetSrc.includes('aria-label={t(\'lot9Ui.birthdayCongratsTooltip\''), 'WidgetAnniversaires pose aria-label bilingue');
assert.ok(duoSrc.includes("onNavigateToView('forum', { userId, message })"), 'DashboardBirthdaysOrdersDuo transmet { userId, message }');
assert.ok(
  launcherSrc.includes('createDirectConversation(activePrivateChatUserId)') &&
  !launcherSrc.includes('createDirectConversation(activePrivateChatUserId, initialPrivateMessage)'),
  'useForumPrivateChatLauncher ouvre la conversation 1-à-1 SANS envoyer le brouillon automatiquement'
);
assert.ok(launcherSrc.includes('setPendingPrivateDraft(draftText)'), 'useForumPrivateChatLauncher conserve le brouillon localement');
assert.ok(forumSrc.includes('initialText={pendingPrivateDraft || initialPrivateMessage}'), 'Forum passe le brouillon conservé à PrivateChatView');
assert.ok(chatViewSrc.includes('usePrivateChatComposerState'), 'PrivateChatView synchronise initialText via usePrivateChatComposerState');
assert.ok(composerStateSrc.includes('setInputText((prev) => (prev ? prev : initialText))'), 'Le champ de saisie pré-remplit initialText sans écraser une saisie existante');

console.log('\n✅ Tous les tests Widget Anniversaires (PT-BR, genres & brouillon MP) sont PASS !');
