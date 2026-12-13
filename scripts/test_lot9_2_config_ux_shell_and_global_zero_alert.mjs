/**
 * Batterie de tests automatisés & Certification AST Finale — Lot 9.2 (Clôture Intégrale du Lot 9) :
 * 1. ZÉRO dialogue natif (`alert()`, `window.alert()`, `window.confirm()`) sur 100 % des fichiers de `src/`.
 * 2. Varal Culture : matching prioritaire `categorieFiche > sousCategorieFiche > nacao > themeCulture`
 *    (dont `{ categorieFiche: 'Nations & Mestres', themeCulture: 'histoire' }` sous `'nations_mestres'`)
 *    et fin du piège « Corde vide » sur filtre thématique à 0 résultat.
 * 3. Finitions UX Configuration : 0 double émoji, gabarit Cordel unifié `RegistrationFieldsTable`,
 *    onglet `config-security` renommé *Droits d'accès & Sécurité* / *Permissões e Segurança*,
 *    lien 1 clic Badges dans Étape 1 de `PermissionsGuideBox`, 0 jargon SaaS/RBAC/Wizard/WebDAV.
 * 4. Scan AST i18n complet du Lot 9 (Configuration + Coquille Globale) : 0 texte FR hors `t(...)`,
 *    0 `'fr-FR'` figé sans bascule `'pt-BR'`, 0 `'samambaia'` / `'julian.bzh'` / `'Maracatu Na Chuva'`,
 *    0 violation Règle 0, parité stricte 1:1 `FR === PT-BR` et respect strict de la Loi Anti-Monolithe.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines, evaluateWriteGuard } from '../.agents/hooks/pre_write_guard.mjs';
import {
  normalizeCultureToken,
  isNationsMestresCategory,
  resolveCultureThemeKey,
  resolveCultureTheme,
  filterCultureDocsByTheme
} from '../src/utils/varalCultureThemeUtils.js';
import {
  DEFAULT_VARAL_CATEGORIES,
  resolveVaralDocCategoryId,
  isVaralDocVisibleForView
} from '../src/utils/varalClassificationUtils.js';
import { normalizeVaralCategoryId } from '../src/utils/documentCategories.js';

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function walkJsFiles(relDir) {
  const absDir = path.join(ROOT, relDir);
  if (!fs.existsSync(absDir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const childRel = path.posix.join(relDir.replace(/\\/g, '/'), entry.name);
    if (entry.isDirectory()) out.push(...walkJsFiles(childRel));
    else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) out.push(childRel);
  }
  return out;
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

function getByPath(dict, keyPath) {
  return keyPath.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), dict);
}

const extractPlaceholders = (str) =>
  Array.from(String(str || '').matchAll(/\{\{?([a-zA-Z0-9_]+)\}?\}/g))
    .map((m) => m[1])
    .sort();

const UI_ATTRS = new Set(['placeholder', 'title', 'aria-label', 'label', 'sublabel']);
const isVisibleHardcodedText = (s) => {
  if (!/[a-zA-ZÀ-ÿ]{2,}/.test(s)) return false;
  if (/^https?:\/\//.test(s)) return false;
  if (/^#[0-9A-Fa-f]{3,8}$/.test(s)) return false;
  if (/^[A-Z0-9_./:-]+$/.test(s)) return false;
  if (/^(FR|PT|O Girador|Organizador|Orquestrador|Sequenciador|Cantador|Dançador|Mostrador|Afinador|O Girador • Organizador|YouTube|WhatsApp|Brevo|Framaspace|HelloAsso|Google|Stripe|Nextcloud|CSV|PDF|QR Code|DNS|SPF|DKIM|SMTP|API|URL|IBAN|BIC|SIRET|RNA|CNPJ|PIX)$/i.test(s)) {
    return false;
  }
  return true;
};

const LOT9_FILES = Array.from(new Set([
  'src/App.jsx',
  'src/components/Login.jsx',
  'src/components/LayoutShell.jsx',
  'src/components/Dashboard.jsx',
  'src/components/WidgetAnniversaires.jsx',
  'src/components/WidgetAnnonces.jsx',
  'src/components/WidgetCommandes.jsx',
  'src/components/WidgetMotMestre.jsx',
  'src/components/WidgetTreasury.jsx',
  'src/components/FeedbackModal.jsx',
  'src/components/ErrorBoundary.jsx',
  'src/components/SubscriptionBanner.jsx',
  'src/components/OnlineStatusWidget.jsx',
  'src/components/InfoPoleBanner.jsx',
  'src/components/AssociationSettings.jsx',
  'src/components/TagManager.jsx',
  'src/components/PermissionsGuideBox.jsx',
  'src/components/navigation/DesktopSidebarFooter.jsx',
  'src/components/navigation/PoleStickyHeaderBar.jsx',
  'src/components/navigation/EcosystemAppLauncher.jsx',
  'src/components/navigation/ViewSimulatorSelector.jsx',
  'src/components/navigation/GuestLayoutShell.jsx',
  'src/components/navigation/SimulationBanner.jsx',
  'src/components/dashboard/DashboardProfileHeader.jsx',
  'src/components/dashboard/DashboardBirthdaysOrdersDuo.jsx',
  'src/components/dashboard/InstrumentReminderBanner.jsx',
  'src/components/dashboard/WidgetValidations.jsx',
  'src/components/dashboard/WidgetVideoALaUne.jsx',
  'src/components/dashboard/ModalVideoALaUne.jsx',
  'src/components/dashboard/CinemaVideoModal.jsx',
  'src/components/dashboard/NotificationBanner.jsx',
  'src/components/dashboard/PushActivationModal.jsx',
  'src/components/dashboard/PushGuidedBlockerSteps.jsx',
  'src/components/dashboard/PushTutorialModal.jsx',
  'src/components/common/YouTubeVideoPickerModal.jsx',
  'src/components/common/ReadReceiptBadge.jsx',
  'src/components/common/FeedbackButton.jsx',
  'src/components/common/CommandPaletteModal.jsx',
  'src/components/common/PageAccessBadgeIndicator.jsx',
  'src/components/common/LiteYouTubeEmbed.jsx',
  'src/components/common/GlobalCordelToastHost.jsx',
  'src/utils/cordelToastBus.js',
  'src/utils/varalCultureThemeUtils.js',
  'src/components/documents/varal/VaralCategoryRope.jsx',
  'src/components/documents/varal/VaralCategoryRopeActions.jsx',
  'src/components/documents/varal/varalCultureThemes.jsx',
  ...walkJsFiles('src/components/association-settings'),
  ...walkJsFiles('src/components/auth')
])).filter((rel) => fs.existsSync(path.join(ROOT, rel)));

const NEW_SUBMODULES_145 = [
  'src/utils/cordelToastBus.js',
  'src/components/common/GlobalCordelToastHost.jsx',
  'src/utils/varalCultureThemeUtils.js'
];

const CRITICAL_STANDARD_220 = [
  'src/components/dashboard/ModalVideoALaUne.jsx',
  'src/components/ErrorBoundary.jsx',
  'src/components/association-settings/vitrine/NewsletterBrevoBlock.jsx',
  'src/components/WidgetMotMestre.jsx',
  'src/components/common/ReadReceiptBadge.jsx',
  'src/components/WidgetCommandes.jsx',
  'src/components/WidgetAnnonces.jsx',
  'src/components/common/CommandPaletteModal.jsx',
  'src/components/AssociationSettings.jsx',
  'src/components/association-settings/EventTypeConfigCard.jsx',
  'src/components/association-settings/organization/RegistrationFieldsTable.jsx'
];

const LEGACY_RATCHETS = {
  'src/App.jsx': 2281,
  'src/components/LayoutShell.jsx': 1118,
  'src/components/WidgetAgenda.jsx': 1003,
  'src/hooks/useAssociationSettings.js': 832,
  'src/components/association-settings/TabSecurity.jsx': 833,
  'src/components/WidgetDocuments.jsx': 729,
  'src/utils/permissionUtils.js': 668,
  'src/components/association-settings/TabAutomations.jsx': 611,
  'src/components/TagManager.jsx': 509,
  'src/components/association-settings/TabLieux.jsx': 425,
  'src/components/Dashboard.jsx': 419,
  'src/components/Login.jsx': 417,
  'src/components/association-settings/TabAgenda.jsx': 416,
  'src/components/association-settings/TabCommunication.jsx': 373,
  'src/components/navigation/ViewSimulatorSelector.jsx': 354,
  'src/components/association-settings/email/EmailConfigSection.jsx': 327,
  'src/components/association-settings/blocks/FramaspaceIntegrationBlock.jsx': 311,
  'src/components/InfoPoleBanner.jsx': 303,
  'src/components/CordelImageEditor.jsx': 299,
  'src/components/OnlineStatusWidget.jsx': 287,
  'src/components/association-settings/blocks/AccessoriesKitsBlock.jsx': 253,
  'src/components/navigation/EcosystemAppLauncher.jsx': 246,
  'src/context/ConfirmModalContext.jsx': 245,
  'src/utils/shareUtils.js': 245,
  'src/components/association-settings/blocks/InstrumentsCatalogBlock.jsx': 231,
  'src/components/FeedbackModal.jsx': 229,
  'src/components/WidgetTreasury.jsx': 222
};

let passed = 0;
function test(label, fn) {
  fn();
  passed += 1;
  console.log(`  ✅ PASS : ${label}`);
}

console.log('\n=============================================================================');
console.log(`🛡️ CERTIFICATION FINALE LOT 9.2 — ZERO ALERT 100% SRC + VARAL + UX + I18N (${LOT9_FILES.length} fichiers)`);
console.log('=============================================================================\n');

// 1. Zéro dialogue natif sur 100 % de src/
test('1.1 ZÉRO dialogue natif (`alert()`, `window.alert()`, `window.confirm()`) sur 100 % de `src/` (scan AST intégral)', () => {
  const allSrcFiles = walkJsFiles('src');
  const nativeDialogs = [];

  for (const rel of allSrcFiles) {
    const src = readSrc(rel);
    if (!/(alert|confirm)\s*\(/.test(src)) continue;
    const ast = parse(src, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
    walkAst(ast, (node) => {
      if (node.type !== 'CallExpression') return;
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
    });
  }

  assert.ok(allSrcFiles.length > 1400, `Nombre de fichiers src/ scannés inattendu : ${allSrcFiles.length}`);
  assert.deepEqual(nativeDialogs, [], `Dialogues natifs détectés dans src/ :\n  ${nativeDialogs.join('\n  ')}`);
});

// 2. Varal Culture : Nations & Mestres + Fin du piège « Corde vide »
test('2.1 Varal Culture : matching prioritaire `categorieFiche` (« Nations & Mestres » avec legacy `themeCulture: histoire/cortejo/musique`)', () => {
  assert.equal(normalizeCultureToken('Nations & Mestres'), 'nations mestres');
  assert.equal(normalizeCultureToken('nations_mestres'), 'nations mestres');
  assert.equal(normalizeCultureToken('Nações e Mestres'), 'nacoes e mestres');
  assert.equal(isNationsMestresCategory('Nations & Mestres', 'histoire'), true);
  assert.equal(resolveCultureThemeKey('Nations & Mestres'), 'nations_mestres');

  const legacyNationsDocs = [
    { id: 's1', categorieFiche: 'Nations & Mestres', themeCulture: 'histoire' },
    { id: 's2', type: 'culture_fiche', categorieFiche: 'Nations & Mestres', themeCulture: 'cortejo' },
    { id: 's3', type: 'culture_fiche', categorieFiche: 'Nations & Mestres', themeCulture: 'musique' },
    { id: 's4', type: 'culture_fiche', sousCategorieFiche: 'Nações de Maracatu', themeCulture: 'histoire' },
    { id: 's5', type: 'culture_fiche', nacao: 'Nação Porto Rico', themeCulture: 'histoire' },
    { id: 'h1', type: 'culture_fiche', categorieFiche: 'Histoire', themeCulture: 'histoire' },
    { id: 'o1', type: 'culture_fiche', categorieFiche: 'Orixás', themeCulture: 'orixas' }
  ];

  assert.equal(resolveCultureTheme(legacyNationsDocs[0]), 'nations_mestres');
  const matchedNations = filterCultureDocsByTheme(legacyNationsDocs, 'nations_mestres');
  assert.deepEqual(matchedNations.map((d) => d.id), ['s1', 's2', 's3', 's4', 's5']);
  assert.deepEqual(filterCultureDocsByTheme(legacyNationsDocs, 'histoire').map((d) => d.id), ['h1']);
  assert.deepEqual(filterCultureDocsByTheme(legacyNationsDocs, 'cuisine'), []);
});

test('2.2 Varal Culture : un filtre thématique à 0 résultat sur une corde non vide conserve les filtres affichés sans basculer en « Corde vide »', () => {
  const ropeSrc = readSrc('src/components/documents/varal/VaralCategoryRope.jsx');
  const widgetSrc = readSrc('src/components/WidgetDocuments.jsx');

  assert.ok(widgetSrc.includes('totalUnfilteredRopeDocs='), 'WidgetDocuments doit transmettre totalUnfilteredRopeDocs');
  assert.ok(ropeSrc.includes('totalUnfilteredRopeDocs'), 'VaralCategoryRope doit distinguer totalUnfilteredRopeDocs des documents filtrés');
  assert.ok(ropeSrc.includes('const isTrulyEmpty = totalRawDocs === 0 && !hasValidPublicUpload;'), 'VaralEmptyRopeAdmin réservé aux cordes réellement vides (0 doc total)');
  assert.ok(ropeSrc.includes('const isFilteredEmpty = totalRawDocs > 0 && displayDocList.length === 0;'), 'État dédié pour filtre à 0 résultat');
  assert.ok(ropeSrc.includes("t('studioVaralUi.emptyThemeFilterNotice')") && ropeSrc.includes("t('studioVaralUi.seeAllCultureSheetsBtn')"), 'Encart Cordel léger + bouton Voir toutes les fiches requis');
  assert.ok(ropeSrc.includes("setCultureFilter('all')"), 'Le bouton Voir toutes les fiches doit réinitialiser cultureFilter sur all');
});

test('2.3 Varal Culture : copie exacte des champs bruts de Ulx8yV6hqS3hGy2kgVUe (classifieur de corde, règle isHidden hors gestion vs visible sous nations_mestres, 0 sous musique, libellés CultureFichesTable)', () => {
  const rawHiddenNationDoc = {
    id: 'Ulx8yV6hqS3hGy2kgVUe',
    titre: 'Maracatu Nação Estrela Brilhante do Recife',
    categorie: 'Culture',
    categoryId: 'Culture',
    type: 'culture_fiche',
    categorieFiche: 'Nations & Mestres',
    nacao: '',
    iconeStamp: 'axe-default',
    isArchived: false,
    isHidden: true,
    order: 0,
    dateAjout: '2026-12-13T21:00:35.428Z'
  };

  // Classifieur de corde Varal : rattachement Culture garanti (avec ou sans categoryId/categorie)
  assert.equal(resolveVaralDocCategoryId(rawHiddenNationDoc, DEFAULT_VARAL_CATEGORIES, normalizeVaralCategoryId), 'Culture');
  assert.equal(
    resolveVaralDocCategoryId({ ...rawHiddenNationDoc, categoryId: undefined }, DEFAULT_VARAL_CATEGORIES, normalizeVaralCategoryId),
    'Culture'
  );
  assert.equal(
    resolveVaralDocCategoryId({ ...rawHiddenNationDoc, categoryId: undefined, categorie: undefined }, [], normalizeVaralCategoryId),
    'Culture'
  );

  // Contrat de visibilité Accueil vs Pôle Pédagogie (canSeeHidden préservé intact)
  assert.equal(isVaralDocVisibleForView(rawHiddenNationDoc, { isAuthorized: true, poleId: null }), false);
  assert.equal(isVaralDocVisibleForView(rawHiddenNationDoc, { isAuthorized: true, poleId: 'accueil' }), false);
  assert.equal(isVaralDocVisibleForView(rawHiddenNationDoc, { isAuthorized: false, poleId: 'pedagogie' }), false);
  assert.equal(isVaralDocVisibleForView(rawHiddenNationDoc, { isAuthorized: true, poleId: 'pedagogie' }), true);

  const publishedNationDoc = { ...rawHiddenNationDoc, isHidden: false };
  assert.equal(isVaralDocVisibleForView(publishedNationDoc, { isAuthorized: false, poleId: null }), true);
  assert.equal(isVaralDocVisibleForView(publishedNationDoc, { isAuthorized: true, poleId: null }), true);

  // Filtrage thématique Nations et Mestres (1) vs Musique (0)
  assert.equal(filterCultureDocsByTheme([rawHiddenNationDoc], 'nations_mestres').length, 1);
  assert.equal(filterCultureDocsByTheme([rawHiddenNationDoc], 'musique').length, 0);
  assert.equal(filterCultureDocsByTheme([publishedNationDoc], 'nations_mestres').length, 1);
  assert.equal(filterCultureDocsByTheme([publishedNationDoc], 'musique').length, 0);

  // Vérification des 2 libellés nettoyés (FR & PT-BR, clés principales + miroirs) et badge/toggle CultureFichesTable
  assert.equal(fr.documents.tableBCultureSubtitle, 'Histoire, traditions, nations et figures');
  assert.equal(pt.documents.tableBCultureSubtitle, 'História, tradições, nações e figuras');
  assert.equal(fr.documents.catMusiqueNacoes, 'Musique & Styles');
  assert.equal(pt.documents.catMusiqueNacoes, 'Música e Estilos');
  assert.equal(fr.pedagogy.cards.histoireTraditionsFiguresEtFolklore, 'Histoire, traditions, nations et figures');
  assert.equal(pt.pedagogy.cards.histoireTraditionsFiguresEtFolklore, 'História, tradições, nações e figuras');
  assert.equal(fr.pedagogy.progress.musiqueNacoes, '🎵 Musique & Styles');
  assert.equal(pt.pedagogy.progress.musiqueNacoes, '🎵 Música e Estilos');
  assert.equal(/folklore|folclore/i.test(fr.documents.tableBCultureSubtitle + pt.documents.tableBCultureSubtitle), false);

  const cultureTableSrc = readSrc('src/components/pedagogy/CultureFichesTable.jsx');
  assert.ok(cultureTableSrc.includes("t('studioVaralUi.bookletHiddenBadge')"), 'CultureFichesTable doit afficher le badge Masqué / Oculto');
  assert.ok(cultureTableSrc.includes('onToggleHiddenDoc'), 'CultureFichesTable doit exposer la bascule rapide isHidden');
});

// 3. UX Configuration propre & Zéro-Jargon
test('3.1 UX Configuration : 0 double émoji, gabarit Cordel unifié RegistrationFieldsTable, onglet Droits d\'accès & Sécurité & lien 1 clic Badges', () => {
  const emojiStartRe = /^[\p{Extended_Pictographic}\u2600-\u27BF]/u;
  const tabKeys = [
    'tabMateriel', 'tabVestiaire', 'tabAtelier', 'tabMonParcours',
    'tabRepertoire', 'tabTrombinoscope', 'tabVaral', 'tabCovoiturage',
    'pastillesDeStatutEnLigne'
  ];
  for (const k of tabKeys) {
    assert.equal(emojiStartRe.test(fr.settings.modules.modulesSwitchesTable[k]), false, `Double émoji FR sur ${k}`);
    assert.equal(emojiStartRe.test(pt.settings.modules.modulesSwitchesTable[k]), false, `Double émoji PT sur ${k}`);
  }
  assert.equal(emojiStartRe.test(fr.costumerie.modeDuVestiaireAdherent), false, 'Double émoji FR sur modeDuVestiaireAdherent');
  assert.equal(emojiStartRe.test(pt.costumerie.modeDuVestiaireAdherent), false, 'Double émoji PT sur modeDuVestiaireAdherent');
  assert.equal(/toadas/i.test(fr.settings.modules.modulesSwitchesTable.tabRepertoireDesc), false, 'tabRepertoireDesc FR doit être multi-univers');
  assert.equal(/toadas/i.test(pt.settings.modules.modulesSwitchesTable.tabRepertoireDesc), false, 'tabRepertoireDesc PT doit être multi-univers');

  const newsSrc = readSrc('src/components/association-settings/vitrine/NewsletterBrevoBlock.jsx');
  assert.equal(newsSrc.includes("📬 {t('studio.newsletter.formulaireNewsletter')}"), false, 'Double émoji retiré dans NewsletterBrevoBlock');
  assert.equal(newsSrc.includes("⚡ {t('studio.newsletter.synchronisationBrevoApi')}"), false, 'Double émoji retiré dans NewsletterBrevoBlock');

  const regSrc = readSrc('src/components/association-settings/organization/RegistrationFieldsTable.jsx');
  assert.ok(regSrc.includes('<CordelCard') && !regSrc.includes('<CordelAccordion'), 'RegistrationFieldsTable aligné sur le gabarit CordelCard');
  assert.ok(regSrc.includes('bg-cordel-bg-light/60') && regSrc.includes('text-cordel-wood'), 'Habillage Cordel unifié sur RegistrationFieldsTable');

  assert.equal(fr.poles.tabConfigSecurity, "Droits d'accès & Sécurité");
  assert.equal(pt.poles.tabConfigSecurity, 'Permissões e Segurança');
  assert.equal(fr.poles.tabConfigModules, 'Modules, Apparence & Médias');
  assert.equal(pt.poles.tabConfigModules, 'Módulos, Aparência & Mídias');

  const tabSecSrc = readSrc('src/components/association-settings/TabSecurity.jsx');
  assert.equal(tabSecSrc.includes('TabSecurityBadgesShortcut'), false, 'La carte redondante TabSecurityBadgesShortcut doit être retirée de TabSecurity');
  assert.ok(tabSecSrc.includes('onOpenBadges={onNavigateToTagManager}'), 'TabSecurity doit transmettre onOpenBadges à PermissionsGuideBox');
  const guideSrc = readSrc('src/components/PermissionsGuideBox.jsx');
  assert.ok(guideSrc.includes('onOpenBadges') && guideSrc.includes("t('guidePermissions.step1Link')"), 'PermissionsGuideBox doit afficher le lien 1 clic dans l\'Étape 1');
});

test('3.2 Zéro-Jargon technique dans `fr.js`, `pt.js` et `src/config/pole-guides/*`', () => {
  const flatten = (obj, prefix = '', out = {}) => {
    for (const [k, v] of Object.entries(obj || {})) {
      const p = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, p, out);
      else out[p] = v;
    }
    return out;
  };
  const bannedJargonRe = /Modules SaaS|Módulos SaaS|Matrice RBAC|Matriz.*RBAC|Applications Satellites|Aplicações Satélites|\bWizard\b|Abonnement SaaS|Assinatura SaaS|E-mails SaaS|WebDAV|OCS API|File drop|Back-Office|Pôles Métiers/i;

  const offenders = [];
  for (const [lang, dict] of [['FR', flatten(fr)], ['PT', flatten(pt)]]) {
    for (const [k, v] of Object.entries(dict)) {
      if (typeof v === 'string' && bannedJargonRe.test(v)) {
        offenders.push(`${lang} ${k} = "${v}"`);
      }
    }
  }
  for (const rel of walkJsFiles('src/config/pole-guides')) {
    const src = readSrc(rel);
    if (bannedJargonRe.test(src)) offenders.push(`Guide ${rel}`);
  }
  assert.deepEqual(offenders, [], `Jargon technique détecté :\n  ${offenders.join('\n  ')}`);
});

// 4. Scan AST i18n Lot 9 + Marque Blanche + Règle 0
test(`4.1 Audit AST intégral Lot 9 (${LOT9_FILES.length} fichiers) : 0 texte FR hors t(...), 0 'fr-FR' figé, 0 fuite tenant/RGPD, 0 violation Règle 0`, () => {
  const i18nOffenders = [];
  const localeOffenders = [];
  const governanceOffenders = [];

  for (const rel of LOT9_FILES) {
    const abs = path.join(ROOT, rel);
    const src = fs.readFileSync(abs, 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

    if (/\bsamambaia\b/i.test(clean)) governanceOffenders.push(`samambaia @ ${rel}`);
    if (/julian\.bzh/i.test(clean)) governanceOffenders.push(`julian.bzh @ ${rel}`);
    if (/Maracatu Na Chuva/i.test(clean)) governanceOffenders.push(`Maracatu Na Chuva @ ${rel}`);

    const guardRes = evaluateWriteGuard({ fsPath: abs, existsBefore: true, oldContent: src, newContent: src, addedText: src });
    if (guardRes.decision === 'deny' && /Règle 0/i.test(guardRes.reason || '')) {
      governanceOffenders.push(`${guardRes.reason} @ ${rel}`);
    }

    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });
    walkAst(ast, (node) => {
      if (node.type === 'CallExpression') {
        const callee = node.callee;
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
        if (txt && isVisibleHardcodedText(txt)) {
          i18nOffenders.push(`JSXText="${txt}" @ ${rel}:${node.loc?.start.line}`);
        }
      }
      if (node.type === 'JSXAttribute' && UI_ATTRS.has(node.name?.name) && node.value?.type === 'StringLiteral') {
        const txt = node.value.value.trim();
        if (txt && isVisibleHardcodedText(txt)) {
          i18nOffenders.push(`${node.name.name}="${txt}" @ ${rel}:${node.loc?.start.line}`);
        }
      }
    });
  }

  assert.deepEqual(localeOffenders, [], `Locales 'fr-FR' figées détectées : ${localeOffenders.join(', ')}`);
  assert.deepEqual(governanceOffenders, [], `Violations Marque Blanche / RGPD / Règle 0 : ${governanceOffenders.join(', ')}`);
  assert.deepEqual(i18nOffenders, [], `Chaînes UI hors t(...) détectées :\n  ${i18nOffenders.join('\n  ')}`);
});

// 5. Parité stricte 1:1 FR === PT-BR & Résolution 100 % des clés statiques Lot 9
test('5.1 Parité linguistique stricte 1:1 FR === PT-BR (0 vide, placeholders {...}) & résolution 100 % des clés statiques Lot 9', () => {
  const flatten = (obj, prefix = '', out = {}) => {
    for (const [k, v] of Object.entries(obj || {})) {
      const p = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, p, out);
      else out[p] = v;
    }
    return out;
  };
  const frLeaves = flatten(fr);
  const ptLeaves = flatten(pt);
  const frKeys = Object.keys(frLeaves);
  const ptKeys = Object.keys(ptLeaves);
  assert.equal(frKeys.length, ptKeys.length, `Nombre de clés divergent : FR=${frKeys.length}, PT=${ptKeys.length}`);

  const parityErrors = [];
  for (const k of frKeys) {
    if (!(k in ptLeaves)) { parityErrors.push(`Manquant en PT : ${k}`); continue; }
    if (typeof frLeaves[k] === 'string' && frLeaves[k].trim() === '') parityErrors.push(`Vide en FR : ${k}`);
    if (typeof ptLeaves[k] === 'string' && ptLeaves[k].trim() === '') parityErrors.push(`Vide en PT : ${k}`);
    if (typeof frLeaves[k] === 'string' && typeof ptLeaves[k] === 'string') {
      const pFr = extractPlaceholders(frLeaves[k]);
      const pPt = extractPlaceholders(ptLeaves[k]);
      if (JSON.stringify(pFr) !== JSON.stringify(pPt)) {
        parityErrors.push(`Placeholders divergents sur ${k} : FR=${pFr.join(',')} vs PT=${pPt.join(',')}`);
      }
    }
  }
  assert.deepEqual(parityErrors, [], `Erreurs parité FR/PT :\n  ${parityErrors.slice(0, 20).join('\n  ')}`);

  const unresolved = [];
  for (const rel of LOT9_FILES) {
    const src = readSrc(rel);
    for (const m of src.matchAll(/\b(?:t|tFunc|translateStandalone)\(\s*['"]([a-zA-Z0-9_.-]+)['"]/g)) {
      const key = m[1];
      if (!key.includes('.')) continue;
      if (getByPath(fr, key) === undefined || getByPath(pt, key) === undefined) {
        unresolved.push(`${key} @ ${rel}`);
      }
    }
  }
  assert.deepEqual(unresolved, [], `Clés t(...) non résolues :\n  ${unresolved.slice(0, 20).join('\n  ')}`);
});

// 6. Loi Anti-Monolithe & Mode Cliquet strict post-9.1
test('6.1 Loi Anti-Monolithe (<= 145 L nouveaux sous-modules, <= 220 L standards critiques) & Mode Cliquet strict Lot 9.2', () => {
  for (const rel of NEW_SUBMODULES_145) {
    const u = countUsefulLines(readSrc(rel));
    assert.ok(u <= 145, `Nouveau sous-module > 145 L utiles : ${rel} (${u})`);
  }
  for (const rel of CRITICAL_STANDARD_220) {
    const u = countUsefulLines(readSrc(rel));
    assert.ok(u <= 220, `Fichier standard critique > 220 L utiles : ${rel} (${u})`);
  }
  for (const [rel, maxAllowed] of Object.entries(LEGACY_RATCHETS)) {
    const u = countUsefulLines(readSrc(rel));
    assert.ok(u <= maxAllowed, `Cliquet dépassé sur ${rel} : ${u} > ${maxAllowed}`);
  }
});

console.log(`\n🎉 CERTIFICATION FINALE LOT 9.2 RÉUSSIE : ${passed}/${passed} suites PASS | 0/0 alert() sur 100 % de src/ | ${LOT9_FILES.length} fichiers Lot 9 certifiés !\n`);
