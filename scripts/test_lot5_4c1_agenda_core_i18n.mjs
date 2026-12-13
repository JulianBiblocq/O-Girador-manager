/**
 * Suite de tests de validation — Lot 5.4-C1 :
 * Internationalisation FR | PT-BR intégrale du noyau Agenda, EventDetails, RSVP,
 * Compte-Rendu, Émargement, Programme d'atelier/répertoire, Médias, QR, Commentaires et Onglets.
 *
 * Vérifications automatisées :
 * 1. Scan AST sur tout le périmètre 5.4-C1 :
 *    - 0 chaîne visible en français codée en dur hors t(...)/tr(...) dans le JSX,
 *      les attributs UI (placeholder, title, aria-label, alt), confirm({...}) et toasts ;
 *    - 0 locale 'fr-FR' codée en dur sans bascule dynamique pt-BR ;
 *    - 0 clé t(...)/tr(...) manquante dans src/locales/fr.js ou src/locales/pt.js.
 * 2. Invariance métier Firestore :
 *    - préservation intacte des identifiants et statuts persistés ('present', 'absent',
 *      'confirme', 'annule', 'sondage', 'reunion', 'en_attente', 'brouillon', etc.).
 * 3. Parité stricte 1:1 entre src/locales/fr.js et src/locales/pt.js :
 *    - même nombre exact de clés feuilles, aucune valeur vide, 0 violation Règle 0.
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

/** Périmètre exact du Lot 5.4-C1 (hors 5.4-C2 : commissions, carpool, roadbook). */
const SCOPE_FILES = [
  'src/components/WidgetAgenda.jsx',
  'src/components/EventDetails.jsx',
  ...listFilesRecursive('src/components/agenda'),
  'src/components/event-details/EventEditForm.jsx',
  'src/components/event-details/EventReportSection.jsx',
  'src/components/event-details/EventReportVoteSection.jsx',
  'src/components/event-details/EventReportVotersDetails.jsx',
  'src/components/event-details/ReportValidatorsSelector.jsx',
  'src/components/event-details/EventRSVPSection.jsx',
  'src/components/event-details/EventRsvpAdminForms.jsx',
  'src/components/event-details/EventRsvpSetlistStrip.jsx',
  'src/components/event-details/EventRsvpTransportBlock.jsx',
  'src/components/event-details/EventTransportSelector.jsx',
  'src/components/event-details/RSVPAccordionSection.jsx',
  'src/components/event-details/EventEmargementSection.jsx',
  'src/components/event-details/EventEmargementFooter.jsx',
  'src/components/event-details/EventEmargementToolbar.jsx',
  'src/components/event-details/EventWorkshopProgram.jsx',
  'src/components/event-details/WorkshopAttendanceBreakdownBar.jsx',
  'src/components/event-details/WorkshopPendingReconfirmBanner.jsx',
  'src/components/event-details/WorkshopSanctuaryMestreCard.jsx',
  'src/components/event-details/WorkshopValidationModal.jsx',
  'src/components/event-details/EventCoverImageEditor.jsx',
  'src/components/event-details/EventPublicQrCodeModal.jsx',
  'src/components/event-details/EventMediaQrCodeModal.jsx',
  'src/components/event-details/EventQrCodeActionsFooter.jsx',
  'src/components/event-details/EventMediaCaptureSection.jsx',
  'src/components/event-details/EventCommentsSection.jsx',
  'src/components/event-details/EventBudgetEditor.jsx',
  'src/components/event-details/EventBudgetSection.jsx',
  'src/components/event-details/EventLogisticsKitsSelector.jsx',
  'src/components/event-details/EventWardrobeSummaryCard.jsx',
  'src/components/event-details/EventTabsNav.jsx',
  'src/components/event-details/EventPollSection.jsx',
  'src/components/event-details/EventPollOptionCard.jsx',
  'src/components/event-details/PollPupitreDispatchActions.jsx',
  'src/components/event-details/PollPupitreDispatchPanel.jsx',
  'src/components/event-details/PollPupitreHeaderCell.jsx',
  'src/components/event-details/PollPupitreMatrixCell.jsx',
  ...listFilesRecursive('src/components/event-details/tabs')
].filter((rel) => fs.existsSync(path.join(ROOT, rel)));

const UI_ATTRS = new Set(['placeholder', 'title', 'aria-label', 'alt']);
const FRENCH_TEXT_ALLOWLIST = new Set([
  'Mostrador',
  'Framaspace',
  'YouTube',
  'Google',
  'iCal',
  'PDF',
  'PNG',
  'CSV',
  'GPS',
  'CA',
  'ON',
  'OFF',
  'QR',
  'QR Code',
  'Roadbook',
  'Brevo',
  'Varal',
  'O Girador',
  'Organizador',
  'Orquestrador',
  'Sequenciador',
  'Cantador',
  'Dançador',
  'Afinador',
  'Mestre',
  'WhatsApp',
  'OK',
  'BPM',
  '€',
  'km',
  'h',
  'min',
  'x',
  '×',
  '—',
  '•',
  '·',
  '/',
  ':',
  '?',
  '!',
  '+',
  '-',
  '(',
  ')',
  '100%',
  'A4'
]);

/** Détermine si une chaîne ressemble à du texte UI français visible (et non à un symbole, sigle ou identifiant technique). */
function looksLikeHardcodedFrenchUiText(raw) {
  const text = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!text) return false;
  if (FRENCH_TEXT_ALLOWLIST.has(text)) return false;
  // Retirer emojis, chiffres, ponctuation, unités courtes
  const alphaOnly = text.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ']/g, ' ').replace(/\s+/g, ' ').trim();
  if (alphaOnly.length < 3) return false;
  if (FRENCH_TEXT_ALLOWLIST.has(alphaOnly)) return false;
  // Ignorer les balises BCP-47 (ex: pt-BR, fr-FR) et classes CSS Tailwind (bg-..., text-..., border-...)
  if (/^[a-z]{2}-[A-Z]{2}$/.test(text)) return false;
  if (/\b(?:bg-|text-|border-|hover:|dark:|flex-|grid-|rounded-|shadow-|px-|py-)/.test(text)) return false;
  // Ignorer les URLs, classes CSS, identifiants camelCase/snake_case ou clés i18n
  if (/^(https?:\/\/|mailto:|tel:|#|\.)/.test(text)) return false;
  if (/^[a-z0-9_.-]+$/.test(text) && (text.includes('.') || text.includes('_') || text.includes('-'))) return false;
  // Signaux forts de français visible : accents français, apostrophe élidée, plusieurs mots ou mots FR courants
  if (/[àâäéèêëîïôöùûüçœæÀÂÄÉÈÊËÎÏÔÖÙÛÜÇŒÆ]/.test(text)) return true;
  if (/\b(?:d'|l'|n'|s'|c'|j'|qu'|aujourd)/i.test(text)) return true;
  if (/\s+/.test(alphaOnly)) {
    // Exclure marques/acronyms purs (ex: "QR Code", "Google Maps", "🍏 Apple / Outlook (.ics)")
    if (/^(?:QR Code|Google Maps|Apple|Outlook|iCal|ics|Framaspace|YouTube|WhatsApp|OpenStreetMap|PDF|CSV|PNG|A4|ON|OFF|CA|GPS|UTC|OK|km|min|BPM|Varal|Mostrador|Organizador|Orquestrador|Sequenciador|Cantador|Dançador|Afinador|O Girador|\s|\/|-|\.)+$/i.test(alphaOnly)) {
      return false;
    }
    return true;
  }
  // Un seul mot d'au moins 4 lettres commençant par une majuscule (hors marques autorisées)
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

/** Aplatit un dictionnaire de traductions en Map<cheminFeuille, valeur>. */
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

/** Vérifie si un noeud AST est le second argument de secours d'un appel t(...) / tr(...) : `t('clé') || 'Repli'`. */
function isTranslationFallbackNode(node, parent) {
  if (!parent) return false;
  if (parent.type === 'LogicalExpression' && parent.operator === '||' && parent.right === node) {
    const left = parent.left;
    if (left?.type === 'CallExpression' && left.callee?.type === 'Identifier' && (left.callee.name === 't' || left.callee.name === 'tr')) {
      return true;
    }
  }
  if (parent.type === 'CallExpression' && parent.callee?.type === 'Identifier' && (parent.callee.name === 't' || parent.callee.name === 'tr')) {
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

console.log('🧪 Lot 5.4-C1 — Audit AST i18n FR | PT-BR (Agenda, EventDetails, RSVP, CR, Émargement, Programme & Onglets)\n');
console.log(`   Fichiers analysés dans le périmètre 5.4-C1 : ${SCOPE_FILES.length}\n`);

// 1. Scan AST : 0 chaîne visible en français codée en dur hors t(...)/tr(...)
check('Scan AST 5.4-C1 : 0 chaîne française visible codée en dur (JSX, attributs UI, confirm, toasts)', () => {
  const findings = [];

  for (const relPath of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });

    const walk = (node, parent, inJsxExpr = false, uiAttrName = null, inConfirmOrToast = false) => {
      if (!node || typeof node !== 'object') return;

      // 1.0 Ignorer les balises <style> (CSS embarqué @media print)
      if (node.type === 'JSXElement' && node.openingElement?.name?.name === 'style') {
        return;
      }

      // 1a. Texte brut JSXText
      if (node.type === 'JSXText') {
        if (looksLikeHardcodedFrenchUiText(node.value)) {
          findings.push(`${relPath}:${node.loc?.start.line} [JSXText] "${node.value.replace(/\s+/g, ' ').trim()}"`);
        }
        return;
      }

      // 1b. Attributs UI (placeholder, title, aria-label, alt)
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

      // 1c. Ne pas descendre dans les appels t(...) / tr(...) / translate(...) (clés déjà vérifiées en check 3)
      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'Identifier' &&
        (node.callee.name === 't' || node.callee.name === 'tr' || node.callee.name === 'translate')
      ) {
        return;
      }

      // 1d. Appels confirm({...}) ou showToast(...) / toast(...) / setFeedback(...) / setError(...) / alert(...)
      if (node.type === 'CallExpression') {
        const calleeName =
          node.callee?.type === 'Identifier'
            ? node.callee.name
            : node.callee?.type === 'MemberExpression' && node.callee.property?.type === 'Identifier'
              ? node.callee.property.name
              : '';
        if (['confirm', 'showToast', 'toast', 'addToast', 'notify', 'alert'].includes(calleeName)) {
          for (const arg of node.arguments) {
            walk(arg, node, inJsxExpr, uiAttrName, true);
          }
          return;
        }
        if (calleeName === 'confirm' || /^(show|display)?Toast$/i.test(calleeName)) {
          for (const arg of node.arguments) walk(arg, node, inJsxExpr, uiAttrName, true);
          return;
        }
      }

      // 1e. Chaînes littérales dans JSXExpressionContainer, attributs UI ou confirm/toast
      if (node.type === 'StringLiteral' && (inJsxExpr || uiAttrName || inConfirmOrToast)) {
        // Ignorer comparaisons binaires (ex: status === 'confirme') et objets clés de style/attributs
        const isComparison = parent?.type === 'BinaryExpression';
        const isPropKey = parent?.type === 'ObjectProperty' && parent.key === node;
        const isAllowedConfirmKey =
          inConfirmOrToast &&
          parent?.type === 'ObjectProperty' &&
          parent.key?.type === 'Identifier' &&
          ['variant', 'type', 'icon', 'tone'].includes(parent.key.name);
        const isTechnicalPayloadField =
          parent?.type === 'ObjectProperty' &&
          parent.key?.type === 'Identifier' &&
          ['instrumentChoisi', 'status', 'type', 'statut'].includes(parent.key.name);
        if (!isComparison && !isPropKey && !isAllowedConfirmKey && !isTechnicalPayloadField && !isTranslationFallbackNode(node, parent)) {
          if (looksLikeHardcodedFrenchUiText(node.value)) {
            const ctx = uiAttrName ? `attr:${uiAttrName}` : inConfirmOrToast ? 'confirm/toast' : 'JSXExpr';
            findings.push(`${relPath}:${node.loc?.start.line} [${ctx}] "${node.value}"`);
          }
        }
        return;
      }

      // 1f. Template literals dans JSXExpressionContainer, attributs UI ou confirm/toast
      if (node.type === 'TemplateLiteral' && (inJsxExpr || uiAttrName || inConfirmOrToast)) {
        for (const q of node.quasis) {
          if (looksLikeHardcodedFrenchUiText(q.value.cooked)) {
            const ctx = uiAttrName ? `attr:${uiAttrName}` : inConfirmOrToast ? 'confirm/toast' : 'JSXTemplate';
            findings.push(`${relPath}:${q.loc?.start.line} [${ctx}] \`${q.value.cooked.trim()}\``);
          }
        }
        for (const expr of node.expressions) {
          walk(expr, node, inJsxExpr, uiAttrName, inConfirmOrToast);
        }
        return;
      }

      // 1g. JSXExpressionContainer active le contexte JSXExpression
      if (node.type === 'JSXExpressionContainer') {
        walk(node.expression, node, true, uiAttrName, inConfirmOrToast);
        return;
      }

      for (const key of Object.keys(node)) {
        if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra') continue;
        const child = node[key];
        if (Array.isArray(child)) {
          child.forEach((c) => walk(c, node, inJsxExpr, uiAttrName, inConfirmOrToast));
        } else if (child && typeof child.type === 'string') {
          walk(child, node, inJsxExpr, uiAttrName, inConfirmOrToast);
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

// 2. Scan AST : 0 locale 'fr-FR' codée en dur sans bascule dynamique pt-BR
check("Formatage dates/heures : 0 locale 'fr-FR' codée en dur sans bascule 'pt-BR'", () => {
  const hardcodedFr = [];

  for (const relPath of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    const ast = parse(src, { sourceType: 'module', plugins: ['jsx'] });

    const walk = (node, parent) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'StringLiteral' && node.value === 'fr-FR') {
        // Autorisé uniquement dans une expression ternaire basculant avec 'pt-BR'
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

// 3. Résolution de toutes les clés t(...)/tr(...) du périmètre dans fr.js et pt.js
check('Résolution i18n : 100 % des clés t(...)/tr(...) du périmètre 5.4-C1 existent dans fr.js et pt.js', () => {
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
        (node.callee.name === 't' || node.callee.name === 'tr' || node.callee.name === 'translate') &&
        node.arguments.length >= 1
      ) {
        const arg0 = node.arguments[0];
        if (arg0.type === 'StringLiteral') recordKey(arg0.value, arg0.loc?.start.line);
        else if (arg0.type === 'ConditionalExpression') {
          if (arg0.consequent.type === 'StringLiteral') recordKey(arg0.consequent.value, arg0.consequent.loc?.start.line);
          if (arg0.alternate.type === 'StringLiteral') recordKey(arg0.alternate.value, arg0.alternate.loc?.start.line);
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

  // Vérifier également les 21 clés dynamiques de tampons et spécialités d'atelier
  const dynamicKeys = [
    ...['auto', 'apito', 'alfaia', 'caixa', 'gongue', 'agbe', 'danse', 'prestation', 'stage', 'reunion', 'lutherie'].map(
      (id) => `agendaUi.stampOption_${id}`
    ),
    ...['fabrication', 'couture', 'chant', 'rythme', 'general'].flatMap((id) => [
      `agendaUi.workshopSpec_${id}_label`,
      `agendaUi.workshopSpec_${id}_desc`
    ])
  ];
  for (const dk of dynamicKeys) {
    if (getDictPath(fr, dk) === undefined || getDictPath(pt, dk) === undefined) {
      missing.push(`dynamic -> "${dk}"`);
    }
  }

  assert.ok(referenced.size > 400, `Nombre de clés référencées anormalement faible (${referenced.size})`);
  assert.equal(missing.length, 0, `Clés manquantes dans fr.js / pt.js :\n  - ${missing.join('\n  - ')}`);
});

// 4. Invariance métier Firestore : statuts, types et clés techniques strictement préservés
check('Invariance métier Firestore : valeurs techniques (present, absent, confirme, annule, sondage, reunion, etc.) intactes', () => {
  const widgetSrc = fs.readFileSync(path.join(ROOT, 'src/components/WidgetAgenda.jsx'), 'utf8');
  const detailsSrc = fs.readFileSync(path.join(ROOT, 'src/components/EventDetails.jsx'), 'utf8');
  const rsvpSrc = fs.readFileSync(path.join(ROOT, 'src/components/event-details/EventRSVPSection.jsx'), 'utf8');
  const reportSrc = fs.readFileSync(path.join(ROOT, 'src/components/event-details/EventReportSection.jsx'), 'utf8');
  const fieldsSrc = fs.readFileSync(path.join(ROOT, 'src/components/agenda/EventFormFields.jsx'), 'utf8');

  assert.match(rsvpSrc, /['"]present['"]/);
  assert.match(rsvpSrc, /['"]absent['"]/);
  assert.match(rsvpSrc, /['"]confirm['"]/);
  assert.match(rsvpSrc, /['"]en_attente_tardive['"]/);
  assert.match(rsvpSrc, /['"]pending_reconfirm['"]/);
  assert.match(detailsSrc, /['"]confirme['"]/);
  assert.match(detailsSrc, /['"]annule['"]/);
  assert.match(detailsSrc, /['"]sondage['"]/);
  assert.match(detailsSrc, /['"]reunion['"]/);
  assert.match(widgetSrc, /['"]prestation['"]/);
  assert.match(widgetSrc, /['"]repetition['"]/);
  assert.match(fieldsSrc, /['"]atelier['"]/);
  assert.match(fieldsSrc, /['"]stage['"]/);
  assert.match(reportSrc, /['"]brouillon['"]/);
  assert.match(reportSrc, /['"]en_relecture['"]|['"]valide['"]/);
});

// 5. Parité stricte 1:1 FR <-> PT-BR, aucune valeur vide, 0 violation Règle 0
check('Parité stricte 1:1 FR <-> PT-BR, 0 valeur vide et 0 violation Règle 0 sur les nouveaux espaces de noms', () => {
  const frLeaves = flattenLeaves(fr);
  const ptLeaves = flattenLeaves(pt);

  const onlyInFr = [...frLeaves.keys()].filter((k) => !ptLeaves.has(k));
  const onlyInPt = [...ptLeaves.keys()].filter((k) => !frLeaves.has(k));
  assert.equal(onlyInFr.length, 0, `Clés absentes de pt.js : ${onlyInFr.slice(0, 15).join(', ')}`);
  assert.equal(onlyInPt.length, 0, `Clés absentes de fr.js : ${onlyInPt.slice(0, 15).join(', ')}`);
  assert.equal(frLeaves.size, ptLeaves.size, 'Nombre total de clés feuilles différent entre fr.js et pt.js');

  const newPrefixes = [
    'agendaUi.',
    'eventDetailsUi.',
    'eventEmargementUi.',
    'eventReportUi.',
    'eventRsvpUi.',
    'eventWorkshopUi.'
  ];
  const emptyValues = [];
  const rule0Errors = [];
  const forbiddenRegex = /(?:'Or|Organisad|Organizad[Oó]|Orquestrad[Oó]|Sequenciad[Oó]|Mostrad[Oó]|Dancador|Séquenç|Chéquenç|\bBateria\b|\bIA\b|Intelligence Artificielle|Inteligência Artificial)/;

  for (const [lang, map] of [['fr', frLeaves], ['pt', ptLeaves]]) {
    for (const [k, v] of map.entries()) {
      if (!newPrefixes.some((p) => k.startsWith(p))) continue;
      if (typeof v !== 'string' || v.trim().length === 0) {
        emptyValues.push(`${lang}:${k}`);
      } else if (forbiddenRegex.test(v)) {
        rule0Errors.push(`${lang}:${k} = "${v}"`);
      }
    }
  }

  assert.equal(emptyValues.length, 0, `Valeurs vides détectées : ${emptyValues.join(', ')}`);
  assert.equal(rule0Errors.length, 0, `Violations Règle 0 / lexique détectées :\n  - ${rule0Errors.join('\n  - ')}`);
  console.log(`     (Parité globale confirmée : ${frLeaves.size} clés feuilles FR === ${ptLeaves.size} clés feuilles PT-BR)`);
});

console.log(`\n🎉 Lot 5.4-C1 : ${passed}/${passed} contrôles réussis !`);
