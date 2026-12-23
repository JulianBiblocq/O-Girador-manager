/**
 * Test automatisé : bandeaux séparateurs de jour dans « Le Zap » (FR | PT-BR),
 * utilitaire `chatDateUtils.js`, câblage des 4 maillons et structure démo `lastMessage`.
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import {
  getChatLocalDayKey,
  formatChatBubbleTime,
  formatChatDaySeparator,
  formatConversationPreviewDate
} from '../src/utils/chatDateUtils.js';
import { buildDemoCommsSeed } from '../src/demo/seeds/demoCommsSeed.js';

const rootDir = process.cwd();
const read = (rel) => fs.readFileSync(path.join(rootDir, rel), 'utf8');
const makeT = (dict) => (key) =>
  key.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), dict) || key;

const tFr = makeT(fr);
const tPt = makeT(pt);

console.log('1. Parité i18n chat.dayToday / chat.dayYesterday (FR | PT-BR)...');
assert.equal(fr.chat?.dayToday, "Aujourd'hui");
assert.equal(fr.chat?.dayYesterday, 'Hier');
assert.equal(pt.chat?.dayToday, 'Hoje');
assert.equal(pt.chat?.dayYesterday, 'Ontem');

console.log('2. Tests runtime chatDateUtils.js (jours relatifs, frontières mois/année, formats)...');
const now = new Date(2026, 11, 23, 17, 30, 0);
const todayMsg = new Date(2026, 11, 23, 9, 5, 0);
const yesterdayMsg = new Date(2026, 11, 22, 14, 32, 0);
const sameYearMsg = new Date(2026, 4, 10, 11, 15, 0);
const prevYearMsg = new Date(2025, 11, 20, 18, 45, 0);

assert.equal(getChatLocalDayKey(todayMsg), '2026-12-23');
assert.equal(getChatLocalDayKey(yesterdayMsg), '2026-12-22');
assert.equal(formatChatBubbleTime(todayMsg, 'fr'), '09:05');
assert.equal(formatChatBubbleTime(todayMsg, 'pt'), '09:05');

assert.equal(formatChatDaySeparator(todayMsg, 'fr', tFr, now), "Aujourd'hui");
assert.equal(formatChatDaySeparator(todayMsg, 'pt', tPt, now), 'Hoje');
assert.equal(formatChatDaySeparator(yesterdayMsg, 'fr', tFr, now), 'Hier');
assert.equal(formatChatDaySeparator(yesterdayMsg, 'pt', tPt, now), 'Ontem');

// Passage de mois (2026-03-01 -> veille 2026-02-28) et d'année (2026-01-01 -> veille 2025-12-31)
assert.equal(
  formatChatDaySeparator(new Date(2026, 1, 28, 22, 10, 0), 'fr', tFr, new Date(2026, 2, 1, 8, 0, 0)),
  'Hier'
);
assert.equal(
  formatChatDaySeparator(new Date(2025, 11, 31, 23, 55, 0), 'pt', tPt, new Date(2026, 0, 1, 0, 5, 0)),
  'Ontem'
);

// Même année (sans année) vs année antérieure (avec année)
const sameYearFr = formatChatDaySeparator(sameYearMsg, 'fr', tFr, now);
const sameYearPt = formatChatDaySeparator(sameYearMsg, 'pt', tPt, now);
assert.ok(!sameYearFr.includes('2026') && !sameYearFr.includes('Invalid'), `Date même année FR inattendue : ${sameYearFr}`);
assert.ok(!sameYearPt.includes('2026') && !sameYearPt.includes('Invalid'), `Date même année PT inattendue : ${sameYearPt}`);

const prevYearFr = formatChatDaySeparator(prevYearMsg, 'fr', tFr, now);
const prevYearPt = formatChatDaySeparator(prevYearMsg, 'pt', tPt, now);
assert.ok(prevYearFr.includes('2025'), `Année 2025 attendue en FR : ${prevYearFr}`);
assert.ok(prevYearPt.includes('2025'), `Année 2025 attendue en PT : ${prevYearPt}`);

// Aperçus de conversation
assert.equal(formatConversationPreviewDate(todayMsg, 'fr', tFr, now), '09:05');
assert.equal(formatConversationPreviewDate(yesterdayMsg, 'fr', tFr, now), 'Hier 14:32');
assert.equal(formatConversationPreviewDate(yesterdayMsg, 'pt', tPt, now), 'Ontem 14:32');
assert.ok(formatConversationPreviewDate(sameYearMsg, 'fr', tFr, now).includes('11:15'));

// Compatibilité formats hétérogènes (ISO UTC, ISO locale démo, ms, Date, Timestamp Firestore)
assert.equal(getChatLocalDayKey(todayMsg.toISOString()), '2026-12-23');
assert.equal(getChatLocalDayKey('2026-12-22T14:32:00'), '2026-12-22');
assert.equal(getChatLocalDayKey(todayMsg.getTime()), '2026-12-23');
assert.equal(getChatLocalDayKey({ toDate: () => new Date(todayMsg.getTime()) }), '2026-12-23');
assert.equal(getChatLocalDayKey({ toMillis: () => yesterdayMsg.getTime() }), '2026-12-22');
assert.equal(getChatLocalDayKey({ seconds: Math.floor(todayMsg.getTime() / 1000) }), '2026-12-23');

// Robustesse horodatages absents ou invalides (zéro "Invalid Date")
for (const bad of [null, undefined, '', 'not-a-date', Number.NaN, {}]) {
  assert.equal(getChatLocalDayKey(bad), null);
  assert.equal(formatChatBubbleTime(bad, 'fr'), '');
  assert.equal(formatChatDaySeparator(bad, 'fr', tFr, now), '');
  assert.equal(formatConversationPreviewDate(bad, 'fr', tFr, now), '');
}

console.log('3. Vérification du câblage effectif des composants...');
const chatViewSrc = read('src/components/PrivateChatView.jsx');
const msgListSrc = read('src/components/forum/chat/PrivateChatMessageList.jsx');
const separatorSrc = read('src/components/forum/chat/ChatDaySeparator.jsx');
const widgetZapSrc = read('src/components/forum/WidgetZapPanel.jsx');
const convCardSrc = read('src/components/forum/ConversationCard.jsx');

assert.ok(chatViewSrc.includes("import PrivateChatMessageList from './forum/chat/PrivateChatMessageList'"));
assert.ok(chatViewSrc.includes('<PrivateChatMessageList'));
assert.ok(separatorSrc.includes('role="separator"'));
assert.ok(msgListSrc.includes('<ChatDaySeparator') && msgListSrc.includes('getChatLocalDayKey'));
assert.ok(msgListSrc.includes('formatChatDaySeparator') && msgListSrc.includes('formatChatBubbleTime'));
assert.ok(widgetZapSrc.includes('<ChatDaySeparator') && widgetZapSrc.includes('compact'));
assert.ok(widgetZapSrc.includes('formatChatBubbleTime') && widgetZapSrc.includes('formatChatDaySeparator'));
assert.ok(convCardSrc.includes('formatConversationPreviewDate') && !convCardSrc.includes('toLocaleDateString(undefined'));

console.log('4. Vérification du seed démo (lastMessage objet + J-1 / J sur Le Zap)...');
const demoComms = buildDemoCommsSeed();
for (const conv of demoComms.conversations) {
  assert.equal(typeof conv.lastMessage, 'object', `lastMessage doit être un objet sur ${conv.id}`);
  assert.ok(conv.lastMessage?.content && conv.lastMessage?.senderId && conv.lastMessage?.senderName && conv.lastMessage?.timestamp);
}
const zapMessages = demoComms.conversation_messages.filter((m) => m.conversationId === 'general_maracatu-na-chuva');
const zapDayKeys = new Set(zapMessages.map((m) => getChatLocalDayKey(m.timestamp)).filter(Boolean));
assert.ok(zapDayKeys.size >= 2, `Le Zap démo doit couvrir au moins 2 jours distincts (trouvé: ${zapDayKeys.size})`);

console.log('✅ test_zap_day_separators.mjs : 100 % PASS');
