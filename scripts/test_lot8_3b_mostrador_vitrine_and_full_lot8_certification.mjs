/**
 * Batterie de tests automatisés & Certification Finale AST — Lot 8.3-B & Clôture Intégrale 100 % du Lot 8 :
 * Vitrine Publique `Mostrador` & Admin `vitrine-*` (Marque Blanche Multi-Univers, Accès Anonyme 100 %,
 * SEO Bilingue `serveDynamicApp`, Devises `EUR | BRL`, Locales `fr-FR | pt-BR`)
 * + Audit AST global cumulé sur 100 % des fichiers du Lot 8 (8.1 + 8.2 + 8.3-A + 8.3-B).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parse } from '@babel/parser';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines, evaluateWriteGuard } from '../.agents/hooks/pre_write_guard.mjs';
import {
  resolveVitrineUniversePresets,
  resolveVitrineText,
  resolvePublicFormuleTarifLabel
} from '../src/utils/vitrineUniverseDefaults.js';
import { getDefaultPublicFormules } from '../src/utils/recruitmentFormulesDefaults.js';

const require = createRequire(import.meta.url);
const {
  resolveDynamicSeoLocale,
  buildDynamicSeoMetadata,
  applyLocaleToHtml,
  buildInviteBotHtml,
  buildFallbackSeoHtml
} = require('../functions/helpers/serveDynamicAppSeoHelper.js');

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

const LOT83B_FILES = Array.from(new Set([
  'src/components/PublicHome.jsx',
  'src/components/PublicThemeProvider.jsx',
  'src/hooks/usePublicTheme.js',
  'src/hooks/usePublicEvents.js',
  'src/constants/associationPublicThemeDefaults.js',
  'src/utils/vitrineUniverseDefaults.js',
  'src/utils/recruitmentFormulesDefaults.js',
  'src/utils/publicVolunteerUtils.js',
  'src/utils/vitrineLockUtils.js',
  'src/components/studio/lexique/MentionsSection.jsx',
  'src/components/studio/lexique/MentionFormInline.jsx',
  'src/components/association-settings/FormulesManager.jsx',
  'src/components/association-settings/TabPublicGeneral.jsx',
  'src/components/association-settings/TabPublicTheme.jsx',
  'src/components/association-settings/TabPublicContent.jsx',
  'src/components/association-settings/TabPublicGallery.jsx',
  'src/components/association-settings/TabPublicProDocs.jsx',
  ...walkJsFiles('src/components/public'),
  ...walkJsFiles('src/components/association-settings/vitrine')
])).filter((rel) => fs.existsSync(path.join(ROOT, rel)));

const FULL_LOT8_FILES = Array.from(new Set([
  // Lot 8.1 : Dictée vocale 15s & services/gardes
  'src/utils/speechSilenceWatchdog.js',
  'src/hooks/useVoiceDictation.js',
  'src/components/common/VoiceDictationButton.jsx',
  'src/services/commsStudioVitrineService.js',
  'src/utils/commsStudioVitrineAccessUtils.js',
  // Lot 8.2 : Porte-Voix, Le Zap, Sondages, Messagerie, Notifications
  'src/components/Forum.jsx',
  'src/components/ForumChannelsManager.jsx',
  'src/components/ForumModerationPanel.jsx',
  'src/components/WidgetForum.jsx',
  'src/components/RichTextEditor.jsx',
  'src/components/ThreadView.jsx',
  'src/components/MoveThreadModal.jsx',
  'src/components/MoveReplyModal.jsx',
  'src/components/CreateThreadForm.jsx',
  ...walkJsFiles('src/components/forum'),
  'src/components/PrivateChatView.jsx',
  ...walkJsFiles('src/components/notifications'),
  'src/hooks/usePoll.js',
  'src/hooks/useConversationMessages.js',
  'src/hooks/useConversations.js',
  'src/hooks/useCommunicationSearch.js',
  'src/hooks/useForumModeration.js',
  'src/hooks/useInAppNotifications.js',
  'src/hooks/useNotificationPanelPosition.js',
  'src/hooks/usePendingMembersNotification.js',
  'src/hooks/useQuilomboSalonResources.js',
  'src/hooks/useThreadData.js',
  'src/hooks/useZapPhotoUpload.js',
  'src/services/notificationService.js',
  'src/services/quilomboForumService.js',
  'src/utils/attachmentUploadUtils.js',
  'src/utils/commissionForumAdapter.js',
  'src/utils/commissionNotificationService.js',
  'src/utils/conversationActionsUtils.js',
  'src/utils/conversationMessageActions.js',
  'src/utils/directConversationDedupeUtils.js',
  'src/utils/eventDiscussionNotificationUtils.js',
  'src/utils/eventForumService.js',
  'src/utils/forumChannelSeedingHelper.js',
  'src/utils/forumPollTransactionHelper.js',
  'src/utils/forumThreadSyncUtils.js',
  'src/utils/forumUnreadUtils.js',
  'src/utils/generalGroupChatUtils.js',
  'src/utils/inAppNotificationService.js',
  'src/utils/megaphoneNavigationUtils.js',
  'src/utils/mentionUtils.js',
  'src/utils/pollEditSyncUtils.js',
  'src/utils/pollNotificationUtils.js',
  'src/utils/pollVoteUtils.js',
  'src/utils/pushNotificationHelper.js',
  'src/utils/quilomboUtils.js',
  'src/utils/standaloneI18n.js',
  'src/utils/threadReplyPayloadHelper.js',
  // Lot 8.3-A : Studio & Varal
  ...walkJsFiles('src/components/studio'),
  'src/components/StudioSocial.jsx',
  'src/components/association-settings/TabCommunication.jsx',
  'src/hooks/useNewsletterData.js',
  'src/config/studioSocialConfig.js',
  'src/config/studioUniversePresets.js',
  'src/utils/studioSocialLexiqueActions.js',
  'src/utils/studioSocialCanvasRenderer.js',
  'src/utils/studioEventAlbumVaralHelper.js',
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
  'src/utils/quiz/quizSheetOrixaAndThemeBuilder.js',
  // Lot 8.3-B : Vitrine Mostrador & Admin vitrine-*
  ...LOT83B_FILES
])).filter((rel) => fs.existsSync(path.join(ROOT, rel)));

const LOT83B_NEW_SUBMODULES = [
  'functions/helpers/serveDynamicAppSeoHelper.js',
  'functions/helpers/serveDynamicAppHtmlHelper.js',
  'src/utils/vitrineUniverseDefaults.js',
  'src/components/public/PublicSocialLinksList.jsx',
  'src/components/public/PublicPhotoLightbox.jsx',
  'src/components/public/PublicFormuleDetailModal.jsx',
  'src/components/studio/lexique/MentionFormInline.jsx',
  'src/components/association-settings/vitrine/HeroCtaConfigBlock.jsx'
];

const LOT83B_CRITICAL_STANDARD_FILES = [
  'src/components/studio/lexique/MentionsSection.jsx',
  'src/components/association-settings/vitrine/HeroHeaderAccordion.jsx',
  'src/components/public/PublicPhotoGallery.jsx',
  'src/components/association-settings/vitrine/NewsletterBrevoBlock.jsx',
  'src/components/public/PublicSeoHead.jsx',
  'src/components/public/PublicEventCard.jsx',
  'src/components/public/PublicEventDetails.jsx',
  'src/components/public/PublicMaintenancePage.jsx',
  'src/components/public/PublicNewsletterForm.jsx',
  'src/components/public/VitrineRouteShell.jsx',
  'src/hooks/usePublicTheme.js'
];

const LOT83B_LEGACY_RATCHETS = {
  'functions/index.js': 3452,
  'src/components/PublicHome.jsx': 980,
  'src/components/association-settings/FormulesManager.jsx': 449,
  'src/components/association-settings/TabPublicTheme.jsx': 339,
  'src/components/public/PublicRecruitmentSection.jsx': 339,
  'src/components/association-settings/TabPublicGallery.jsx': 324,
  'src/components/association-settings/TabPublicGeneral.jsx': 275
};

const UI_ATTRS = new Set(['placeholder', 'title', 'aria-label', 'label', 'sublabel']);
const isVisibleFrenchOrText = (s) => {
  if (!/[a-zA-ZÀ-ÿ]{2,}/.test(s)) return false;
  if (/^https?:\/\//.test(s)) return false;
  if (/^#[0-9A-Fa-f]{3,8}$/.test(s)) return false;
  if (/^[A-Z0-9_./:-]+$/.test(s)) return false;
  if (/^(FR|PT|O Girador)$/.test(s)) return false;
  return true;
};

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

console.log(`🧪 Lot 8.3-B & Certification Intégrale Lot 8 (${FULL_LOT8_FILES.length} fichiers cumulés dont ${LOT83B_FILES.length} pour 8.3-B)\n`);

// 1. Audit AST complet sur 100 % du Lot 8
test(`1.1 Audit AST intégral (${FULL_LOT8_FILES.length} fichiers) : 0 alert/confirm natif, 0 chaîne FR hors t(...), 0 €, 0 fr-FR figé`, () => {
  const nativeDialogs = [];
  const i18nOffenders = [];
  const euroOffenders = [];
  const localeOffenders = [];

  for (const rel of FULL_LOT8_FILES) {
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
        if (txt && isVisibleFrenchOrText(txt)) {
          i18nOffenders.push(`JSXText="${txt}" @ ${rel}:${node.loc?.start.line}`);
        }
      }
      if (node.type === 'JSXAttribute' && UI_ATTRS.has(node.name?.name) && node.value?.type === 'StringLiteral') {
        const txt = node.value.value.trim();
        if (txt && isVisibleFrenchOrText(txt)) {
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

// 2. Marque Blanche Multi-Univers, hasAssociationDanceSection & Devises anonymes
test('2.1 Multi-univers & hasAssociationDanceSection : sambabulles (batucada, sans danse) vs samambaia (maracatu)', () => {
  const batucadaFr = resolveVitrineUniversePresets({ universeId: 'batucada', hasDanceSection: false }, 'fr');
  const batucadaPt = resolveVitrineUniversePresets({ universeId: 'batucada', hasDanceSection: false }, 'pt');
  assert.equal(batucadaFr.universeKey, 'batucada');
  assert.equal(batucadaFr.hasDance, false);
  for (const field of [batucadaFr.catchphrase, batucadaFr.description, batucadaFr.vieAssociative, batucadaFr.seoKeywords]) {
    assert.ok(!/maracatu|alfaia|agbê|gonguê/i.test(field), `Fuite Maracatu dans batucada FR : ${field}`);
    assert.ok(!/\bdanse\b/i.test(field), `Fuite Danse dans batucada sans danse FR : ${field}`);
  }
  for (const field of [batucadaPt.catchphrase, batucadaPt.description, batucadaPt.vieAssociative, batucadaPt.seoKeywords]) {
    assert.ok(!/maracatu|alfaia|agbê|gonguê/i.test(field), `Fuite Maracatu dans batucada PT : ${field}`);
    assert.ok(!/\bdança\b/i.test(field), `Fuite Dança dans batucada sans danse PT : ${field}`);
  }

  const maracatuFr = resolveVitrineUniversePresets({ universeId: 'maracatu', hasDanceSection: true }, 'fr');
  assert.equal(maracatuFr.universeKey, 'maracatu');
  assert.ok(maracatuFr.catchphrase.includes('Maracatu'));
  assert.ok(maracatuFr.description.includes('Alfaias'));
  assert.ok(maracatuFr.seoKeywords.includes('maracatu'));
  assert.ok(maracatuFr.seoKeywords.includes('danse'));

  const formulesNoDance = getDefaultPublicFormules(false, (k) => getByPath(fr, k));
  assert.equal(formulesNoDance.some((f) => f.id === 'danse'), false);
  for (const f of formulesNoDance) {
    assert.ok(!/\bdanse\b/i.test(f.description), `Mention danse inattendue dans formule sans danse : ${f.description}`);
  }

  const tarifEur = resolvePublicFormuleTarifLabel(120, { currency: 'EUR', locale: 'fr' });
  const tarifBrl = resolvePublicFormuleTarifLabel('150,50', { currency: 'BRL', locale: 'pt' });
  assert.ok(tarifEur.includes('120,00') && tarifEur.includes('€'), `Format EUR attendu : ${tarifEur}`);
  assert.ok(tarifBrl.includes('R$') && tarifBrl.includes('150,50'), `Format BRL attendu : ${tarifBrl}`);
  assert.equal(resolveVitrineText('Qui sommes-nous ?', 'Qui sommes-nous ?', 'Quem somos?'), 'Quem somos?');
  assert.equal(resolveVitrineText('Notre Histoire', 'Qui sommes-nous ?', 'Quem somos?'), 'Notre Histoire');
});

// 3. SEO Dynamique Bilingue `serveDynamicAppSeoHelper.js`
test('2.2 serveDynamicAppSeoHelper : résolution FR / PT-BR (?lang, BRL, Accept-Language) + injection <html lang> & og:locale', () => {
  const locQueryPt = resolveDynamicSeoLocale({ query: { lang: 'pt' }, assocData: { currency: 'EUR' }, acceptLanguage: 'fr-FR' });
  assert.deepEqual(locQueryPt, { htmlLang: 'pt-BR', ogLocale: 'pt_BR', isPt: true });

  const locBrl = resolveDynamicSeoLocale({ query: {}, assocData: { currency: 'BRL' }, acceptLanguage: 'en-US' });
  assert.deepEqual(locBrl, { htmlLang: 'pt-BR', ogLocale: 'pt_BR', isPt: true });

  const locAssocFrIgnoreHeader = resolveDynamicSeoLocale({ query: {}, assocData: { currency: 'EUR' }, acceptLanguage: 'pt-BR,pt;q=0.9,fr;q=0.8' });
  assert.deepEqual(locAssocFrIgnoreHeader, { htmlLang: 'fr', ogLocale: 'fr_FR', isPt: false });

  const locHeaderPtNoAssoc = resolveDynamicSeoLocale({ query: {}, assocData: null, acceptLanguage: 'pt-BR,pt;q=0.9,fr;q=0.8' });
  assert.deepEqual(locHeaderPtNoAssoc, { htmlLang: 'pt-BR', ogLocale: 'pt_BR', isPt: true });

  const locDefaultFr = resolveDynamicSeoLocale({ query: {}, assocData: { nom: 'Collectif FR', currency: 'EUR' }, acceptLanguage: '' });
  assert.deepEqual(locDefaultFr, { htmlLang: 'fr', ogLocale: 'fr_FR', isPt: false });

  const metaFr = buildDynamicSeoMetadata({ assocData: { nom: 'Baque Sul' }, groupId: 'baquesul', isVitrineRequest: true, localeInfo: locDefaultFr });
  const metaPt = buildDynamicSeoMetadata({ assocData: { nom: 'Baque Sul' }, groupId: 'baquesul', isVitrineRequest: true, localeInfo: locQueryPt });
  assert.equal(metaFr.seoTitle, 'Baque Sul | Site Officiel');
  assert.equal(metaPt.seoTitle, 'Baque Sul | Site Oficial');

  const rawHtml = '<!doctype html><html lang="fr"><head><meta property="og:type" content="website" /></head><body></body></html>';
  const htmlFr = applyLocaleToHtml(rawHtml, locDefaultFr);
  const htmlPt = applyLocaleToHtml(rawHtml, locQueryPt);
  assert.ok(htmlFr.includes('<html lang="fr">') && htmlFr.includes('og:locale" content="fr_FR"'));
  assert.ok(htmlPt.includes('<html lang="pt-BR">') && htmlPt.includes('og:locale" content="pt_BR"'));

  const botPt = buildInviteBotHtml({
    seoTitle: 'Participar de Baque Sul no O Girador',
    seoDesc: 'Desc',
    seoImage: 'https://example.com/a.png',
    seoUrl: 'https://organizador.o-girador.com/?groupe=baquesul',
    canonicalUrl: 'https://organizador.o-girador.com/',
    targetRedirectUrl: 'https://organizador.o-girador.com/?groupe=baquesul&mode=signup',
    localeInfo: locQueryPt
  });
  assert.ok(botPt.includes('<html lang="pt-BR">') && botPt.includes('og:locale" content="pt_BR"') && botPt.includes('Acessar o aplicativo'));

  const fallbackFr = buildFallbackSeoHtml({
    seoTitle: 'Baque Sul | Site Officiel',
    seoDesc: 'Desc',
    seoImage: 'https://example.com/a.png',
    canonicalUrl: 'https://baquesul.org/',
    siteName: 'Baque Sul',
    manifestHref: '/manifest.webmanifest?groupe=baquesul',
    localeInfo: locDefaultFr
  });
  assert.ok(fallbackFr.includes('<html lang="fr">') && fallbackFr.includes('og:locale" content="fr_FR"'));
});

// 4. Accès anonyme Mostrador & Gouvernance Marque Blanche / Règle 0 sur tout le Lot 8
test('2.3 Accès anonyme 100 % sur Mostrador + zéro samambaia / o-girador fallback / locales/fr direct / Règle 0', () => {
  const anonymousPublicFiles = [
    'src/hooks/usePublicTheme.js',
    'src/hooks/usePublicEvents.js',
    'src/components/PublicHome.jsx',
    'src/components/public/PublicRecruitmentSection.jsx',
    'src/components/public/PublicNewsletterForm.jsx',
    'src/components/public/PublicBookingModal.jsx',
    'src/components/public/volunteers/PublicVolunteerCallPage.jsx'
  ];
  for (const rel of anonymousPublicFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!/if\s*\(\s*!user\??\.uid/.test(src), `Verrou auth bloquant détecté en mode anonyme dans ${rel}`);
    assert.ok(!/useAssociationCurrency/.test(src), `Dépendance privée useAssociationCurrency détectée sur flux public anonyme ${rel}`);
  }

  const rule0Offenders = [];
  for (const rel of FULL_LOT8_FILES) {
    const abs = path.join(ROOT, rel);
    const src = fs.readFileSync(abs, 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (/\bsamambaia\b/i.test(clean)) rule0Offenders.push(`samambaia @ ${rel}`);
    if (/\|\|\s*['"]o-girador['"]/.test(clean)) rule0Offenders.push(`fallback o-girador @ ${rel}`);
    if (rel !== 'src/utils/standaloneI18n.js' && /from\s+['"][^'"]*locales\/fr/.test(clean)) {
      rule0Offenders.push(`import direct locales/fr @ ${rel}`);
    }
    const guardRes = evaluateWriteGuard({ fsPath: abs, existsBefore: true, oldContent: src, newContent: src, addedText: src });
    if (guardRes.decision === 'deny' && /Règle 0/i.test(guardRes.reason || '')) {
      rule0Offenders.push(`${guardRes.reason} @ ${rel}`);
    }
  }
  assert.deepEqual(rule0Offenders, [], `Violations Marque Blanche / Règle 0 : ${rule0Offenders.join(', ')}`);
});

// 5. Parité linguistique stricte 1:1 FR === PT-BR & 100 % des clés statiques Lot 8 résolues
test('3.1 Parité stricte 1:1 FR === PT-BR (feuilles, 0 vide, placeholders {...}) & résolution 100 % des clés t(...) du Lot 8', () => {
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
  for (const rel of FULL_LOT8_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of src.matchAll(/\b(?:t|tr)\(\s*['"]([a-zA-Z0-9_.-]+)['"]/g)) {
      const key = m[1];
      if (getByPath(fr, key) === undefined || getByPath(pt, key) === undefined) {
        unresolved.push(`${key} @ ${rel}`);
      }
    }
  }
  assert.deepEqual(unresolved, [], `Clés t(...) non résolues :\n  ${unresolved.slice(0, 20).join('\n  ')}`);
});

// 6. Loi Anti-Monolithe & Mode Cliquet 8.3-B
test('4.1 Loi Anti-Monolithe (<= 145 L nouveaux sous-modules, <= 220 L standards critiques) & Mode Cliquet strict 8.3-B', () => {
  for (const rel of LOT83B_NEW_SUBMODULES) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= 145, `Nouveau sous-module > 145 L utiles : ${rel} (${u})`);
  }
  for (const rel of LOT83B_CRITICAL_STANDARD_FILES) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= 220, `Fichier standard critique > 220 L utiles : ${rel} (${u})`);
  }
  for (const [rel, maxAllowed] of Object.entries(LOT83B_LEGACY_RATCHETS)) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= maxAllowed, `Cliquet dépassé sur ${rel} : ${u} > ${maxAllowed}`);
  }
});

console.log(`\n🎉 CERTIFICATION INTÉGRALE LOT 8 (8.1 + 8.2 + 8.3-A + 8.3-B) RÉUSSIE : ${passed}/${passed} blocs validés sur ${FULL_LOT8_FILES.length} fichiers !\n`);
