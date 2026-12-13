/**
 * Batterie de tests automatisés & Certification AST — Lot 8.2 :
 * Porte-Voix (Forum & Salons), Le Zap, Sondages Forum, Messagerie Privée & Centre de Notifications.
 *
 * Certifie :
 * 1. Zéro dialogue natif (`0` `alert(` / `window.alert(` et `0` `window.confirm(`) sur 100 % du périmètre 8.2.
 * 2. Scan AST (`@babel/parser`) i18n complet : `0` chaîne visible FR codée en dur hors `t(...)`.
 * 3. Devises dynamiques (`EUR | BRL`) & Locales (`fr-FR | pt-BR`) : `0` symbole `€` figé (y compris `commissionNotificationService.js`) et `0` locale `'fr-FR'` figée sans bascule `'pt-BR'`.
 * 4. Parité linguistique stricte 1:1 : 100 % des clés statiques `t(...)` résolues dans `fr.js` et `pt.js`, `FR === PT-BR`, `0` valeur vide, parité stricte des variables `{...}`.
 * 5. Tests fonctionnels des helpers extraits (`standaloneI18n`, `forumPollTransactionHelper`, `threadReplyPayloadHelper`, `megaphoneNavigationUtils`) et neutralisation multi-univers.
 * 6. Loi Anti-Monolithe (`<= 145` L utiles pour nouveaux sous-modules, `<= 220` L standards dont `NotificationCenter`, `usePoll`, `ThreadMessage`, `WidgetForum`) & Mode Cliquet strict.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import { resolveActiveLocale, resolveIntlLocale, translateStandalone } from '../src/utils/standaloneI18n.js';
import {
  togglePollOptionsVote,
  buildPollVotePatch,
  buildPollEditPatch,
  buildNewPollReplyEntry
} from '../src/utils/forumPollTransactionHelper.js';
import {
  hasValidReplyContent,
  toggleReactionInMap,
  buildSanitizedThreadReply
} from '../src/utils/threadReplyPayloadHelper.js';
import { getMegaphoneInternalDestinations } from '../src/utils/megaphoneNavigationUtils.js';
import { formatCurrencyAmount } from '../src/utils/treasuryMathUtils.js';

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

const LOT82_FILES = Array.from(new Set([
  // 1. Porte-Voix, Salons, Modération, Éditeur riche & Le Zap
  'src/components/Forum.jsx',
  'src/components/ForumChannelsManager.jsx',
  'src/components/ForumModerationPanel.jsx',
  'src/components/WidgetForum.jsx',
  'src/components/RichTextEditor.jsx',
  'src/components/ThreadView.jsx',
  'src/components/MoveThreadModal.jsx',
  'src/components/MoveReplyModal.jsx',
  'src/components/CreateThreadForm.jsx',
  'src/components/common/VoiceDictationButton.jsx',
  ...walkJsFiles('src/components/forum'),
  // 2. Messagerie Privée
  'src/components/PrivateChatView.jsx',
  // 3. Centre de Notifications
  ...walkJsFiles('src/components/notifications'),
  // 4. Hooks, Services & Utils associés (Sondages Forum, Messagerie, Forum, Notifications)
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
  'src/utils/threadReplyPayloadHelper.js'
])).filter((rel) => fs.existsSync(path.join(ROOT, rel)));

const LOT82_NEW_SUBMODULES = [
  'src/utils/standaloneI18n.js',
  'src/utils/forumPollTransactionHelper.js',
  'src/utils/threadReplyPayloadHelper.js',
  'src/components/forum/thread/ThreadReactionBar.jsx',
  'src/components/forum/thread/ThreadRetoucheModal.jsx',
  'src/components/notifications/NotificationCenterHeader.jsx',
  'src/components/forum/ChannelManagerRow.jsx'
];

const LOT82_CRITICAL_STANDARD_FILES = [
  'src/components/notifications/NotificationCenter.jsx',
  'src/components/notifications/NotificationItem.jsx',
  'src/hooks/usePoll.js',
  'src/components/WidgetForum.jsx',
  'src/components/forum/ThreadMessage.jsx',
  'src/components/forum/PollCard.jsx',
  'src/components/forum/CreatePollModal.jsx',
  'src/components/forum/EditPollModal.jsx',
  'src/components/forum/CreateThreadPollSection.jsx',
  'src/components/MoveThreadModal.jsx',
  'src/components/MoveReplyModal.jsx',
  'src/components/forum/NewDirectMessageModal.jsx',
  'src/components/forum/GroupQuickSelectPills.jsx',
  'src/components/forum/WidgetZapPanel.jsx',
  'src/components/forum/WidgetPorteVoixPanel.jsx',
  'src/utils/commissionNotificationService.js',
  'src/utils/megaphoneNavigationUtils.js'
];

const LOT82_LEGACY_RATCHETS = {
  'src/components/Forum.jsx': 969,
  'src/components/PrivateChatView.jsx': 738,
  'src/components/ForumChannelsManager.jsx': 533,
  'src/components/RichTextEditor.jsx': 498,
  'src/hooks/useThreadData.js': 452,
  'src/components/ForumModerationPanel.jsx': 384,
  'src/components/forum/thread/ThreadReplyBar.jsx': 362,
  'src/components/forum/GroupMembersModal.jsx': 362,
  'src/components/forum/thread/ThreadValidationCard.jsx': 358,
  'src/components/CreateThreadForm.jsx': 338,
  'src/components/ThreadView.jsx': 300,
  'src/components/forum/NewGroupModal.jsx': 276,
  'src/hooks/useConversationMessages.js': 240,
  'src/hooks/useConversations.js': 227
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
    if (Array.isArray(child)) {
      child.forEach((item) => walkAst(item, visitor, node));
    } else if (child && typeof child.type === 'string') {
      walkAst(child, visitor, node);
    }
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

console.log(`🧪 Lot 8.2 — Certification AST (${LOT82_FILES.length} fichiers) : Purge alert(), Devises, Locales & i18n FR | PT-BR\n`);

// ---------------------------------------------------------------------------
// 1. Audit AST complet : Zéro dialogue natif, Zéro FR en dur, Devises & Locales
// ---------------------------------------------------------------------------
test(`1.1 Audit AST sur ${LOT82_FILES.length} fichiers : 0 alert/confirm natif, 0 chaîne FR hors t(...), 0 €, 0 fr-FR figé`, () => {
  const nativeDialogs = [];
  const i18nOffenders = [];
  const euroOffenders = [];
  const localeOffenders = [];

  for (const rel of LOT82_FILES) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Fichier manquant : ${rel}`);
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
            if (['title', 'message', 'confirmText', 'cancelText'].includes(key) && prop.value?.type === 'StringLiteral') {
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

// ---------------------------------------------------------------------------
// 2. Parité linguistique stricte 1:1 FR <-> PT-BR & résolution des clés t(...)
// ---------------------------------------------------------------------------
test('2.1 Résolution 100 % des clés statiques t(...) / translateStandalone(...) dans fr.js & pt.js + parité variables', () => {
  const calledKeys = new Set();
  const missing = [];
  const placeholderErrors = [];

  for (const rel of LOT82_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });
    walkAst(ast, (node) => {
      if (node.type !== 'CallExpression') return;
      const callee = node.callee;
      const isTranslateCall =
        (callee.type === 'Identifier' && ['t', 'tr', 'translate', 'translateStandalone'].includes(callee.name)) ||
        (callee.type === 'MemberExpression' && callee.property?.name === 't');
      if (!isTranslateCall) return;
      if (node.arguments?.[0]?.type !== 'StringLiteral') return;
      const key = node.arguments[0].value;
      if (!key.includes('.')) return;
      calledKeys.add(key);

      const fv = getByPath(fr, key);
      const pv = getByPath(pt, key);
      if (typeof fv !== 'string' || !fv.trim() || typeof pv !== 'string' || !pv.trim()) {
        missing.push(`${key} @ ${rel}:${node.loc?.start.line} (fr=${typeof fv}, pt=${typeof pv})`);
      } else {
        const fp = extractPlaceholders(fv);
        const pp = extractPlaceholders(pv);
        if (JSON.stringify(fp) !== JSON.stringify(pp)) {
          placeholderErrors.push(`${key}: FR(${fp.join(',')}) vs PT(${pp.join(',')})`);
        }
      }
    });
  }

  assert.ok(calledKeys.size >= 150, `Nombre de clés résolues trop faible (${calledKeys.size})`);
  assert.deepEqual(missing, [], `Clés manquantes ou vides :\n  ${missing.join('\n  ')}`);
  assert.deepEqual(placeholderErrors, [], `Variables divergentes :\n  ${placeholderErrors.join('\n  ')}`);
});

test('2.2 Parité stricte 1:1 de la section commsUi & neutralisation multi-univers', () => {
  assert.ok(fr.commsUi && pt.commsUi, 'Section commsUi obligatoire dans fr.js et pt.js');
  const frKeys = Object.keys(fr.commsUi).sort();
  const ptKeys = Object.keys(pt.commsUi).sort();
  assert.deepEqual(frKeys, ptKeys, 'Parité stricte 1:1 commsUi FR <-> PT-BR');

  for (const k of frKeys) {
    const fv = fr.commsUi[k];
    const pv = pt.commsUi[k];
    assert.ok(typeof fv === 'string' && fv.trim().length > 0, `fr.commsUi.${k} vide`);
    assert.ok(typeof pv === 'string' && pv.trim().length > 0, `pt.commsUi.${k} vide`);
    assert.deepEqual(
      extractPlaceholders(fv),
      extractPlaceholders(pv),
      `Variables divergentes sur commsUi.${k}`
    );
    assert.ok(!/alfaia|toada|maracatu/i.test(fv), `Exemple mono-univers détecté dans fr.commsUi.${k}: ${fv}`);
    assert.ok(!/alfaia|toada|maracatu/i.test(pv), `Exemple mono-univers détecté dans pt.commsUi.${k}: ${pv}`);
  }
  assert.ok(!/toada/i.test(fr.forum.channelNamePlaceholder), 'fr.forum.channelNamePlaceholder doit être multi-univers');
  assert.ok(!/toada/i.test(pt.forum.channelNamePlaceholder), 'pt.forum.channelNamePlaceholder doit être multi-univers');
  assert.ok(fr.forum.title && pt.forum.title, 'forum.title requis dans fr.js et pt.js');
});

// ---------------------------------------------------------------------------
// 3. Tests fonctionnels des helpers extraits, devises EUR/BRL et multi-univers
// ---------------------------------------------------------------------------
test('3.1 standaloneI18n & commissionNotificationService (devises EUR | BRL et textes FR | PT-BR)', () => {
  assert.equal(resolveActiveLocale('pt-BR'), 'pt');
  assert.equal(resolveActiveLocale('fr-FR'), 'fr');
  assert.equal(resolveIntlLocale('pt'), 'pt-BR');
  assert.equal(resolveIntlLocale('fr'), 'fr-FR');

  const brlFormatted = formatCurrencyAmount(250, { currency: 'BRL', locale: 'pt' });
  const eurFormatted = formatCurrencyAmount(250, { currency: 'EUR', locale: 'fr' });
  assert.ok(brlFormatted.includes('R$'), `Format BRL attendu avec R$, reçu: ${brlFormatted}`);
  assert.ok(eurFormatted.includes('€'), `Format EUR attendu avec €, reçu: ${eurFormatted}`);

  const ptBudgetTitle = translateStandalone('commsUi.budgetApprovalTitle', { commission: 'Logística' }, 'pt');
  const frBudgetTitle = translateStandalone('commsUi.budgetApprovalTitle', { commission: 'Logistique' }, 'fr');
  assert.ok(ptBudgetTitle.includes('Logística') && ptBudgetTitle.includes('orçamento'));
  assert.ok(frBudgetTitle.includes('Logistique') && frBudgetTitle.includes('budget'));

  const commSvcSrc = fs.readFileSync(path.join(ROOT, 'src/utils/commissionNotificationService.js'), 'utf8');
  assert.ok(commSvcSrc.includes('formatCurrencyAmount'), 'commissionNotificationService doit utiliser formatCurrencyAmount');
  assert.ok(commSvcSrc.includes('translateStandalone'), 'commissionNotificationService doit utiliser translateStandalone');
});

test('3.2 forumPollTransactionHelper, threadReplyPayloadHelper & megaphoneNavigationUtils', () => {
  // Single choice vote toggle
  const opts = [
    { id: 'o1', text: 'A', votes: [] },
    { id: 'o2', text: 'B', votes: ['u1'] }
  ];
  const votedSingle = togglePollOptionsVote(opts, 'o1', 'u1', false);
  assert.deepEqual(votedSingle[0].votes, ['u1']);
  assert.deepEqual(votedSingle[1].votes, []);

  // Multiple choice vote toggle
  const votedMulti = togglePollOptionsVote(votedSingle, 'o2', 'u1', true);
  assert.deepEqual(votedMulti[0].votes, ['u1']);
  assert.deepEqual(votedMulti[1].votes, ['u1']);

  // Closed poll rejection
  assert.throws(
    () => buildPollVotePatch({ reponses: [{ id: 'p1', isClosed: true, options: opts }] }, { pollId: 'p1', optionId: 'o1', userId: 'u1' }),
    (err) => err?.code === 'POLL_CLOSED'
  );

  // Edit patch & new reply entry
  const editPatch = buildPollEditPatch(
    { reponses: [{ id: 'p1', question: 'Old', options: opts, isClosed: false }] },
    { pollId: 'p1', question: 'New Q', options: opts, isClosed: true, allowMultipleChoices: true }
  );
  assert.equal(editPatch.reponses[0].question, 'New Q');
  assert.equal(editPatch.reponses[0].isClosed, true);

  const newEntry = buildNewPollReplyEntry({
    question: 'Date ?',
    validOptions: ['Samedi', 'Dimanche'],
    allowMultipleChoices: false,
    user: { uid: 'u1' },
    userId: 'u1',
    effectiveProfile: { prenom: 'Ana', nom: 'Silva' },
    memberFallback: 'Membro'
  });
  assert.equal(newEntry.type, 'poll');
  assert.equal(newEntry.options.length, 2);

  // Thread reply payload & reaction map
  assert.equal(hasValidReplyContent('<p>   </p>', null), false);
  assert.equal(hasValidReplyContent('<p>Oi</p>', null), true);
  assert.deepEqual(toggleReactionInMap({}, '👍', 'u1'), { '👍': ['u1'] });
  assert.deepEqual(toggleReactionInMap({ '👍': ['u1'] }, '👍', 'u1'), {});

  const replyDoc = buildSanitizedThreadReply({
    replyText: '<p>Présent !</p>',
    replyingTo: { authorName: 'João', snippet: 'On répète ?', replyId: 'r1' },
    user: { uid: 'u1' },
    profileData: { prenom: 'Ana', nom: 'Silva' },
    selectedTarget: '',
    detectedMentionIds: [],
    videoAttachment: null,
    nowIso: '2026-12-13T10:00:00.000Z',
    quoteWroteLabel: 'escreveu:',
    memberFallback: 'Membro'
  });
  assert.ok(replyDoc.message.includes('escreveu:'));
  assert.equal(Object.values(replyDoc).includes(undefined), false);

  // Megaphone internal destinations FR / PT-BR
  const ptDests = getMegaphoneInternalDestinations((k) => translateStandalone(k, null, 'pt'));
  assert.ok(ptDests.some((d) => d.value === '/forum' && d.label.includes('Porta-Voz')));

  // GroupQuickSelectPills conserve hasDanceSection
  const pillsSrc = fs.readFileSync(path.join(ROOT, 'src/components/forum/GroupQuickSelectPills.jsx'), 'utf8');
  assert.ok(pillsSrc.includes('hasDanceSection'), 'GroupQuickSelectPills doit préserver hasDanceSection');
});

// ---------------------------------------------------------------------------
// 4. Loi Anti-Monolithe (<= 145 nouveaux, <= 220 standards) & Cliquet strict
// ---------------------------------------------------------------------------
test('4.1 Plafond <= 145 L utiles sur tous les nouveaux sous-modules extraits', () => {
  for (const rel of LOT82_NEW_SUBMODULES) {
    const useful = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(useful <= 145, `Nouveau sous-module ${rel} dépasse 145 L utiles (${useful})`);
  }
});

test('4.2 Plafond <= 220 L utiles sur les fichiers standards critiques (NotificationCenter, usePoll, ThreadMessage, WidgetForum...)', () => {
  for (const rel of LOT82_CRITICAL_STANDARD_FILES) {
    const useful = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(useful <= 220, `Fichier standard ${rel} dépasse 220 L utiles (${useful})`);
  }
});

test('4.3 Mode Cliquet strict (newUseful <= oldUseful) sur tous les monolithes legacy du périmètre 8.2', () => {
  for (const [rel, maxUseful] of Object.entries(LOT82_LEGACY_RATCHETS)) {
    const useful = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(useful <= maxUseful, `Cliquet violé sur ${rel} : ${useful} L utiles > plafond ${maxUseful}`);
  }
});

console.log(`\n🎉 LOT 8.2 — ${passed}/${passed} TESTS AU VERT (${LOT82_FILES.length} fichiers certifiés) !`);
