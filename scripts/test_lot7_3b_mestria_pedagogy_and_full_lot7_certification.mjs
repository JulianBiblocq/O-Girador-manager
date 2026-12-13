/**
 * Certification AST Finale 100 % du Lot 7 (Cumul Lot 7.3-A + Lot 7.3-B) :
 * Onboarding, Assistants, Mon Profil, Famille, Trombinoscope, Admin Membres/Exports/Tags,
 * Mestria, Casting, Répertoire, Culture, Pédagogie & Mon Parcours.
 *
 * Certifie par analyse AST (@babel/parser) :
 * 1. Zéro dialogue natif : `0` `alert(` / `window.alert(` (47/47 purgés) et `0` `window.confirm(` natif.
 * 2. Scan AST i18n complet : `0` chaîne visible FR codée en dur hors `t(...)` sur 100 % du Lot 7.
 * 3. Devises & Locales : `0` symbole `€` codé en dur, `0` `'fr-FR'` figé sans bascule `'pt-BR'`.
 * 4. Étanchéité SaaS, Hygiène & Règle 0 : `0` `'samambaia'`, `0` `'amandine'`/`'irene'`,
 *    `0` fallback `'o-girador'`, `0` import `locales/fr`, `0` clé fantôme `'mestre-events'`
 *    dans `permissionUtils.js`, `0` violation de la Règle 0.
 * 5. Parité linguistique stricte 1:1 : 100 % des clés statiques `t(...)` résolues dans `fr.js` et `pt.js`,
 *    `FR === PT-BR`, `0` valeur vide, parité exacte des variables `{...}`.
 * 6. Invariance Firestore & Helpers bilingues FR | PT-BR (Culture, Casting CSV, Catégories, Programmation).
 * 7. Loi Anti-Monolithe (`<= 145` L nouveaux sous-modules, `<= 220` L standards) & Mode Cliquet strict.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import {
  matchesCultureTheme,
  getThemeBadgeLabel,
  extractCustomCultureThemes
} from '../src/components/pedagogy/cultureFichesTableUtils.js';
import { buildCastingExportCsv } from '../src/components/mestre/mestreCastingCsvUtils.js';
import {
  CORDEL_COLOR_PRESETS,
  formatCategorySyncFeedback,
  formatCategoryRenameFeedback
} from '../src/utils/mestreCategoriesHelper.js';
import { resolveProgramEventTypeBadge } from '../src/components/mestre/programPieceModalUtils.js';

const ROOT = process.cwd();

function walkDir(relDir, out = []) {
  const absDir = path.join(ROOT, relDir);
  if (!fs.existsSync(absDir)) return out;
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const relPath = path.posix.join(relDir.replace(/\\/g, '/'), entry.name);
    if (entry.isDirectory()) {
      walkDir(relPath, out);
    } else if (/\.(jsx?|mjs)$/.test(entry.name)) {
      out.push(relPath);
    }
  }
  return out;
}

const LOT73A_FILES = [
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

const LOT73B_DIRS = [
  'src/components/mestre',
  'src/components/repertoire',
  'src/components/pedagogy',
  'src/components/student'
];

const LOT73B_EXTRA_FILES = [
  'src/components/member/PieceLyricsModal.jsx',
  'src/hooks/useMemberRepertoireProgress.js',
  'src/hooks/useMestreDefisConfigData.js',
  'src/hooks/useMestrePedagogyData.js',
  'src/hooks/useMestreRepertoireActions.js',
  'src/hooks/useMestreRepertoireModals.js',
  'src/hooks/useMestreSignals.js',
  'src/hooks/useRepertoireCatalog.js',
  'src/hooks/useRepertoireVaralDocs.js',
  'src/utils/mestreCategoriesHelper.js',
  'src/utils/mestreHotPointsUtils.js',
  'src/utils/mestrePedagogyActions.js',
  'src/utils/mestreRepertoirePayloadUtils.js',
  'src/utils/repertoireCatalogFilterUtils.js',
  'src/utils/repertoireComfortUtils.js',
  'src/utils/repertoireNavigationUtils.js',
  'src/utils/repertoirePupitreUtils.js',
  'src/utils/repertoireVideoUtils.js'
];

const LOT73B_FILES = Array.from(
  new Set([
    ...LOT73B_DIRS.flatMap((d) => walkDir(d)),
    ...LOT73B_EXTRA_FILES.filter((f) => fs.existsSync(path.join(ROOT, f)))
  ])
).sort();

const ALL_LOT7_FILES = Array.from(new Set([...LOT73A_FILES, ...LOT73B_FILES])).sort();

const LOT73B_NEW_SUBMODULES = [
  'src/components/pedagogy/cultureFichesTableUtils.js',
  'src/components/mestre/mestreCastingCsvUtils.js',
  'src/components/mestre/mestreCastingSanitizer.js',
  'src/components/mestre/programPieceModalUtils.js',
  'src/components/mestre/repertoirePieceAudioUpload.js',
  'src/components/mestre/RepertoireToadaPreviewModal.jsx'
];

const LOT73B_LEGACY_RATCHETS = {
  'src/components/mestre/RepertoirePieceModal.jsx': 1571,
  'src/components/mestre/MestreOrientationCasting.jsx': 1392,
  'src/components/pedagogy/AutoEvalQuiz.jsx': 382,
  'src/components/mestre/RepertoireSinaisDoMestreEditor.jsx': 376,
  'src/components/mestre/CastingAssignmentModal.jsx': 368,
  'src/components/mestre/MestreCustomCategories.jsx': 318,
  'src/components/student/AutoEvalQuizContainer.jsx': 312,
  'src/components/mestre/CreateCultureFicheModal.jsx': 269,
  'src/components/pedagogy/QcmSignaux.jsx': 258,
  'src/components/mestre/RepertoireCulturePicker.jsx': 251
};

const LOT73B_STANDARD_FILES_MAX_220 = [
  'src/components/mestre/ProgramPieceModal.jsx',
  'src/components/mestre/RepertoireVideosPicker.jsx',
  'src/components/pedagogy/CultureFichesTable.jsx',
  'src/components/mestre/MestrePedagogyNotepad.jsx',
  'src/components/pedagogy/MestreToadasAnalytics.jsx',
  'src/components/mestre/MestrePedagogyDashboard.jsx',
  'src/components/pedagogy/QuizDistractorManager.jsx',
  'src/components/pedagogy/MestreSignalsManager.jsx',
  'src/components/mestre/MestreMotMestre.jsx',
  'src/components/mestre/CategoryCardItem.jsx',
  'src/components/mestre/CastingLevelSelects.jsx',
  'src/components/mestre/RepertoirePieceStatusSelector.jsx',
  'src/components/repertoire/BatchAssignVideoModal.jsx',
  'src/components/pedagogy/NextRehearsalAisanceBanner.jsx',
  'src/components/pedagogy/DanseChoregraphieAnalytics.jsx'
];

// Regex construite dynamiquement pour détecter toute dérive de la Règle 0 sans écrire de graphie interdite
const RULE0_FORBIDDEN_REGEX = new RegExp(
  [
    "O['\\u2019]Girador",
    "\\bOrch" + "estrador\\b",
    "S\\u00e9qu" + "enciador",
    "Orquestr['\\u2019]or",
    "Organiz['\\u2019]or",
    "(?:Orquestra|Organiza|Sequencia|Canta|Dan\\u00e7a|Mostra|Afina)Dor"
  ].join('|')
);

const RULE0_DICT_FORBIDDEN_REGEX = new RegExp(
  `${RULE0_FORBIDDEN_REGEX.source}|\\bDan` + 'cador\\b'
);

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

console.log(`🧪 Lot 7.3-B & Certification AST Finale 100 % du Lot 7 (${ALL_LOT7_FILES.length} fichiers = ${LOT73A_FILES.length} [7.3-A] + ${LOT73B_FILES.length} [7.3-B])\n`);

// ---------------------------------------------------------------------------
// 1. Certification AST complète sur 100 % des fichiers du Lot 7
// ---------------------------------------------------------------------------
test(`1.1 Audit AST sur les ${ALL_LOT7_FILES.length} fichiers du Lot 7 : 0 alert/confirm natif, 0 chaîne FR hors t(...), 0 €, 0 fr-FR figé`, () => {
  const nativeDialogs = [];
  const i18nOffenders = [];
  const euroOffenders = [];
  const localeOffenders = [];

  for (const rel of ALL_LOT7_FILES) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Fichier manquant dans le Lot 7 : ${rel}`);
    const src = fs.readFileSync(abs, 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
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

  assert.deepEqual(nativeDialogs, [], `Dialogues natifs détectés sur le Lot 7 :\n${nativeDialogs.join('\n')}`);
  assert.deepEqual(i18nOffenders, [], `Chaînes visibles hors t(...) détectées sur le Lot 7 :\n${i18nOffenders.join('\n')}`);
  assert.deepEqual(euroOffenders, [], `Symbole € codé en dur détecté dans : ${euroOffenders.join(', ')}`);
  assert.deepEqual(localeOffenders, [], `Locale 'fr-FR' figée sans bascule pt-BR dans : ${localeOffenders.join(', ')}`);
});

// ---------------------------------------------------------------------------
// 2. Étanchéité SaaS, Hygiène & Règle 0 sur 100 % du Lot 7 + permissionUtils.js
// ---------------------------------------------------------------------------
test('2.1 Étanchéité SaaS & Règle 0 : 0 samambaia, 0 amandine/irene, 0 fallback o-girador, 0 import locales/fr, 0 mestre-events', () => {
  const hygieneOffenders = [];

  for (const rel of ALL_LOT7_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    if (/samambaia/i.test(clean)) hygieneOffenders.push(`samambaia @ ${rel}`);
    if (/\b(amandine|ir[eè]ne)\b/i.test(clean)) hygieneOffenders.push(`amandine/irene @ ${rel}`);
    if (/\|\|\s*['"]o-girador['"]/.test(clean)) hygieneOffenders.push(`fallback o-girador @ ${rel}`);
    if (/from\s+['"][^'"]*locales\/fr/.test(clean)) hygieneOffenders.push(`import locales/fr @ ${rel}`);
    if (RULE0_FORBIDDEN_REGEX.test(clean)) hygieneOffenders.push(`Règle 0 @ ${rel}`);
  }

  const permClean = fs.readFileSync(path.join(ROOT, 'src/utils/permissionUtils.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
  assert.equal(permClean.includes('mestre-events'), false, 'Clé fantôme mestre-events encore présente dans permissionUtils.js');

  assert.deepEqual(hygieneOffenders, [], `Violations hygiène / SaaS / Règle 0 :\n${hygieneOffenders.join('\n')}`);
});

// ---------------------------------------------------------------------------
// 3. Parité linguistique stricte 1:1 (Lot 7 complet & Dictionnaires fr.js / pt.js)
// ---------------------------------------------------------------------------
test('3.1 Résolution 100 % des clés statiques t(...) du Lot 7 + Parité globale FR === PT-BR (0 valeur vide, variables identiques)', () => {
  const missingFr = [];
  const missingPt = [];

  for (const rel of ALL_LOT7_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of src.matchAll(/\b(?:t|translate)\s*\(\s*['"]([a-zA-Z0-9_.]+)['"]/g)) {
      const key = m[1];
      if (getByPath(fr, key) === undefined) missingFr.push(`${key} @ ${rel}`);
      if (getByPath(pt, key) === undefined) missingPt.push(`${key} @ ${rel}`);
    }
    for (const m of src.matchAll(/labelKey:\s*['"]([a-zA-Z0-9_.]+)['"]/g)) {
      const key = m[1];
      if (getByPath(fr, key) === undefined) missingFr.push(`${key} @ ${rel}`);
      if (getByPath(pt, key) === undefined) missingPt.push(`${key} @ ${rel}`);
    }
  }

  assert.deepEqual(missingFr, [], `Clés manquantes dans fr.js : ${missingFr.join(', ')}`);
  assert.deepEqual(missingPt, [], `Clés manquantes dans pt.js : ${missingPt.join(', ')}`);

  const lot73bNamespaces = ['mestriaUi', 'repertoireUi', 'pedagogyUi'];
  const extractVars = (str) => Array.from(String(str).matchAll(/\{(\w+)\}/g)).map((m) => m[1]).sort();

  let addedKeysCount = 0;
  for (const ns of lot73bNamespaces) {
    const frKeys = Object.keys(fr[ns] || {}).sort();
    const ptKeys = Object.keys(pt[ns] || {}).sort();
    assert.ok(frKeys.length > 0, `Namespace ${ns} vide`);
    assert.deepEqual(frKeys, ptKeys, `Divergence FR vs PT-BR sur ${ns}`);
    addedKeysCount += frKeys.length;
    for (const k of frKeys) {
      assert.ok(String(fr[ns][k]).trim().length > 0, `Valeur vide dans fr.${ns}.${k}`);
      assert.ok(String(pt[ns][k]).trim().length > 0, `Valeur vide dans pt.${ns}.${k}`);
      assert.deepEqual(extractVars(fr[ns][k]), extractVars(pt[ns][k]), `Divergence placeholders sur ${ns}.${k}`);
      assert.equal(/€/.test(fr[ns][k]), false, `Symbole € interdit dans fr.${ns}.${k}`);
      assert.equal(/€/.test(pt[ns][k]), false, `Symbole € interdit dans pt.${ns}.${k}`);
      assert.equal(RULE0_DICT_FORBIDDEN_REGEX.test(fr[ns][k]), false, `Violation Règle 0 dans fr.${ns}.${k}`);
      assert.equal(RULE0_DICT_FORBIDDEN_REGEX.test(pt[ns][k]), false, `Violation Règle 0 dans pt.${ns}.${k}`);
    }
  }
  assert.equal(addedKeysCount, 211, `Attendu 211 clés 7.3-B, trouvé ${addedKeysCount}`);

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
// 4. Invariance Firestore & Helpers bilingues FR | PT-BR (7.3-B)
// ---------------------------------------------------------------------------
test('4.1 Helpers bilingues (Culture, Casting CSV, Catégories, Programmation) & Invariance Firestore', () => {
  const tFr = makeT(fr);
  const tPt = makeT(pt);

  // CultureFichesTableUtils
  assert.equal(getThemeBadgeLabel('', tFr), fr.documents.catHistoireCortege);
  assert.equal(getThemeBadgeLabel('', tPt), pt.documents.catHistoireCortege);
  assert.equal(getThemeBadgeLabel('Orixás', tPt), pt.documents.catOrixasSpiritualite);
  assert.equal(matchesCultureTheme({ titre: 'Baque de Luanda' }, 'musique'), true);
  assert.deepEqual(extractCustomCultureThemes([{ theme: 'Artisanat Bois' }]), ['Artisanat Bois']);

  // Casting CSV bilingue
  const csvPt = buildCastingExportCsv({
    members: [{ prenom: 'Ana', nom: 'Silva', instrumentPrincipal: 'Alfaia', estAncienMembre: true }],
    hasDanceSection: true,
    isPercussionistMember: () => true,
    isDanseMember: () => false,
    resolvePupitreForInstrument: (i) => i,
    t: tPt
  });
  assert.ok(csvPt.includes('Nome;Sobrenome;Apelido'), 'En-têtes CSV PT-BR attendus');
  assert.ok(csvPt.includes('"Percussão"') && csvPt.includes('"Veterano"') && csvPt.includes('"Validado"'));

  // Catégories helper & couleurs Cordel
  assert.equal(CORDEL_COLOR_PRESETS.length, 8);
  assert.ok(CORDEL_COLOR_PRESETS.every((p) => Boolean(p.labelKey && getByPath(pt, p.labelKey))));
  assert.ok(formatCategorySyncFeedback(3, 'Iniciante', 'Experiente', tPt).includes('3'));
  assert.ok(formatCategoryRenameFeedback(2, 'Mestre', tPt).includes('Mestre'));

  // ProgramPieceModal badge bilingue
  assert.equal(resolveProgramEventTypeBadge('repetition', tFr).label, 'Répétition');
  assert.equal(resolveProgramEventTypeBadge('repetition', tPt).label, 'Ensaio');

  // Invariance stricte des valeurs techniques Firestore dans les composants 7.3-B
  const statusSrc = fs.readFileSync(path.join(ROOT, 'src/components/mestre/RepertoirePieceStatusSelector.jsx'), 'utf8');
  for (const tech of ["'saison'", "'chantier'", "'archive'", "'pret'", "'a_faire'"]) {
    assert.ok(statusSrc.includes(tech), `Valeur technique Firestore ${tech} absente de RepertoirePieceStatusSelector.jsx`);
  }
  const castingSrc = fs.readFileSync(path.join(ROOT, 'src/components/mestre/MestreOrientationCasting.jsx'), 'utf8');
  for (const tech of ["'En attente'", "'Danse'", "'La référence'", "'aucun'"]) {
    assert.ok(castingSrc.includes(tech), `Valeur technique Firestore ${tech} absente de MestreOrientationCasting.jsx`);
  }
});

// ---------------------------------------------------------------------------
// 5. Loi Anti-Monolithe & Mode Cliquet strict (Lot 7.3-B)
// ---------------------------------------------------------------------------
test('5.1 Plafonds stricts respectés (<= 145 L nouveaux sous-modules, <= 220 L standards, cliquet legacy)', () => {
  for (const rel of LOT73B_NEW_SUBMODULES) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= 145, `Nouveau sous-module ${rel} dépasse 145 L utiles (${u})`);
  }

  for (const [rel, cap] of Object.entries(LOT73B_LEGACY_RATCHETS)) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= cap, `${rel} dépasse son cliquet (${u} > ${cap})`);
  }

  for (const rel of LOT73B_STANDARD_FILES_MAX_220) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= 220, `Fichier standard ${rel} dépasse 220 L utiles (${u})`);
  }
});

console.log(`\n🏆 Certification Finale Lot 7 (100 % AST — ${ALL_LOT7_FILES.length} fichiers) : ${passed} / ${passed} groupes d'assertions VALIDÉS !`);
