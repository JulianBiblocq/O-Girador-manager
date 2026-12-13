/**
 * Suite de certification finale — Lot 5.4-C2 :
 * Certification 100 % du pôle Agenda (WidgetAgenda, EventDetails, agenda/**, event-details/**,
 * Commissions, Covoiturage, Feuille de route, Bénévoles, Plan de scène, Révision, Finances,
 * commissionUtils.js, useEvent*.js et usePollDispatchActions.js).
 *
 * Vérifications automatisées :
 * 1. Scan AST exhaustif : 0 chaîne française visible codée en dur hors t(...)/tr(...)/translate(...)
 *    (JSX, placeholder, title, aria-label, alt, confirm/prompt, toasts, messages hooks)
 *    et 0 locale 'fr-FR' sans bascule dynamique 'pt-BR'.
 * 2. Zéro dialogue natif : 0 alert( / window.alert( et 0 window.confirm( sur tout le pôle Agenda.
 * 3. Étanchéité SaaS & Règle 0 : 0 'samambaia' (insensible à la casse), 0 violation Règle 0.
 * 4. Invariance Firestore & Devises dynamiques : statuts persistés intacts, 0 '€' figé dans
 *    Commissions / Covoiturage / Finances événement.
 * 5. Résolution 100 % des clés statiques t(...)/tr(...) dans fr.js & pt.js + parité stricte 1:1.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const ROOT = process.cwd();

/** Liste récursive des fichiers JS/JSX d'un dossier. */
function listFilesRecursive(relDir) {
  const absDir = path.join(ROOT, relDir);
  if (!fs.existsSync(absDir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const relPath = path.posix.join(relDir.replace(/\\/g, '/'), entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(relPath));
    } else if (/\.(jsx|js)$/.test(entry.name)) {
      results.push(relPath);
    }
  }
  return results;
}

const HOOK_FILES = fs
  .readdirSync(path.join(ROOT, 'src/hooks'))
  .filter((f) => /^useEvent.*\.js$/.test(f) || f === 'usePollDispatchActions.js')
  .map((f) => `src/hooks/${f}`);

const SCOPE_FILES = Array.from(
  new Set([
    'src/components/WidgetAgenda.jsx',
    'src/components/EventDetails.jsx',
    ...listFilesRecursive('src/components/agenda'),
    ...listFilesRecursive('src/components/event-details'),
    'src/utils/commissionUtils.js',
    ...HOOK_FILES
  ])
)
  .filter((rel) => fs.existsSync(path.join(ROOT, rel)))
  .sort();

const UI_ATTRS = new Set(['placeholder', 'title', 'aria-label', 'alt']);

const ALLOWLIST_EXACT = new Set([
  'Mostrador', 'Framaspace', 'YouTube', 'Google', 'iCal', 'PDF', 'PNG', 'CSV', 'GPS',
  'CA', 'ON', 'OFF', 'QR', 'QR Code', 'Roadbook', 'Brevo', 'Varal', 'O Girador',
  'Organizador', 'Orquestrador', 'Sequenciador', 'Cantador', 'Dançador', 'Afinador',
  'Mestre', 'WhatsApp', 'OK', 'BPM', '€', 'km', 'h', 'min', 'x', '×', '—', '•', '·',
  '/', ':', '?', '!', '+', '-', '(', ')', '100%', 'A4', 'EUR', 'BRL', 'USD', 'GBP'
]);

/** Identifiants techniques / métiers invariants autorisés dans les hooks et utilitaires. */
const TECHNICAL_IDS_ALLOWLIST = new Set([
  'COMMISSION_AUTH_REQUIRED',
  'COMMISSION_GROUP_ID_REQUIRED',
  'président',
  'présidente',
  'trésorier',
  'trésorière',
  'secrétaire',
  '&mode=danse',
  'Danse',
  'Autre'
]);

/** Détermine si une chaîne ressemble à du texte UI français visible. */
function looksLikeHardcodedFrenchUiText(raw) {
  const text = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!text) return false;
  if (ALLOWLIST_EXACT.has(text) || TECHNICAL_IDS_ALLOWLIST.has(text)) return false;

  const alphaOnly = text.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ']/g, ' ').replace(/\s+/g, ' ').trim();
  if (alphaOnly.length < 3) return false;
  if (ALLOWLIST_EXACT.has(alphaOnly) || TECHNICAL_IDS_ALLOWLIST.has(alphaOnly)) return false;

  if (/^[a-z]{2}-[A-Z]{2}$/.test(text)) return false;
  if (/\b(?:bg-|text-|border-|hover:|dark:|flex-|grid-|rounded-|shadow-|px-|py-)/.test(text)) return false;
  if (/^(https?:\/\/|mailto:|tel:|#|\.|\/app\/|&[a-zA-Z0-9_=&-]+$)/.test(text)) return false;
  if (/^[A-Z0-9_]+$/.test(text)) return false;
  if (/^[a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+$/.test(text)) return false;
  if (/^[a-z0-9_.-]+$/.test(text) && (text.includes('.') || text.includes('_') || text.includes('-'))) return false;

  if (/[àâäéèêëîïôöùûüçœæÀÂÄÉÈÊËÎÏÔÖÙÛÜÇŒÆ]/.test(text)) return true;
  if (/\b(?:d'|l'|n'|s'|c'|j'|qu'|aujourd)/i.test(text)) return true;

  if (/\s+/.test(alphaOnly)) {
    if (/^(?:QR Code|Google Maps|Apple|Outlook|iCal|ics|Framaspace|YouTube|WhatsApp|OpenStreetMap|PDF|CSV|PNG|A4|ON|OFF|CA|GPS|UTC|OK|km|min|BPM|Varal|Mostrador|Organizador|Orquestrador|Sequenciador|Cantador|Dançador|Afinador|O Girador|\s|\/|-|\.)+$/i.test(alphaOnly)) {
      return false;
    }
    return true;
  }

  if (/^[A-Z][a-z]{3,}$/.test(alphaOnly)) {
    const brandWords = new Set([
      'Mostrador', 'Framaspace', 'Google', 'Apple', 'Outlook', 'YouTube', 'WhatsApp',
      'Roadbook', 'Brevo', 'Varal', 'Mestre', 'Maracatu', 'Alfaia', 'Caixa', 'Gongue',
      'Agbe', 'Apito', 'Admin', 'Email', 'Photo', 'Photos', 'Video', 'Videos', 'Audio',
      'Link', 'Menu', 'Info', 'Auto', 'Note', 'Date', 'Type', 'Mode', 'Total', 'Public',
      'Zoom', 'OpenStreetMap', 'Leaflet', 'Cordel', 'Standard', 'Badge', 'Badges'
    ]);
    if (brandWords.has(alphaOnly)) return false;
    return true;
  }
  return false;
}

/** Résout une clé pointée dans un dictionnaire. */
function getDictPath(obj, dotPath) {
  return dotPath.split('.').reduce(
    (acc, key) => (acc && Object.prototype.hasOwnProperty.call(acc, key) ? acc[key] : undefined),
    obj
  );
}

/** Aplatit un dictionnaire en Map<cheminFeuille, valeur>. */
function flattenLeaves(obj, prefix = '', out = new Map()) {
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flattenLeaves(v, full, out);
    } else {
      out.set(full, v);
    }
  }
  return out;
}

/** Vérifie si un noeud AST est un repli de traduction (`t('clé') || 'Repli'` ou 2e argument de `t('clé', 'Repli')`). */
function isTranslationFallbackNode(node, parent) {
  if (!parent) return false;
  if (parent.type === 'LogicalExpression' && parent.operator === '||' && parent.right === node) {
    const left = parent.left;
    if (left?.type === 'CallExpression' && left.callee?.type === 'Identifier' && ['t', 'tr', 'translate'].includes(left.callee.name)) {
      return true;
    }
  }
  if (parent.type === 'CallExpression' && parent.callee?.type === 'Identifier' && ['t', 'tr', 'translate'].includes(parent.callee.name)) {
    return parent.arguments[1] === node;
  }
  return false;
}

let passed = 0;
function check(label, fn) {
  fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log('🧪 Lot 5.4-C2 — Certification Finale 100 % du Pôle Agenda (FR | PT-BR, Hygiène, RBAC, Devises, Règle 0)\n');
console.log(`   Fichiers certifiés sur le périmètre intégral du Lot 5 : ${SCOPE_FILES.length}\n`);

// 1. Scan AST exhaustif : 0 chaîne française visible codée en dur
check('Scan AST 100 % Agenda : 0 chaîne française visible codée en dur hors t(...)/tr(...)', () => {
  const findings = [];

  for (const relPath of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });
    const isUtilOrHook = relPath.startsWith('src/hooks/') || relPath.endsWith('commissionUtils.js');

    const walk = (node, parent, inJsxExpr = false, uiAttrName = null, inMsg = false) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'JSXElement' && node.openingElement?.name?.name === 'style') return;

      if (node.type === 'JSXText') {
        if (looksLikeHardcodedFrenchUiText(node.value)) {
          findings.push(`${relPath}:${node.loc?.start.line} [JSXText] "${node.value.replace(/\s+/g, ' ').trim()}"`);
        }
        return;
      }

      if (node.type === 'JSXAttribute') {
        const attrName = node.name?.name;
        if (UI_ATTRS.has(attrName) && node.value) {
          if (node.value.type === 'StringLiteral') {
            if (looksLikeHardcodedFrenchUiText(node.value.value)) {
              findings.push(`${relPath}:${node.loc?.start.line} [attr:${attrName}] "${node.value.value}"`);
            }
            return;
          }
          if (node.value.type === 'JSXExpressionContainer') {
            walk(node.value.expression, node.value, true, attrName, false);
            return;
          }
        }
        return;
      }

      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'Identifier' &&
        ['t', 'tr', 'translate'].includes(node.callee.name)
      ) {
        return;
      }

      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'MemberExpression' &&
        node.callee.object?.name === 'console'
      ) {
        return;
      }

      if (node.type === 'CallExpression') {
        const calleeName =
          node.callee?.type === 'Identifier'
            ? node.callee.name
            : node.callee?.type === 'MemberExpression' && node.callee.property?.type === 'Identifier'
              ? node.callee.property.name
              : '';
        if (
          ['confirm', 'prompt', 'showToast', 'toast', 'addToast', 'notify', 'triggerToast', 'emitToast', 'setToastMessage', 'setFeedback', 'setProvisionMsg'].includes(calleeName) ||
          /^(show|display)?Toast$/i.test(calleeName)
        ) {
          for (const arg of node.arguments) {
            walk(arg, node, inJsxExpr, uiAttrName, true);
          }
          return;
        }
      }

      if (node.type === 'StringLiteral' && (inJsxExpr || uiAttrName || inMsg || isUtilOrHook)) {
        const isComparison = parent?.type === 'BinaryExpression';
        const isPropKey = parent?.type === 'ObjectProperty' && parent.key === node;
        const isImport = parent?.type === 'ImportDeclaration';
        const propName = parent?.type === 'ObjectProperty' && parent.key?.type === 'Identifier' ? parent.key.name : '';
        const isTechnicalField = [
          'variant', 'type', 'icon', 'tone', 'instrumentChoisi', 'status', 'statut',
          'id', 'key', 'color', 'bg', 'border', 'className', 'collection', 'path',
          'url', 'targetUrl', 'priority', 'mode', 'appLabel', 'labelKey'
        ].includes(propName);
        if (!isComparison && !isPropKey && !isImport && !isTechnicalField && !isTranslationFallbackNode(node, parent)) {
          if (looksLikeHardcodedFrenchUiText(node.value)) {
            const ctx = uiAttrName ? `attr:${uiAttrName}` : inMsg ? 'confirm/toast' : isUtilOrHook ? 'hook/util' : 'JSXExpr';
            findings.push(`${relPath}:${node.loc?.start.line} [${ctx}] "${node.value}"`);
          }
        }
        return;
      }

      if (node.type === 'TemplateLiteral' && (inJsxExpr || uiAttrName || inMsg || isUtilOrHook)) {
        for (const q of node.quasis) {
          if (looksLikeHardcodedFrenchUiText(q.value.cooked)) {
            const ctx = uiAttrName ? `attr:${uiAttrName}` : inMsg ? 'confirm/toast' : isUtilOrHook ? 'hook/util' : 'JSXTemplate';
            findings.push(`${relPath}:${q.loc?.start.line} [${ctx}] \`${q.value.cooked.trim()}\``);
          }
        }
        for (const expr of node.expressions) {
          walk(expr, node, inJsxExpr, uiAttrName, inMsg);
        }
        return;
      }

      if (node.type === 'JSXExpressionContainer') {
        walk(node.expression, node, true, uiAttrName, inMsg);
        return;
      }

      for (const key of Object.keys(node)) {
        if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra') continue;
        const child = node[key];
        if (Array.isArray(child)) {
          child.forEach((c) => walk(c, node, inJsxExpr, uiAttrName, inMsg));
        } else if (child && typeof child.type === 'string') {
          walk(child, node, inJsxExpr, uiAttrName, inMsg);
        }
      }
    };

    walk(ast, null, false, null, false);
  }

  assert.equal(
    findings.length,
    0,
    `Chaînes françaises visibles codées en dur détectées (${findings.length}) :\n  - ${findings.slice(0, 40).join('\n  - ')}`
  );
});

// 2. Zéro locale 'fr-FR' figée sans bascule 'pt-BR'
check("Formatage dates/heures : 0 locale 'fr-FR' codée en dur sans bascule 'pt-BR'", () => {
  const hardcodedFr = [];

  for (const relPath of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });

    const walk = (node, parent) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'StringLiteral' && node.value === 'fr-FR') {
        const inPtBrTernary =
          parent?.type === 'ConditionalExpression' &&
          ((parent.consequent.type === 'StringLiteral' && parent.consequent.value === 'pt-BR') ||
            (parent.alternate.type === 'StringLiteral' && parent.alternate.value === 'pt-BR'));
        if (!inPtBrTernary) {
          hardcodedFr.push(`${relPath}:${node.loc?.start.line}`);
        }
      }
      for (const key of Object.keys(node)) {
        if (key === 'loc' || key === 'start' || key === 'end') continue;
        const child = node[key];
        if (Array.isArray(child)) child.forEach((c) => walk(c, node));
        else if (child && typeof child.type === 'string') walk(child, node);
      }
    };

    walk(ast, null);
  }

  assert.equal(
    hardcodedFr.length,
    0,
    `Locales 'fr-FR' codées en dur sans bascule 'pt-BR' :\n  - ${hardcodedFr.join('\n  - ')}`
  );
});

// 3. Zéro alert( / window.alert( / window.confirm( natif
check('Zéro dialogue natif : 0 alert( / window.alert( et 0 window.confirm( sur tout le pôle Agenda', () => {
  const nativeCalls = [];

  for (const relPath of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });

    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'CallExpression') {
        if (node.callee?.type === 'Identifier' && node.callee.name === 'alert') {
          nativeCalls.push(`${relPath}:${node.loc?.start.line} alert()`);
        }
        if (
          node.callee?.type === 'MemberExpression' &&
          node.callee.object?.name === 'window' &&
          (node.callee.property?.name === 'alert' || node.callee.property?.name === 'confirm')
        ) {
          nativeCalls.push(`${relPath}:${node.loc?.start.line} window.${node.callee.property.name}()`);
        }
      }
      for (const key of Object.keys(node)) {
        if (key === 'loc' || key === 'start' || key === 'end') continue;
        const child = node[key];
        if (Array.isArray(child)) child.forEach(walk);
        else if (child && typeof child.type === 'string') walk(child);
      }
    };

    walk(ast);
  }

  assert.equal(nativeCalls.length, 0, `Appels natifs interdits :\n  - ${nativeCalls.join('\n  - ')}`);
});

// 4. Étanchéité SaaS ('samambaia') & Règle 0 + Devises dynamiques (0 '€' figé)
check("Étanchéité SaaS, Règle 0 & Devises dynamiques : 0 'samambaia', 0 violation Règle 0, 0 '€' figé", () => {
  const samambaiaHits = [];
  const rule0Hits = [];
  const euroHits = [];
  const rule0CodeRegex = /(?:O'Girador|'Orquestrad|'Organizad|Organisad|Organizad[Oó]|Orquestrad[Oó]|Sequenciad[Oó]|Mostrad[Oó]|Séquenç|Chéquenç)/;
  const rule0UiTextRegex = /(?:O'Girador|'Orquestrad|'Organizad|Organisad|Organizad[Oó]|Orquestrad[Oó]|Sequenciad[Oó]|Mostrad[Oó]|\bDancador\b|Séquenç|Chéquenç|\bBateria\b)/;
  const currencyCheckedFiles = [
    'src/components/event-details/commissions/CommissionBudgetSection.jsx',
    'src/components/event-details/commissions/commissionUtils.js',
    'src/components/event-details/CarpoolAdminRefundPanel.jsx',
    'src/components/event-details/EventBudgetSection.jsx',
    'src/components/event-details/EventBudgetEditor.jsx'
  ];

  for (const relPath of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    if (/samambaia/i.test(src)) {
      samambaiaHits.push(relPath);
    }
    // Vérifier Règle 0 hors commentaires de code (et sans faux positifs sur identifiants JS ASCII launchDancador)
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
    if (rule0CodeRegex.test(codeOnly)) {
      rule0Hits.push(relPath);
    }
    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });
    const walkRule0 = (n) => {
      if (!n || typeof n !== 'object') return;
      if (n.type === 'JSXText' && rule0UiTextRegex.test(n.value)) {
        rule0Hits.push(`${relPath}:${n.loc?.start.line} [JSXText]`);
      }
      if (n.type === 'StringLiteral' && rule0UiTextRegex.test(n.value)) {
        // Exclure URLs / chemins d'import ASCII (ex: dancadorLauncher, https://dancador...)
        if (!/^(?:https?:\/\/|\.|\/)/.test(n.value) && !/samba|batucada|capoeira/i.test(n.value)) {
          rule0Hits.push(`${relPath}:${n.loc?.start.line} [str:${n.value.slice(0, 40)}]`);
        }
      }
      for (const k of Object.keys(n)) {
        if (k === 'loc' || k === 'start' || k === 'end') continue;
        const c = n[k];
        if (Array.isArray(c)) c.forEach(walkRule0);
        else if (c && typeof c.type === 'string') walkRule0(c);
      }
    };
    walkRule0(ast);
    if (currencyCheckedFiles.includes(relPath) && /€/.test(codeOnly)) {
      euroHits.push(relPath);
    }
  }

  assert.equal(samambaiaHits.length, 0, `Adhérences 'samambaia' détectées : ${samambaiaHits.join(', ')}`);
  assert.equal(rule0Hits.length, 0, `Violations Règle 0 détectées : ${rule0Hits.join(', ')}`);
  assert.equal(euroHits.length, 0, `Symbole '€' codé en dur au lieu de la devise dynamique : ${euroHits.join(', ')}`);
});

// 5. Invariance Firestore (Commissions, Covoiturage, Roadbook)
check('Invariance Firestore : statuts commissions, covoiturage et formats roadbook strictement intacts', () => {
  const commUtils = fs.readFileSync(path.join(ROOT, 'src/components/event-details/commissions/commissionUtils.js'), 'utf8');
  const matSection = fs.readFileSync(path.join(ROOT, 'src/components/event-details/commissions/CommissionMaterielSection.jsx'), 'utf8');
  const rbForm = fs.readFileSync(path.join(ROOT, 'src/components/event-details/EventRoadbookFormSection.jsx'), 'utf8');

  assert.match(commUtils, /en_etude/);
  assert.match(commUtils, /en_attente/);
  assert.match(commUtils, /valide/);
  assert.match(commUtils, /rejete/);
  assert.match(commUtils, /a_faire/);
  assert.match(commUtils, /en_cours/);
  assert.match(commUtils, /fait/);
  assert.match(matSection, /a_trouver/);
  assert.match(matSection, /reserve/);
  assert.match(matSection, /au_local/);
  assert.match(rbForm, /value="scene"/);
  assert.match(rbForm, /value="deambulation"/);
  assert.match(rbForm, /value="mixte"/);
});

// 6. Résolution 100 % des clés statiques t(...)/tr(...) + Parité 1:1 fr.js <-> pt.js
check('Résolution i18n & Parité 1:1 : 100 % des clés statiques Agenda résolues dans fr.js et pt.js, 0 valeur vide', () => {
  const missing = [];
  const referenced = new Set();

  for (const relPath of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });

    const recordKey = (keyStr, line) => {
      referenced.add(keyStr);
      const inFr = getDictPath(fr, keyStr) !== undefined;
      const inPt = getDictPath(pt, keyStr) !== undefined;
      if (!inFr || !inPt) {
        missing.push(`${relPath}:${line} -> "${keyStr}" (fr:${inFr}, pt:${inPt})`);
      }
    };

    const walk = (node) => {
      if (!node || typeof node !== 'object') return;
      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'Identifier' &&
        ['t', 'tr', 'translate', 'emitToast'].includes(node.callee.name) &&
        node.arguments.length >= 1
      ) {
        const arg0 = node.arguments[0];
        if (arg0.type === 'StringLiteral' && arg0.value.includes('.')) {
          recordKey(arg0.value, arg0.loc?.start.line);
        } else if (arg0.type === 'ConditionalExpression') {
          if (arg0.consequent.type === 'StringLiteral' && arg0.consequent.value.includes('.')) {
            recordKey(arg0.consequent.value, arg0.consequent.loc?.start.line);
          }
          if (arg0.alternate.type === 'StringLiteral' && arg0.alternate.value.includes('.')) {
            recordKey(arg0.alternate.value, arg0.alternate.loc?.start.line);
          }
        }
      }
      // Vérifier également les propriétés labelKey et tables de clés (ex: STATUS_ARBITRAGE_KEYS)
      if (
        node.type === 'ObjectProperty' &&
        node.value?.type === 'StringLiteral' &&
        (
          (node.key?.type === 'Identifier' && node.key.name === 'labelKey') ||
          /^event(?:Commissions|Carpool|Roadbook|AgendaExtra|Details|Rsvp|Report|Emargement|Workshop)Ui\.[a-zA-Z0-9_]+$/.test(node.value.value)
        )
      ) {
        recordKey(node.value.value, node.value.loc?.start.line);
      }
      for (const key of Object.keys(node)) {
        if (key === 'loc' || key === 'start' || key === 'end') continue;
        const child = node[key];
        if (Array.isArray(child)) child.forEach(walk);
        else if (child && typeof child.type === 'string') walk(child);
      }
    };

    walk(ast);
  }

  assert.ok(referenced.size > 600, `Nombre de clés référencées trop faible (${referenced.size})`);
  assert.equal(missing.length, 0, `Clés manquantes dans fr.js / pt.js :\n  - ${missing.join('\n  - ')}`);

  const frLeaves = flattenLeaves(fr);
  const ptLeaves = flattenLeaves(pt);
  const onlyInFr = [...frLeaves.keys()].filter((k) => !ptLeaves.has(k));
  const onlyInPt = [...ptLeaves.keys()].filter((k) => !frLeaves.has(k));
  assert.equal(onlyInFr.length, 0, `Clés absentes de pt.js : ${onlyInFr.slice(0, 15).join(', ')}`);
  assert.equal(onlyInPt.length, 0, `Clés absentes de fr.js : ${onlyInPt.slice(0, 15).join(', ')}`);
  assert.equal(frLeaves.size, ptLeaves.size, 'Parité globale FR <-> PT-BR rompue');

  const c2Prefixes = ['eventCommissionsUi.', 'eventCarpoolUi.', 'eventRoadbookUi.', 'eventAgendaExtraUi.'];
  const emptyValues = [];
  const rule0DictErrors = [];
  const forbiddenDictRegex = /(?:O'Girador|'Orquestrad|'Organizad|Organisad|Organizad[Oó]|Orquestrad[Oó]|Sequenciad[Oó]|Mostrad[Oó]|Dancador|Séquenç|Chéquenç|\bBateria\b|\bIA\b|Intelligence Artificielle|Inteligência Artificial)/;

  for (const [lang, map] of [['fr', frLeaves], ['pt', ptLeaves]]) {
    for (const [k, v] of map.entries()) {
      if (!c2Prefixes.some((p) => k.startsWith(p))) continue;
      if (typeof v !== 'string' || v.trim().length === 0) {
        emptyValues.push(`${lang}:${k}`);
      } else if (forbiddenDictRegex.test(v)) {
        rule0DictErrors.push(`${lang}:${k} = "${v}"`);
      }
    }
  }

  assert.equal(emptyValues.length, 0, `Valeurs vides détectées : ${emptyValues.join(', ')}`);
  assert.equal(rule0DictErrors.length, 0, `Violations Règle 0 / lexique dans dictionnaires :\n  - ${rule0DictErrors.join('\n  - ')}`);
  console.log(`     (${referenced.size} clés statiques résolues • Parité globale : ${frLeaves.size} FR === ${ptLeaves.size} PT-BR)`);
});

console.log(`\n🎉 Lot 5.4-C2 — Certification Finale Agenda : ${passed}/${passed} contrôles réussis sur ${SCOPE_FILES.length} fichiers !`);
