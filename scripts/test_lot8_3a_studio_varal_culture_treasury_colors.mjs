/**
 * Batterie de tests automatisés & Certification AST — Lot 8.3-A :
 * Pôle Studio & Moteur Varal (Purge alert(), Multi-Univers, Devises/Locales, FR | PT-BR)
 * + Taxonomie Varal Culture (Suppression Folklore, Activation Nations et Mestres)
 * + Couleurs Comptables Trésorerie Indépendantes du Branding.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import {
  filterCultureDocsByTheme,
  isNationsMestresCategory,
  resolveCultureThemeKey
} from '../src/utils/varalCultureThemeUtils.js';
import {
  CULTURE_TABLE_THEME_FILTERS,
  matchesCultureTheme,
  getThemeBadgeLabel
} from '../src/components/pedagogy/cultureFichesTableUtils.js';
import {
  DEFAULT_STUDIO_LEXIQUE,
  DEFAULT_STUDIO_HASHTAGS,
  CULTURAL_EQUIVALENCES,
  getStudioLexiqueDefaultsForUniverse
} from '../src/config/studioSocialConfig.js';
import { convertCommissionToVaralDoc } from '../src/utils/commissionVaralAdapter.js';
import { buildCultureFicheQuestions } from '../src/utils/quiz/quizSheetOrixaAndThemeBuilder.js';

const ROOT = process.cwd();

function walkJsFiles(relDir) {
  const absDir = path.join(ROOT, relDir);
  if (!fs.existsSync(absDir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const childRel = path.posix.join(relDir.replace(/\\/g, '/'), entry.name);
    if (entry.isDirectory()) out.push(...walkJsFiles(childRel));
    else if (/\.(js|jsx)$/.test(entry.name)) out.push(childRel);
  }
  return out;
}

const LOT83A_FILES = Array.from(new Set([
  // 1. Pôle Studio & Registre médias d'événements
  ...walkJsFiles('src/components/studio'),
  'src/components/StudioSocial.jsx',
  'src/components/association-settings/TabCommunication.jsx',
  'src/components/association-settings/vitrine/NewsletterBrevoBlock.jsx',
  'src/hooks/useNewsletterData.js',
  'src/config/studioSocialConfig.js',
  'src/config/studioUniversePresets.js',
  'src/utils/studioSocialLexiqueActions.js',
  'src/utils/studioSocialCanvasRenderer.js',
  'src/utils/studioEventAlbumVaralHelper.js',
  // 2. Moteur Varal transversal & Thèmes Culture
  ...walkJsFiles('src/components/documents'),
  'src/components/WidgetDocuments.jsx',
  'src/components/VaralCategoryRope.jsx',
  'src/components/DocumentUploadForm.jsx',
  'src/hooks/useVaralData.js',
  'src/hooks/useDocumentUploadPipeline.js',
  'src/utils/documentSingleSubmitService.js',
  'src/utils/documentCulturePayloadHelper.js',
  'src/utils/documentFormFieldHelper.js',
  'src/utils/varalCultureThemeUtils.js',
  'src/utils/commissionVaralAdapter.js',
  'src/utils/varalClassificationUtils.js',
  'src/utils/documentCategories.js',
  'src/components/SongCard.jsx',
  ...walkJsFiles('src/components/song'),
  'src/components/CultureCard.jsx',
  'src/components/SeloAxeStamp.jsx',
  'src/components/pedagogy/CultureFichesTable.jsx',
  'src/components/pedagogy/cultureFichesTableUtils.js',
  'src/components/mestre/CreateCultureFicheModal.jsx',
  'src/components/mestre/RepertoireCulturePicker.jsx',
  'src/utils/quiz/quizSheetOrixaAndThemeBuilder.js'
])).filter((rel) => fs.existsSync(path.join(ROOT, rel)));

const LOT83A_NEW_SUBMODULES = [
  'src/components/documents/form/DocumentFormCultureChaptersAndDance.jsx',
  'src/components/documents/varal/cultureCardHelpers.jsx',
  'src/components/documents/varal/DocumentViewerReportSection.jsx',
  'src/components/documents/varal/DocumentViewerStatutsSection.jsx',
  'src/config/studioUniversePresets.js',
  'src/utils/studioSocialCanvasRenderer.js',
  'src/utils/studioEventAlbumVaralHelper.js',
  'src/utils/varalCultureThemeUtils.js',
  'src/styles/public-rich-text.css'
];

const LOT83A_CRITICAL_STANDARD_FILES = [
  'src/components/association-settings/vitrine/NewsletterBrevoBlock.jsx',
  'src/components/studio/StudioPhotoQrPrintModal.jsx',
  'src/components/documents/CostumerieDocumentsTable.jsx',
  'src/components/documents/LutherieDocumentsTable.jsx',
  'src/components/studio/StudioLexiqueManager.jsx',
  'src/hooks/useNewsletterData.js',
  'src/components/pedagogy/CultureFichesTable.jsx'
];

const LOT83A_LEGACY_RATCHETS = {
  'src/components/StudioSocial.jsx': 1174,
  'src/components/DocumentUploadForm.jsx': 813,
  'src/hooks/useVaralData.js': 757,
  'src/components/WidgetDocuments.jsx': 729,
  'src/components/documents/form/DocumentFormFabricationFields.jsx': 548,
  'src/components/documents/form/DocumentFormCultureFields.jsx': 489,
  'src/components/documents/DocumentViewerModal.jsx': 477,
  'src/components/studio/StudioEventsMediaTable.jsx': 466,
  'src/components/studio/FramaspaceGalleryViewer.jsx': 450,
  'src/components/association-settings/TabCommunication.jsx': 393,
  'src/components/studio/EventsDataGrid.jsx': 347,
  'src/components/documents/varal/VaralBookletCover.jsx': 345,
  'src/components/studio/EventsDataGridRow.jsx': 345,
  'src/components/CultureCard.jsx': 345,
  'src/components/studio/StudioEventsManager.jsx': 303,
  'src/components/mestre/CreateCultureFicheModal.jsx': 269,
  'src/components/studio/StudioMultiPhotoManager.jsx': 265,
  'src/components/studio/StudioEventMediaAccordionRow.jsx': 259,
  'src/components/mestre/RepertoireCulturePicker.jsx': 251,
  'src/components/documents/form/DocumentFormQuizBuilder.jsx': 230,
  'src/index.css': 1158
};

const TREASURY_COLOR_FILES = [
  'src/components/treasury/TreasuryBalanceSummaryCards.jsx',
  'src/components/treasury/TreasuryBreakdownCard.jsx',
  'src/components/treasury/BankAccountsTracker.jsx',
  'src/components/ReportsExports.jsx',
  'src/components/treasury/TreasuryCotisations.jsx',
  'src/components/MemberTreasuryRow.jsx',
  'src/components/treasury/TreasuryEventsRow.jsx',
  'src/components/treasury/TreasuryOperations.jsx',
  'src/components/treasury/TreasuryExpenseClaims.jsx',
  'src/components/WidgetTreasury.jsx'
];

const ALL_FINANCIAL_COLOR_AUDIT_FILES = Array.from(new Set([
  ...walkJsFiles('src/components/treasury'),
  ...walkJsFiles('src/components/expenses'),
  'src/components/ReportsExports.jsx',
  'src/components/MemberTreasuryRow.jsx',
  'src/components/KilometricReimbursementManager.jsx',
  'src/components/WidgetTreasury.jsx',
  'src/components/TreasuryManager.jsx',
  'src/components/orders/MemberOrdersPaymentAlert.jsx',
  'src/components/orders/OrderPaymentControls.jsx'
])).filter((rel) => fs.existsSync(path.join(ROOT, rel)));

function getByPath(dict, keyPath) {
  return keyPath.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), dict);
}

function walkAst(node, visitor, parent = null) {
  if (!node || typeof node !== 'object') return;
  visitor(node, parent);
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'tokens' || key === 'comments') continue;
    const child = node[key];
    if (Array.isArray(child)) child.forEach((item) => walkAst(item, visitor, node));
    else if (child && typeof child.type === 'string') walkAst(child, visitor, node);
  }
}

const UI_ATTRS = new Set(['placeholder', 'title', 'aria-label', 'label', 'sublabel']);
const isVisibleText = (s) => /[a-zA-ZÀ-ÿ]{2,}/.test(s) && !/^https?:\/\//.test(s) && !/^[A-Z0-9_./:-]+$/.test(s);
const extractPlaceholders = (str) =>
  Array.from(String(str || '').matchAll(/\{\{?([a-zA-Z0-9_]+)\}?\}/g))
    .map((m) => m[1])
    .sort();

let passed = 0;
function test(label, fn) {
  fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log(`🧪 Lot 8.3-A — Certification AST (${LOT83A_FILES.length} fichiers) : Studio, Varal, Culture & Couleurs Trésorerie\n`);

// 1. Audit AST complet
test(`1.1 Audit AST sur ${LOT83A_FILES.length} fichiers : 0 alert/confirm natif, 0 chaîne FR hors t(...), 0 €, 0 fr-FR figé`, () => {
  const nativeDialogs = [];
  const i18nOffenders = [];
  const euroOffenders = [];
  const localeOffenders = [];

  for (const rel of LOT83A_FILES) {
    const abs = path.join(ROOT, rel);
    const src = fs.readFileSync(abs, 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (/€/.test(clean)) euroOffenders.push(rel);

    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });
    walkAst(ast, (node) => {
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
            if (['title', 'message', 'confirmText', 'cancelText', 'confirmLabel', 'cancelLabel'].includes(key) && prop.value?.type === 'StringLiteral') {
              i18nOffenders.push(`confirm.${key}="${prop.value.value}" @ ${rel}:${prop.loc?.start.line}`);
            }
          }
        }
      }
      if (node.type === 'JSXText') {
        const txt = node.value.replace(/\s+/g, ' ').trim();
        if (txt && isVisibleText(txt)) {
          i18nOffenders.push(`JSXText="${txt}" @ ${rel}:${node.loc?.start.line}`);
        }
      }
      if (node.type === 'JSXAttribute' && UI_ATTRS.has(node.name?.name) && node.value?.type === 'StringLiteral') {
        const txt = node.value.value.trim();
        if (txt && isVisibleText(txt)) {
          i18nOffenders.push(`${node.name.name}="${txt}" @ ${rel}:${node.loc?.start.line}`);
        }
      }
    });
  }

  assert.deepEqual(nativeDialogs, [], `Dialogues natifs détectés : ${nativeDialogs.join(', ')}`);
  assert.deepEqual(euroOffenders, [], `Symboles € codés en dur détectés : ${euroOffenders.join(', ')}`);
  assert.deepEqual(localeOffenders, [], `Locales 'fr-FR' figées détectées : ${localeOffenders.join(', ')}`);
  assert.deepEqual(i18nOffenders, [], `Chaînes UI hors t(...) détectées :\n  ${i18nOffenders.join('\n  ')}`);
});

// 2. Parité linguistique stricte 1:1 FR <-> PT-BR
test('2.1 Résolution 100 % des clés statiques t(...) / translateStandalone(...) dans fr.js & pt.js + parité variables', () => {
  const calledKeys = new Set();
  const missing = [];
  const placeholderErrors = [];

  for (const rel of LOT83A_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });
    walkAst(ast, (node) => {
      if (node.type !== 'CallExpression') return;
      const callee = node.callee;
      const isTranslateCall =
        (callee.type === 'Identifier' && ['t', 'tr', 'translate', 'translateStandalone'].includes(callee.name)) ||
        (callee.type === 'MemberExpression' && callee.property?.name === 't');
      if (!isTranslateCall || node.arguments?.[0]?.type !== 'StringLiteral') return;
      const key = node.arguments[0].value;
      if (!key.includes('.')) return;
      calledKeys.add(key);

      const fv = getByPath(fr, key);
      const pv = getByPath(pt, key);
      if (typeof fv !== 'string' || !fv.trim() || typeof pv !== 'string' || !pv.trim()) {
        missing.push(`${key} @ ${rel}:${node.loc?.start.line}`);
      } else {
        const fp = extractPlaceholders(fv);
        const pp = extractPlaceholders(pv);
        if (JSON.stringify(fp) !== JSON.stringify(pp)) {
          placeholderErrors.push(`${key}: FR(${fp.join(',')}) vs PT(${pp.join(',')})`);
        }
      }
    });
  }

  assert.ok(calledKeys.size >= 250, `Nombre de clés résolues trop faible (${calledKeys.size})`);
  assert.deepEqual(missing, [], `Clés manquantes ou vides :\n  ${missing.join('\n  ')}`);
  assert.deepEqual(placeholderErrors, [], `Variables divergentes :\n  ${placeholderErrors.join('\n  ')}`);
});

test('2.2 Parité stricte 1:1 de studioVaralUi & documents.emptyCategoryName (FR === PT-BR, 0 vide)', () => {
  assert.ok(fr.studioVaralUi && pt.studioVaralUi, 'Section studioVaralUi obligatoire');
  const frKeys = Object.keys(fr.studioVaralUi).sort();
  const ptKeys = Object.keys(pt.studioVaralUi).sort();
  assert.deepEqual(frKeys, ptKeys, 'Parité stricte 1:1 studioVaralUi');
  for (const k of frKeys) {
    assert.ok(typeof fr.studioVaralUi[k] === 'string' && fr.studioVaralUi[k].trim().length > 0, `fr.studioVaralUi.${k} vide`);
    assert.ok(typeof pt.studioVaralUi[k] === 'string' && pt.studioVaralUi[k].trim().length > 0, `pt.studioVaralUi.${k} vide`);
    assert.deepEqual(extractPlaceholders(fr.studioVaralUi[k]), extractPlaceholders(pt.studioVaralUi[k]), `Variables divergentes sur studioVaralUi.${k}`);
  }
  assert.ok(fr.documents.emptyCategoryName && pt.documents.emptyCategoryName, 'documents.emptyCategoryName requis');
});

// 3. Varal Culture : Suppression Folklore & Activation Nations et Mestres
test('3.1 Varal Culture : Folklore retiré des filtres/formulaires, Nations et Mestres actif et matchant toutes les variantes', () => {
  const themesSrc = fs.readFileSync(path.join(ROOT, 'src/components/documents/varal/varalCultureThemes.jsx'), 'utf8');
  assert.ok(!/id:\s*['"]folklore['"]/i.test(themesSrc), 'id folklore encore présent dans CULTURE_THEMES');
  assert.ok(/id:\s*['"]nations_mestres['"]/.test(themesSrc), 'id nations_mestres absent de CULTURE_THEMES');

  const formCultureSrc = fs.readFileSync(path.join(ROOT, 'src/components/documents/form/DocumentFormCultureFields.jsx'), 'utf8');
  assert.ok(!/<option\s+value=["']Folklore["']/i.test(formCultureSrc), 'Option Folklore encore présente dans DocumentFormCultureFields');
  assert.ok(/<option\s+value=["']Nations & Mestres["']/.test(formCultureSrc), 'Option Nations & Mestres absente de DocumentFormCultureFields');

  const createModalSrc = fs.readFileSync(path.join(ROOT, 'src/components/mestre/CreateCultureFicheModal.jsx'), 'utf8');
  assert.ok(/<option\s+value=["']Nations & Mestres["']/.test(createModalSrc), 'Option Nations & Mestres absente de CreateCultureFicheModal');

  const watermarkSrc = fs.readFileSync(path.join(ROOT, 'src/components/documents/varal/VaralBookletWatermarkSVG.jsx'), 'utf8');
  assert.ok(watermarkSrc.includes('nations-mestres'), 'Filigrane SVG nations-mestres absent');

  const stampSrc = fs.readFileSync(path.join(ROOT, 'src/components/SeloAxeStamp.jsx'), 'utf8');
  assert.ok(stampSrc.includes('axe-nations-mestres'), 'Tampon SeloAxeStamp axe-nations-mestres absent');

  assert.ok(CULTURE_TABLE_THEME_FILTERS.some((f) => f.id === 'nations_mestres'), 'nations_mestres absent de CULTURE_TABLE_THEME_FILTERS');
  assert.ok(!CULTURE_TABLE_THEME_FILTERS.some((f) => f.id === 'folklore'), 'folklore présent dans CULTURE_TABLE_THEME_FILTERS');

  const sampleDocs = [
    { id: 'n1', type: 'culture_fiche', categorieFiche: 'Nations & Mestres', titre: 'Nação Porto Rico', villeRegion: 'Recife' },
    { id: 'n2', type: 'culture_fiche', categorieFiche: 'Nations & Mestres', titre: 'Nação Estrela Brilhante' },
    { id: 'n3', type: 'culture_fiche', categorieFiche: 'Nations & Mestres', titre: 'Mestre Shacon' },
    { id: 'n4', type: 'culture_fiche', categorieFiche: 'Nations et Mestres', titre: 'Variante FR' },
    { id: 'n5', type: 'culture_fiche', categorieFiche: 'Nações e Mestres', titre: 'Variante PT' },
    { id: 'm1', type: 'culture_fiche', categorieFiche: 'Styles de Musique', titre: 'Baque Virado' },
    { id: 'm2', type: 'culture_fiche', categorieFiche: 'Musique & Danse', titre: 'Caboclo' },
    { id: 'o1', type: 'culture_fiche', categorieFiche: 'Spiritualité & Orixás', titre: 'Xangô' },
    { id: 'o2', type: 'culture_fiche', categorieFiche: 'Orixás & Spiritualité', titre: 'Oxum' },
    { id: 'f1', type: 'culture_fiche', categorieFiche: 'Folklore', themeCulture: 'folklore', titre: 'Legacy Folklore' }
  ];

  const matchedNations = filterCultureDocsByTheme(sampleDocs, 'nations_mestres');
  assert.equal(matchedNations.length, 5, 'Les 5 variantes Nations & Mestres / Nations et Mestres / Nações e Mestres doivent matcher');
  assert.equal(filterCultureDocsByTheme(sampleDocs, 'musique').length, 2, 'Styles de Musique & Musique & Danse doivent matcher musique');
  assert.equal(filterCultureDocsByTheme(sampleDocs, 'orixás').length, 2, 'Spiritualité & Orixás & Orixás & Spiritualité doivent matcher orixás');
  assert.equal(filterCultureDocsByTheme(sampleDocs, 'histoire').some((d) => d.id === 'f1'), true, 'Une fiche legacy Folklore doit retomber dans histoire');

  assert.equal(isNationsMestresCategory('Nations & Mestres'), true);
  assert.equal(isNationsMestresCategory('Nações e Mestres'), true);
  assert.equal(resolveCultureThemeKey('Nations & Mestres'), 'nations_mestres');
  assert.equal(resolveCultureThemeKey('Folklore'), 'histoire');
  assert.equal(matchesCultureTheme(sampleDocs[0], 'nations_mestres'), true);
  assert.equal(matchesCultureTheme(sampleDocs[9], 'histoire'), true);
  assert.equal(getThemeBadgeLabel('Nations & Mestres', (k) => getByPath(fr, k)), 'Nations et Mestres');
  assert.equal(getThemeBadgeLabel('Nations & Mestres', (k) => getByPath(pt, k)), 'Nações e Mestres');

  const quizQs = buildCultureFicheQuestions(sampleDocs[0], sampleDocs, {});
  assert.ok(quizQs.some((q) => q.type === 'culture_geographie'), 'Les fiches Nations & Mestres avec villeRegion génèrent une question géographie');
});

// 4. Multi-Univers Studio & Devises dynamiques Commission Varal
test('4.1 Studio multi-univers (Maracatu préservé + Batucada/Samba/Samba-Reggae/Capoeira) & Devises EUR/BRL', () => {
  const maracatu = getStudioLexiqueDefaultsForUniverse('maracatu');
  assert.deepEqual(maracatu.lexique, DEFAULT_STUDIO_LEXIQUE);
  assert.deepEqual(maracatu.hashtags, DEFAULT_STUDIO_HASHTAGS);
  assert.deepEqual(maracatu.equivalences, CULTURAL_EQUIVALENCES);

  for (const univ of ['batucada', 'samba', 'sambareggae', 'capoeira']) {
    const preset = getStudioLexiqueDefaultsForUniverse(univ);
    assert.ok(Array.isArray(preset.lexique) && preset.lexique.length > 0, `Lexique ${univ} requis`);
    assert.ok(!preset.lexique.includes('alfaias'), `Lexique ${univ} ne doit pas contenir alfaias`);
    assert.ok(!preset.hashtags.includes('#BaqueVirado'), `Hashtags ${univ} ne doivent pas contenir #BaqueVirado`);
  }

  const docEur = convertCommissionToVaralDoc(
    { id: 'ev1', titre: 'Concert' },
    { id: 'c1', titre: 'Logistique', budget: { alloue: 250 } },
    ['Alice'],
    { currency: 'EUR', locale: 'fr' }
  );
  assert.ok(docEur.contenu.includes('250'), 'Montant EUR présent');
  assert.ok(docEur.contenu.includes('€'), 'Formatage EUR présent');

  const docBrl = convertCommissionToVaralDoc(
    { id: 'ev2', titre: 'Cortejo' },
    { id: 'c2', titre: 'Produção', budget: { alloue: 1200 } },
    ['João'],
    { currency: 'BRL', locale: 'pt' }
  );
  assert.ok(docBrl.contenu.includes('R$'), 'Formatage BRL (R$) présent');
  assert.ok(docBrl.contenu.includes('Verba alocada'), 'Libellé PT-BR présent');
});

// 5. Trésorerie : Couleurs sémantiques immuables découplées du branding
test('5.1 Jetons --finance-positive-* / --finance-negative-* définis (clair + sombre), non écrasés par App.jsx, 0 #hex dans JSX', () => {
  const indexCss = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
  const requiredTokens = [
    '--finance-positive-bg',
    '--finance-positive-badge-bg',
    '--finance-positive-text',
    '--finance-positive-border',
    '--finance-negative-bg',
    '--finance-negative-badge-bg',
    '--finance-negative-text',
    '--finance-negative-border'
  ];

  const rootMatch = indexCss.match(/:root\s*\{([\s\S]*?)\n\}/);
  const darkMatch = indexCss.match(/\[data-theme='dark'\][^{]*\{([\s\S]*?)\n\}/);
  assert.ok(rootMatch, 'Bloc :root introuvable dans src/index.css');
  assert.ok(darkMatch, 'Bloc sombre introuvable dans src/index.css');

  for (const tok of requiredTokens) {
    assert.ok(rootMatch[1].includes(tok), `${tok} manquant dans :root`);
    assert.ok(darkMatch[1].includes(tok), `${tok} manquant dans le thème sombre`);
  }

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
  assert.ok(!appSrc.includes('--finance-positive') && !appSrc.includes('--finance-negative'), 'App.jsx ne doit jamais surcharger --finance-*');

  for (const rel of TREASURY_COLOR_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(clean.includes('--finance-positive-') && clean.includes('--finance-negative-'), `${rel} doit utiliser --finance-positive-* et --finance-negative-*`);
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(clean), `Couleur #hex codée en dur interdite dans ${rel}`);
  }
});

test(`5.2 Couverture 100 % Trésorerie & Widget Membre (${ALL_FINANCIAL_COLOR_AUDIT_FILES.length} fichiers) : 0 --color-cordel-vert/rouge, 0 #hex`, () => {
  const vertOffenders = [];
  const rougeOffenders = [];
  const hexOffenders = [];

  for (const rel of ALL_FINANCIAL_COLOR_AUDIT_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (clean.includes('--color-cordel-vert')) vertOffenders.push(rel);
    if (clean.includes('--color-cordel-rouge')) rougeOffenders.push(rel);
    if (/#[0-9a-fA-F]{3,8}\b/.test(clean)) hexOffenders.push(rel);
  }

  const kmClean = fs.readFileSync(path.join(ROOT, 'src/components/KilometricReimbursementManager.jsx'), 'utf8');
  assert.ok(kmClean.includes('--finance-positive-'), 'KilometricReimbursementManager.jsx doit utiliser --finance-positive-*');
  assert.deepEqual(vertOffenders, [], `--color-cordel-vert résiduel détecté dans : ${vertOffenders.join(', ')}`);
  assert.deepEqual(rougeOffenders, [], `--color-cordel-rouge résiduel détecté dans : ${rougeOffenders.join(', ')}`);
  assert.deepEqual(hexOffenders, [], `Couleur #hex codée en dur détectée dans : ${hexOffenders.join(', ')}`);
});

// 6. Loi Anti-Monolithe & Mode Cliquet
test('6.1 Nouveaux sous-modules <= 145 L utiles, standards critiques <= 220 L (dont LutherieDocumentsTable), Cliquet strict', () => {
  for (const rel of LOT83A_NEW_SUBMODULES) {
    const ul = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(ul <= 145, `Sous-module ${rel} dépasse 145 L utiles (${ul})`);
  }
  for (const rel of LOT83A_CRITICAL_STANDARD_FILES) {
    const ul = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(ul <= 220, `Fichier standard ${rel} dépasse 220 L utiles (${ul})`);
  }
  for (const [rel, maxUl] of Object.entries(LOT83A_LEGACY_RATCHETS)) {
    const ul = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(ul <= maxUl, `Cliquet violé sur ${rel} (${ul} > ${maxUl})`);
  }
});

console.log(`\n🎉 Certification Lot 8.3-A validée : ${passed}/${passed} suites PASS !`);
