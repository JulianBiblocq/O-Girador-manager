/**
 * Batterie de tests automatisés & Certification AST — Lot 7.3-A :
 * Onboarding, Assistant Association, Mon Profil, Famille, Trombinoscope & Admin Membres/Tags.
 *
 * Certifie :
 * 1. Zéro dialogue natif (`0` `alert(` / `window.alert(` et `0` `window.confirm(`) sur 100 % du périmètre 7.3-A.
 * 2. Scan AST (`@babel/parser`) i18n complet : `0` chaîne visible FR codée en dur hors `t(...)`.
 * 3. Devises dynamiques (`EUR | BRL`) & Locales (`fr-FR | pt-BR`) : `0` symbole `€` figé, `0` `'fr-FR'` figé.
 * 4. Parité linguistique stricte 1:1 : 100 % des clés statiques `t(...)` résolues dans `fr.js` et `pt.js`,
 *    `FR === PT-BR`, `0` valeur vide, parité stricte des variables `{...}`.
 * 5. Invariance Firestore, helpers bilingues (`formatBirthdayShort`, `translateVehicleTypeLabel`, etc.).
 * 6. Loi Anti-Monolithe (`<= 145` L nouveaux sous-modules, `<= 220` L standards) & Mode Cliquet strict.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import { formatBirthdayShort } from '../src/components/trombinoscope/trombinoscopeUtils.js';
import {
  getMissingProfileFieldLabels,
  translateVehicleTypeLabel
} from '../src/utils/userProfileFormUtils.js';
import {
  buildInitialOnboardingWizardData,
  buildOnboardingWizardStepTitles
} from '../src/components/onboarding/wizard/onboardingWizardUtils.js';
import { isMemberCarrierOfTag } from '../src/utils/adminMembersHelpers.js';

const ROOT = process.cwd();

const LOT73A_FILES = [
  // 1. Onboarding & Assistants
  'src/components/Onboarding.jsx',
  'src/components/onboarding/HubSetupWizard.jsx',
  'src/components/onboarding/OnboardingDisciplinePicker.jsx',
  'src/components/onboarding/OnboardingExistingMemberRescueBanner.jsx',
  'src/components/onboarding/OnboardingInstrumentEntryBox.jsx',
  'src/components/onboarding/OnboardingMissingFieldsAlert.jsx',
  'src/components/onboarding/OnboardingPrivateBlock.jsx',
  'src/components/onboarding/OnboardingPublicBlock.jsx',
  'src/components/onboarding/OnboardingToggleSwitch.jsx',
  'src/components/onboarding/OnboardingVisibilityBlock.jsx',
  'src/components/onboarding/OnboardingWizard.jsx',
  'src/components/onboarding/wizard/WizardProgressBar.jsx',
  'src/components/onboarding/wizard/WizardStepFinance.jsx',
  'src/components/onboarding/wizard/WizardStepIdentity.jsx',
  'src/components/onboarding/wizard/WizardStepMusic.jsx',
  'src/components/onboarding/wizard/WizardStepTeamInvite.jsx',
  'src/components/onboarding/wizard/onboardingWizardUtils.js',
  'src/utils/onboardingValidationUtils.js',
  'src/utils/onboardingPayloadUtils.js',
  'src/utils/onboardingRuleConstants.js',
  // 2. Mon Profil & Comptes rattachés (Famille)
  'src/components/UserProfile.jsx',
  'src/hooks/useUserProfile.js',
  'src/utils/userProfileFormUtils.js',
  'src/components/auth/PostTrialWishesCard.jsx',
  'src/components/profile/DependentFormModal.jsx',
  'src/components/profile/FamilyMembersManager.jsx',
  'src/components/profile/MusicalOrientationForm.jsx',
  'src/components/profile/NotificationDiagnostic.jsx',
  'src/components/profile/ProfileContactAndStageAccordions.jsx',
  'src/components/profile/ProfileDietAndVehicleAccordions.jsx',
  'src/components/profile/ProfileEditForm.jsx',
  'src/components/profile/ProfileIdentityHeaderCard.jsx',
  'src/components/profile/ProfileInstrumentWishesSection.jsx',
  'src/components/profile/ProfilePublicCard.jsx',
  'src/components/profile/ProfileVehicleSection.jsx',
  // 3. Trombinoscope
  'src/components/Trombinoscope.jsx',
  'src/components/trombinoscope/MemberDetailCardContent.jsx',
  'src/components/trombinoscope/MemberDetailModal.jsx',
  'src/components/trombinoscope/MemberStampCard.jsx',
  'src/components/trombinoscope/Trombinoscope.jsx',
  'src/components/trombinoscope/TrombinoscopeFilterBar.jsx',
  'src/components/trombinoscope/TrombinoscopeSectionsGrid.jsx',
  'src/components/trombinoscope/trombinoscopeUtils.js',
  'src/utils/trombinoscopeUtils.js',
  'src/utils/trombinoscopeMultiUniverseHelper.js',
  'src/utils/trombinoscopeDistributionHelper.js',
  // 4. Admin Membres, Validation 1 clic, Annuaire/Exports & Tags
  'src/components/SystemAdminPanel.jsx',
  'src/components/TagManager.jsx',
  'src/components/AdminExport.jsx',
  'src/utils/memberUtils.js',
  'src/utils/memberProfileModalUtils.js',
  'src/utils/adminDirectoryExportFormatter.js',
  'src/utils/adminDirectoryExportUtils.js',
  'src/utils/adminDirectoryFilterUtils.js',
  'src/utils/adminMembersHelpers.js',
  'src/components/directory/ManualMemberModal.jsx',
  'src/components/directory/ManualMemberDisciplinesSection.jsx',
  'src/components/tags/TagMembersAuditModal.jsx',
  'src/components/admin/AdminDirectoryFilterBar.jsx',
  'src/components/admin/AdminDirectoryMemberRow.jsx',
  'src/components/admin/AdminExportModal.jsx',
  'src/components/admin/MemberAccessRescueModal.jsx',
  'src/components/admin/MemberInstrumentSpecialtiesBlock.jsx',
  'src/components/admin/MemberProfileEditModal.jsx',
  'src/components/admin/PendingMemberOneClickApproval.jsx',
  'src/components/admin/SystemMaintenanceCards.jsx',
  'src/components/admin/SystemUserFilterBar.jsx',
  'src/components/admin/SystemUserHeaderBadges.jsx',
  'src/components/admin/SystemUserList.jsx',
  'src/components/admin/UserAppRightsToggles.jsx'
];

const LOT73A_NEW_SUBMODULES = [
  'src/components/onboarding/wizard/onboardingWizardUtils.js',
  'src/utils/userProfileFormUtils.js',
  'src/utils/adminMembersHelpers.js'
];

const LOT73A_LEGACY_RATCHETS = {
  'src/components/admin/SystemUserList.jsx': 681,
  'src/components/admin/MemberProfileEditModal.jsx': 633,
  'src/components/TagManager.jsx': 618,
  'src/components/SystemAdminPanel.jsx': 527,
  'src/components/profile/ProfileEditForm.jsx': 510,
  'src/hooks/useUserProfile.js': 509,
  'src/components/Trombinoscope.jsx': 447,
  'src/components/Onboarding.jsx': 425,
  'src/components/UserProfile.jsx': 330,
  'src/components/trombinoscope/trombinoscopeUtils.js': 316,
  'src/components/AdminExport.jsx': 276,
  'src/components/onboarding/HubSetupWizard.jsx': 269,
  'src/components/onboarding/OnboardingWizard.jsx': 256,
  'src/components/profile/DependentFormModal.jsx': 252,
  'src/utils/memberUtils.js': 249
};

const LOT73A_CRITICAL_STANDARD_FILES = [
  'src/components/directory/ManualMemberModal.jsx',
  'src/components/auth/PostTrialWishesCard.jsx',
  'src/components/tags/TagMembersAuditModal.jsx',
  'src/components/profile/ProfileVehicleSection.jsx',
  'src/components/onboarding/OnboardingPrivateBlock.jsx',
  'src/components/profile/MusicalOrientationForm.jsx',
  'src/components/onboarding/OnboardingPublicBlock.jsx',
  'src/components/onboarding/OnboardingVisibilityBlock.jsx',
  'src/components/onboarding/wizard/WizardStepIdentity.jsx',
  'src/components/onboarding/wizard/WizardStepMusic.jsx',
  'src/components/onboarding/wizard/WizardStepFinance.jsx',
  'src/components/onboarding/wizard/WizardStepTeamInvite.jsx',
  'src/components/profile/FamilyMembersManager.jsx',
  'src/components/admin/SystemMaintenanceCards.jsx',
  'src/components/admin/AdminExportModal.jsx'
];

function getByPath(dict, keyPath) {
  return keyPath.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), dict);
}

function makeT(dict) {
  return (keyPath, params) => {
    let val = getByPath(dict, keyPath);
    if (typeof val === 'string' && params && typeof params === 'object') {
      for (const [k, v] of Object.entries(params)) {
        val = val.replace(new RegExp(`\\{\\{?${k}\\}\\}?`, 'g'), String(v));
      }
    }
    return val;
  };
}

function collectLeaves(obj, prefix = '', out = new Map()) {
  for (const [k, v] of Object.entries(obj || {})) {
    const keyPath = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      collectLeaves(v, keyPath, out);
    } else {
      out.set(keyPath, v);
    }
  }
  return out;
}

function walkAst(node, visitor, parent = null) {
  if (!node || typeof node !== 'object') return;
  visitor(node, parent);
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'tokens' || key === 'comments') continue;
    const child = node[key];
    if (Array.isArray(child)) {
      child.forEach((item) => walkAst(item, visitor, node));
    } else if (child && typeof child.type === 'string') {
      walkAst(child, visitor, node);
    }
  }
}

const UI_ATTRS = new Set(['placeholder', 'title', 'aria-label', 'label', 'sublabel']);
const isPunctOrEmoji = (s) => /^[\p{Emoji}\uFE0F\u200D\p{P}\p{S}\d\s×✕✓⏳←→▾▴•:+\-/—–|°%"'()[\]{}]+$/u.test(s);
const isVisibleText = (s) => /[a-zA-ZÀ-ÿ]{2,}/.test(s) && !/^https?:\/\//.test(s) && !/^[A-Z0-9_./:-]+$/.test(s);

let passed = 0;
function test(label, fn) {
  fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log(`🧪 Lot 7.3-A — Certification AST (${LOT73A_FILES.length} fichiers) : Purge alert(), Devises, Locales & i18n FR | PT-BR\n`);

// ---------------------------------------------------------------------------
// 1. Audit AST complet : Zéro dialogue natif, Zéro chaîne visible FR, Devises & Locales
// ---------------------------------------------------------------------------
test(`1.1 Audit AST sur les ${LOT73A_FILES.length} fichiers du périmètre 7.3-A : 0 alert/confirm natif, 0 chaîne FR hors t(...), 0 €, 0 fr-FR figé`, () => {
  const nativeDialogs = [];
  const i18nOffenders = [];
  const euroOffenders = [];
  const localeOffenders = [];

  for (const rel of LOT73A_FILES) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Fichier manquant dans le périmètre 7.3-A : ${rel}`);
    const src = fs.readFileSync(abs, 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (/€/.test(clean)) euroOffenders.push(rel);

    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });
    walkAst(ast, (node, parent) => {
      if (node.type === 'CallExpression') {
        const callee = node.callee;
        if (callee.type === 'Identifier' && callee.name === 'alert') {
          nativeDialogs.push(`alert() @ ${rel}:${node.loc?.start.line}`);
        }
        if (
          callee.type === 'MemberExpression' &&
          callee.object?.name === 'window' &&
          (callee.property?.name === 'alert' || callee.property?.name === 'confirm')
        ) {
          nativeDialogs.push(`window.${callee.property.name}() @ ${rel}:${node.loc?.start.line}`);
        }
        if (
          callee.type === 'MemberExpression' &&
          /^toLocale(?:Date|Time)?String$/.test(callee.property?.name || '') &&
          node.arguments?.[0]?.type === 'StringLiteral' &&
          node.arguments[0].value === 'fr-FR'
        ) {
          localeOffenders.push(`${rel}:${node.loc?.start.line}`);
        }
        if (callee.type === 'Identifier' && callee.name === 'confirm' && node.arguments?.[0]?.type === 'ObjectExpression') {
          for (const prop of node.arguments[0].properties) {
            const key = prop.key?.name || prop.key?.value;
            if (['title', 'message', 'confirmText', 'cancelText'].includes(key) && prop.value?.type === 'StringLiteral') {
              i18nOffenders.push(`confirm.${key} @ ${rel}:${prop.loc?.start.line} -> "${prop.value.value}"`);
            }
          }
        }
        if (callee.type === 'Identifier' && callee.name === 'showToast' && node.arguments?.[0]?.type === 'StringLiteral') {
          i18nOffenders.push(`showToast() @ ${rel}:${node.loc?.start.line} -> "${node.arguments[0].value}"`);
        }
      }

      if (node.type === 'JSXText') {
        const text = node.value.trim();
        if (text && !isPunctOrEmoji(text) && isVisibleText(text)) {
          i18nOffenders.push(`JSXText @ ${rel}:${node.loc?.start.line} -> "${text}"`);
        }
      }

      if (node.type === 'JSXAttribute' && UI_ATTRS.has(node.name?.name)) {
        if (node.value?.type === 'StringLiteral') {
          const val = node.value.value.trim();
          if (val && !isPunctOrEmoji(val) && isVisibleText(val)) {
            i18nOffenders.push(`${node.name.name} @ ${rel}:${node.loc?.start.line} -> "${val}"`);
          }
        }
        if (node.value?.type === 'JSXExpressionContainer' && node.value.expression?.type === 'TemplateLiteral') {
          for (const q of node.value.expression.quasis) {
            const txt = q.value.cooked.trim();
            if (txt && !isPunctOrEmoji(txt) && isVisibleText(txt)) {
              i18nOffenders.push(`${node.name.name} template @ ${rel}:${q.loc?.start.line} -> "${txt}"`);
            }
          }
        }
      }

      if (node.type === 'JSXExpressionContainer' && parent?.type === 'JSXElement') {
        const inspectExpr = (expr) => {
          if (!expr) return;
          if (expr.type === 'StringLiteral') {
            const v = expr.value.trim();
            if (v && !isPunctOrEmoji(v) && isVisibleText(v)) {
              i18nOffenders.push(`JSXExpr @ ${rel}:${expr.loc?.start.line} -> "${v}"`);
            }
          } else if (expr.type === 'ConditionalExpression') {
            inspectExpr(expr.consequent);
            inspectExpr(expr.alternate);
          } else if (expr.type === 'LogicalExpression' && (expr.operator === '||' || expr.operator === '&&' || expr.operator === '??')) {
            inspectExpr(expr.right);
          }
        };
        inspectExpr(node.expression);
      }
    });
  }

  assert.deepEqual(nativeDialogs, [], `Dialogues natifs détectés :\n${nativeDialogs.join('\n')}`);
  assert.deepEqual(i18nOffenders, [], `Chaînes visibles hors t(...) détectées :\n${i18nOffenders.join('\n')}`);
  assert.deepEqual(euroOffenders, [], `Symbole € codé en dur détecté dans : ${euroOffenders.join(', ')}`);
  assert.deepEqual(localeOffenders, [], `Locale 'fr-FR' figée sans bascule pt-BR dans : ${localeOffenders.join(', ')}`);
});

// ---------------------------------------------------------------------------
// 2. Parité linguistique stricte 1:1 (Lot 7.3-A & Dictionnaires complets)
// ---------------------------------------------------------------------------
test('2.1 Résolution 100 % des clés statiques t(...) du Lot 7.3-A + Parité globale FR === PT-BR (0 valeur vide, variables identiques)', () => {
  const missingFr = [];
  const missingPt = [];

  for (const rel of LOT73A_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of src.matchAll(/\b(?:t|translate)\s*\(\s*['"]([a-zA-Z0-9_.]+)['"]/g)) {
      const key = m[1];
      if (getByPath(fr, key) === undefined) missingFr.push(`${key} @ ${rel}`);
      if (getByPath(pt, key) === undefined) missingPt.push(`${key} @ ${rel}`);
    }
  }

  assert.deepEqual(missingFr, [], `Clés manquantes dans fr.js : ${missingFr.join(', ')}`);
  assert.deepEqual(missingPt, [], `Clés manquantes dans pt.js : ${missingPt.join(', ')}`);

  const lot73aNamespaces = ['onboardingUi', 'profileUi', 'trombiUi', 'adminMembersUi', 'tagManagerUi'];
  const extractVars = (str) => Array.from(String(str).matchAll(/\{(\w+)\}/g)).map((m) => m[1]).sort();

  for (const ns of lot73aNamespaces) {
    const frKeys = Object.keys(fr[ns] || {}).sort();
    const ptKeys = Object.keys(pt[ns] || {}).sort();
    assert.ok(frKeys.length > 0, `Namespace ${ns} vide`);
    assert.deepEqual(frKeys, ptKeys, `Divergence FR vs PT-BR sur ${ns}`);
    for (const k of frKeys) {
      assert.ok(String(fr[ns][k]).trim().length > 0, `Valeur vide dans fr.${ns}.${k}`);
      assert.ok(String(pt[ns][k]).trim().length > 0, `Valeur vide dans pt.${ns}.${k}`);
      assert.deepEqual(extractVars(fr[ns][k]), extractVars(pt[ns][k]), `Divergence placeholders sur ${ns}.${k}`);
      assert.equal(/€/.test(fr[ns][k]), false, `Symbole € interdit dans fr.${ns}.${k}`);
      assert.equal(/€/.test(pt[ns][k]), false, `Symbole € interdit dans pt.${ns}.${k}`);
    }
  }

  const frLeaves = collectLeaves(fr);
  const ptLeaves = collectLeaves(pt);
  assert.equal(frLeaves.size, ptLeaves.size, `Total clés feuilles FR (${frLeaves.size}) !== PT-BR (${ptLeaves.size})`);
  for (const [k, v] of frLeaves.entries()) {
    assert.ok(ptLeaves.has(k), `Clé absente de pt.js : ${k}`);
    assert.ok(String(v).trim().length > 0, `Valeur vide dans fr.js : ${k}`);
    assert.ok(String(ptLeaves.get(k)).trim().length > 0, `Valeur vide dans pt.js : ${k}`);
  }
});

// ---------------------------------------------------------------------------
// 3. Invariance Firestore & Helpers bilingues FR | PT-BR
// ---------------------------------------------------------------------------
test('3.1 Helpers bilingues (anniversaires FR/PT-BR, véhicules, wizard, tags) & Invariance des valeurs techniques Firestore', () => {
  const tFr = makeT(fr);
  const tPt = makeT(pt);

  assert.equal(formatBirthdayShort('1990-05-20', 'fr'), '20 Mai');
  assert.equal(formatBirthdayShort('1990-05-20', 'pt'), '20 Maio');
  assert.equal(formatBirthdayShort('1988-03-08', 'pt'), '8 Março');

  assert.equal(translateVehicleTypeLabel('Citadine', tFr), 'Citadine');
  assert.equal(translateVehicleTypeLabel('Citadine', tPt), 'Hatch compacto');
  assert.equal(translateVehicleTypeLabel('Van / Utilitaire', tPt), 'Van / Utilitário');

  const labelsPt = getMissingProfileFieldLabels(['telephone', 'droitImage'], tPt);
  assert.equal(labelsPt.length, 2);
  assert.ok(labelsPt[0].length > 0 && labelsPt[1].length > 0);

  const wizPt = buildInitialOnboardingWizardData({}, tPt);
  assert.equal(wizPt.optionsCotisation[0].nom, pt.onboardingUi.wizDefaultFormulaName);
  assert.equal(buildOnboardingWizardStepTitles(tPt)[3].label, pt.onboardingUi.wizStep4Short);

  assert.equal(isMemberCarrierOfTag({ tags: ['Trésorier'] }, { id: 'trésorier', nomM: 'Trésorier', nomF: 'Trésorière' }), true);
  assert.equal(isMemberCarrierOfTag({ tags: ['Mestre'] }, { id: 'trésorier', nomM: 'Trésorier', nomF: 'Trésorière' }), false);

  // Invariance stricte des valeurs techniques Firestore dans les formulaires modifiés
  const profileEditSrc = fs.readFileSync(path.join(ROOT, 'src/components/profile/ProfileEditForm.jsx'), 'utf8');
  for (const tech of ['"droitier"', '"gaucher"', "'XS'", "'XXL'", "'Végétarien'"]) {
    assert.ok(profileEditSrc.includes(tech), `Valeur technique ${tech} absente de ProfileEditForm.jsx`);
  }
  const sysListSrc = fs.readFileSync(path.join(ROOT, 'src/components/admin/SystemUserList.jsx'), 'utf8');
  for (const tech of ['value="membre"', 'value="admin"', 'value="mestre"', 'value="droitier"', 'value="gaucher"']) {
    assert.ok(sysListSrc.includes(tech), `Valeur technique ${tech} absente de SystemUserList.jsx`);
  }
  const wizFinanceSrc = fs.readFileSync(path.join(ROOT, 'src/components/onboarding/wizard/WizardStepFinance.jsx'), 'utf8');
  assert.ok(wizFinanceSrc.includes('useAssociationCurrency'), 'WizardStepFinance doit consommer useAssociationCurrency');
  const onboardingSrc = fs.readFileSync(path.join(ROOT, 'src/components/Onboarding.jsx'), 'utf8');
  assert.ok(onboardingSrc.includes('useAssociationCurrency'), 'Onboarding doit consommer useAssociationCurrency');
});

// ---------------------------------------------------------------------------
// 4. Loi Anti-Monolithe & Mode Cliquet strict (Lot 7.3-A)
// ---------------------------------------------------------------------------
test('4.1 Plafonds stricts respectés (<= 145 L nouveaux sous-modules, <= 220 L standards critiques, cliquet legacy)', () => {
  for (const rel of LOT73A_NEW_SUBMODULES) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= 145, `Nouveau sous-module ${rel} dépasse 145 L utiles (${u})`);
  }

  for (const [rel, cap] of Object.entries(LOT73A_LEGACY_RATCHETS)) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= cap, `${rel} dépasse son cliquet (${u} > ${cap})`);
  }

  for (const rel of LOT73A_CRITICAL_STANDARD_FILES) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= 220, `Fichier standard ${rel} dépasse 220 L utiles (${u})`);
  }
});

console.log(`\n🏆 Lot 7.3-A : ${passed} / ${passed} groupes d'assertions VALIDÉS (100 % PASS) !`);
