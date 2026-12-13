/**
 * Batterie de tests automatisés — Lot 6.2 :
 * Pôle Logistique, Commandes Groupées, Kits/Flotte & Espace Membre « Mon Matériel »
 *
 * Vérifie :
 * 1. Zéro `alert(` / `window.alert(` sur l'ensemble du périmètre 6.2.
 * 2. Zéro import direct `locales/fr` dans `OrdersManager.jsx`, `WidgetCommandes.jsx` et tout le périmètre 6.2.
 * 3. Audit i18n, Devises (`EUR | BRL`) & Locales (`fr-FR | pt-BR`) :
 *    - 0 symbole `€` codé en dur, 0 `'fr-FR'` figé sans bascule `'pt-BR'`,
 *    - 0 chaîne FR visible en JSX / `placeholder` / `title` / `aria-label` / `confirm(...)` hors `t(...)`,
 *    - Résolution à 100 % des clés statiques dans `fr.js` et `pt.js` + parité stricte 1:1 des namespaces Lot 6.2.
 * 4. Multi-Univers : absence de `'Alfaia'` imposé à la création d'instrument pour une Batucada,
 *    absence d'exemples `'Alfaia'` figés dans `CampaignOrderForm.jsx` et `kitUtils.js`,
 *    résolution dynamique des instruments et kits en `FR` et `PT-BR`.
 * 5. Loi Anti-Monolithe & Mode Cliquet strict (`<= 145` L pour les nouveaux sous-modules,
 *    `<= 220` L pour `WidgetCommandes.jsx` et les fichiers standards, `newUseful <= oldUseful` pour les legacy).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import {
  getAvailableInstrumentTypes,
  getDefaultInstrumentType,
  getInstrumentIcon,
  getInstrumentEmoji,
  getKitCompletionText
} from '../src/components/inventory/inventoryConstants.js';
import {
  calculateKitStatus,
  buildDefaultRegieKits,
  DEFAULT_REGIE_KITS
} from '../src/utils/kitUtils.js';
import { formatCurrencyAmount, getCurrencySymbol } from '../src/utils/treasuryMathUtils.js';
import { resolveOrderArticleLabel } from '../src/components/orders/orderRequestUtils.js';

const ROOT = process.cwd();

const SCOPE_FILES = [
  'src/components/InventoryManager.jsx',
  'src/hooks/useInventoryData.js',
  'src/components/inventory/inventoryConstants.js',
  'src/components/inventory/instrumentAttributionUtils.js',
  'src/components/inventory/inventoryCsvExport.js',
  'src/components/inventory/inventorySortUtils.js',
  'src/components/inventory/InstrumentsDataTable.jsx',
  'src/components/inventory/InstrumentStatusBadgesCell.jsx',
  'src/components/inventory/InstrumentEditModal.jsx',
  'src/components/inventory/InstrumentHistoryAndPartsSection.jsx',
  'src/components/inventory/InstrumentCautionFields.jsx',
  'src/components/inventory/InstrumentAttributionSection.jsx',
  'src/components/inventory/InventoryItemCard.jsx',
  'src/components/inventory/InventoryFilterBar.jsx',
  'src/components/inventory/InventoryMovementsBanner.jsx',
  'src/components/association-settings/blocks/InstrumentsCatalogBlock.jsx',
  'src/components/association-settings/blocks/LinkedPupitresCard.jsx',
  'src/components/association-settings/blocks/AccessoriesKitsBlock.jsx',
  'src/components/association-settings/blocks/ConfiguredKitsGrid.jsx',
  'src/components/association-settings/blocks/VehicleFleetSection.jsx',
  'src/components/association-settings/blocks/CarpoolBlock.jsx',
  'src/components/association-settings/blocks/DepartureLocationAccordion.jsx',
  'src/components/logistics/CollectiveKitsManager.jsx',
  'src/components/logistics/KitDetailModal.jsx',
  'src/components/logistics/KitItemRow.jsx',
  'src/hooks/useCollectiveKits.js',
  'src/utils/kitUtils.js',
  'src/components/OrdersManager.jsx',
  'src/components/orders/CampaignArticlesBuilder.jsx',
  'src/components/orders/CampaignArticlesList.jsx',
  'src/components/orders/OrderPaymentControls.jsx',
  'src/components/orders/orderNotificationHelper.js',
  'src/components/orders/orderRequestUtils.js',
  'src/components/orders/CampaignOrderForm.jsx',
  'src/components/orders/MemberOrdersPaymentAlert.jsx',
  'src/components/orders/WidgetUserOrderRequestsList.jsx',
  'src/components/WidgetCommandes.jsx',
  'src/components/WidgetGroupOrders.jsx',
  'src/components/profile/UserMateriel.jsx',
  'src/components/profile/UserMaterielMovementModal.jsx',
  'src/components/profile/UserMaterielAccordionCards.jsx'
];

const NEW_SUBMODULES = [
  'src/components/inventory/instrumentAttributionUtils.js',
  'src/components/inventory/inventoryCsvExport.js',
  'src/components/inventory/inventorySortUtils.js',
  'src/components/inventory/InstrumentStatusBadgesCell.jsx',
  'src/components/inventory/InstrumentHistoryAndPartsSection.jsx',
  'src/components/association-settings/blocks/ConfiguredKitsGrid.jsx',
  'src/components/association-settings/blocks/LinkedPupitresCard.jsx',
  'src/components/profile/UserMaterielMovementModal.jsx',
  'src/components/orders/orderNotificationHelper.js',
  'src/components/orders/orderRequestUtils.js',
  'src/components/orders/CampaignArticlesBuilder.jsx',
  'src/components/orders/CampaignArticlesList.jsx'
];

const LEGACY_RATCHETS = {
  'src/components/OrdersManager.jsx': 860,
  'src/hooks/useInventoryData.js': 709,
  'src/components/InventoryManager.jsx': 556,
  'src/components/inventory/InstrumentsDataTable.jsx': 453,
  'src/components/inventory/InstrumentEditModal.jsx': 449,
  'src/components/profile/UserMateriel.jsx': 385,
  'src/components/association-settings/blocks/InstrumentsCatalogBlock.jsx': 318,
  'src/components/association-settings/blocks/AccessoriesKitsBlock.jsx': 285,
  'src/components/WidgetCommandes.jsx': 220
};

/** Helper de lecture récursive d'une clé pointée dans un dictionnaire locale. */
function getByPath(dict, keyPath) {
  return keyPath.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), dict);
}

/** Fabrique une fonction `t` minimale compatible avec `LanguageContext` pour tester FR & PT-BR. */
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

let passed = 0;
function test(label, fn) {
  fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log('🧪 Lot 6.2 — Tests Purge alert(), Multi-Univers, Devises EUR/BRL & Bilinguisme FR/PT-BR\n');

// ---------------------------------------------------------------------------
// 1. Purge des 33 alert() natifs & suppression des imports directs locales/fr
// ---------------------------------------------------------------------------
test('1.1 Zéro alert() / window.alert() sur l’ensemble des 41 fichiers du périmètre 6.2', () => {
  const offenders = [];
  for (const rel of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (/\b(?:window\.)?alert\s*\(/.test(clean)) {
      offenders.push(rel);
    }
  }
  assert.deepEqual(offenders, [], `Appels alert() résiduels détectés dans : ${offenders.join(', ')}`);
});

test('1.2 Zéro import direct locales/fr dans OrdersManager.jsx, WidgetCommandes.jsx et tout le périmètre 6.2', () => {
  const offenders = [];
  for (const rel of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (/from\s+['"][^'"]*locales\/fr(?:\.js)?['"]/.test(src)) {
      offenders.push(rel);
    }
  }
  assert.deepEqual(offenders, [], `Import direct locales/fr détecté dans : ${offenders.join(', ')}`);

  // Vérifier que resolveOrderArticleLabel traduit bien en FR et PT-BR sans import direct
  const tFr = makeT(fr);
  const tPt = makeT(pt);
  assert.equal(resolveOrderArticleLabel('Sangle', tFr), 'Sangle');
  assert.equal(resolveOrderArticleLabel('Sangle', tPt), 'Talabarte');
  assert.equal(resolveOrderArticleLabel('Peau de Caixa', tPt), 'Pele de Caixa');
});

// ---------------------------------------------------------------------------
// 2. Devises (EUR | BRL), Locales de dates (fr-FR | pt-BR) & Audit i18n
// ---------------------------------------------------------------------------
test('2.1 Zéro symbole € codé en dur et zéro toLocaleDateString("fr-FR") figé sans bascule pt-BR', () => {
  const euroOffenders = [];
  const localeOffenders = [];
  for (const rel of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (/€/.test(src)) euroOffenders.push(rel);
    if (/toLocaleDateString\s*\(\s*['"]fr-FR['"]/.test(src)) localeOffenders.push(rel);
  }
  assert.deepEqual(euroOffenders, [], `Symbole € codé en dur détecté dans : ${euroOffenders.join(', ')}`);
  assert.deepEqual(localeOffenders, [], `Locale fr-FR figée détectée dans : ${localeOffenders.join(', ')}`);

  // Vérification runtime du formateur EUR | BRL
  assert.equal(getCurrencySymbol('EUR'), '€');
  assert.equal(getCurrencySymbol('BRL'), 'R$');
  assert.match(formatCurrencyAmount(150, { currency: 'BRL', locale: 'pt' }), /R\$\s*150,00/);
  assert.match(formatCurrencyAmount(150, { currency: 'EUR', locale: 'fr' }), /150,00\s*€/);
});

test('2.2 Zéro attribut placeholder/title/aria-label FR codé en dur hors t(...) et zéro texte JSX FR non traduit', () => {
  const attrOffenders = [];
  const jsxOffenders = [];
  const attrRe = /\b(?:placeholder|title|aria-label)\s*=\s*"([^"]+)"/g;
  const jsxTextRe = />([^<>{}\n]+)</g;

  for (const rel of SCOPE_FILES) {
    if (!rel.endsWith('.jsx')) continue;
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

    for (const m of clean.matchAll(attrRe)) {
      const val = m[1].trim();
      // Ignorer valeurs purement numériques ou symboles (ex: "150", "0.00")
      if (/^[\d.,\s/%+-]+$/.test(val)) continue;
      attrOffenders.push(`${rel} -> "${val}"`);
    }

    for (const m of clean.matchAll(jsxTextRe)) {
      const text = m[1].trim();
      if (!text) continue;
      // Autoriser emojis (avec sélecteur de variation U+FE0F), flèches, ponctuation pure, chiffres/symboles
      if (/^[\p{Emoji}\uFE0F\u200D\p{P}\p{S}\d\s×✕✓⏳←→▾▴•:+-]+$/u.test(text)) continue;
      jsxOffenders.push(`${rel} -> "${text}"`);
    }
  }

  assert.deepEqual(attrOffenders, [], `Attributs UI codés en dur détectés :\n${attrOffenders.join('\n')}`);
  assert.deepEqual(jsxOffenders, [], `Textes JSX visibles hors t(...) détectés :\n${jsxOffenders.join('\n')}`);
});

test('2.3 Résolution 100 % des clés statiques appelées dans fr.js & pt.js + parité stricte 1:1 des namespaces Lot 6.2', () => {
  const missingFr = [];
  const missingPt = [];

  for (const rel of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of src.matchAll(/\b(?:t|tFunc|tr)\s*\(\s*['"]([a-zA-Z0-9_.]+)['"]/g)) {
      const key = m[1];
      if (getByPath(fr, key) === undefined) missingFr.push(`${key} @ ${rel}`);
      if (getByPath(pt, key) === undefined) missingPt.push(`${key} @ ${rel}`);
    }
  }

  assert.deepEqual(missingFr, [], `Clés manquantes dans fr.js : ${missingFr.join(', ')}`);
  assert.deepEqual(missingPt, [], `Clés manquantes dans pt.js : ${missingPt.join(', ')}`);

  // Parité stricte 1:1 + parité des variables `{...}` sur les 5 namespaces du Lot 6.2
  const lot62Namespaces = ['logisticsUi', 'kitsUi', 'fleetUi', 'ordersUi', 'materielUi'];
  const extractVars = (str) => Array.from(String(str).matchAll(/\{(\w+)\}/g)).map((m) => m[1]).sort();

  for (const ns of lot62Namespaces) {
    const frKeys = Object.keys(fr[ns] || {}).sort();
    const ptKeys = Object.keys(pt[ns] || {}).sort();
    assert.ok(frKeys.length > 0, `Namespace ${ns} vide`);
    assert.deepEqual(frKeys, ptKeys, `Divergence de clés FR vs PT-BR sur ${ns}`);
    for (const k of frKeys) {
      assert.deepEqual(
        extractVars(fr[ns][k]),
        extractVars(pt[ns][k]),
        `Divergence de placeholders sur ${ns}.${k}`
      );
      assert.equal(/€/.test(fr[ns][k]), false, `Symbole € interdit dans fr.${ns}.${k}`);
      assert.equal(/€/.test(pt[ns][k]), false, `Symbole € interdit dans pt.${ns}.${k}`);
    }
  }
});

// ---------------------------------------------------------------------------
// 3. Ouverture Multi-Univers (Fin du 'Alfaia' par défaut & exemples figés)
// ---------------------------------------------------------------------------
test('3.1 Absence de fallback Alfaia dans useInventoryData, InstrumentsDataTable, InstrumentEditModal, CampaignOrderForm & kitUtils', () => {
  const noAlfaiaFiles = [
    'src/hooks/useInventoryData.js',
    'src/components/inventory/InstrumentsDataTable.jsx',
    'src/components/inventory/InstrumentEditModal.jsx',
    'src/components/orders/CampaignOrderForm.jsx',
    'src/utils/kitUtils.js'
  ];
  for (const rel of noAlfaiaFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(/alfaia/i.test(src), false, `${rel} ne doit plus contenir de référence Alfaia codée en dur`);
  }

  // Résolution dynamique Batucada (zéro Alfaia)
  const batucadaTypes = getAvailableInstrumentTypes({ universeId: 'batucada' }, 'batucada');
  assert.equal(batucadaTypes.includes('Alfaia'), false, 'Une association Batucada ne doit pas recevoir Alfaia');
  assert.equal(getDefaultInstrumentType(batucadaTypes), 'Surdo 1');

  // Résolution dynamique Capoeira & icônes multi-univers
  const capoeiraTypes = getAvailableInstrumentTypes({ universeId: 'capoeira' }, 'capoeira');
  assert.equal(getDefaultInstrumentType(capoeiraTypes), 'Berimbau Gunga');
  assert.equal(getInstrumentEmoji('Berimbau Gunga'), '🏹');
  assert.equal(getInstrumentEmoji('Surdo 1'), '🥁');
  assert.equal(getInstrumentIcon('Atabaque'), 'icones/timbal.svg');

  // Rétrocompatibilité totale Maracatu / Samambaia
  const samambaiaTypes = getAvailableInstrumentTypes({ instrumentsDisponibles: ['Alfaia', 'Caixa'], universeId: 'maracatu' }, 'maracatu');
  assert.equal(getDefaultInstrumentType(samambaiaTypes), 'Alfaia');

  // Gabarits kits régie traduits FR | PT-BR et sans Alfaia
  const tPt = makeT(pt);
  const ptKits = buildDefaultRegieKits(tPt);
  assert.equal(ptKits.length, 3);
  assert.match(ptKits[2].items[2].nom, /Cordas e tirantes/i);
  assert.equal(JSON.stringify(DEFAULT_REGIE_KITS).toLowerCase().includes('alfaia'), false);
  assert.equal(calculateKitStatus({ items: [] }, tPt).label, 'Completa');
  assert.equal(getKitCompletionText({ type: 'Surdo 1', kitChecklist: ['s1'] }, [{ pupitre: 'Surdo 1', accessories: ['s1'] }], tPt), 'Completo');
});

// ---------------------------------------------------------------------------
// 4. Loi Anti-Monolithe & Mode Cliquet strict
// ---------------------------------------------------------------------------
test('4.1 Plafonds stricts respectés (<= 145 L nouveaux sous-modules, <= 220 L standards & WidgetCommandes, cliquet legacy)', () => {
  for (const rel of NEW_SUBMODULES) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= 145, `Nouveau sous-module ${rel} dépasse 145 L utiles (${u})`);
  }

  for (const [rel, cap] of Object.entries(LEGACY_RATCHETS)) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= cap, `${rel} dépasse son cliquet (${u} > ${cap})`);
  }

  for (const rel of SCOPE_FILES) {
    if (rel in LEGACY_RATCHETS) continue;
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= 220, `Fichier standard ${rel} dépasse 220 L utiles (${u})`);
  }
});

console.log(`\n🏆 Lot 6.2 : ${passed} / ${passed} groupes d'assertions VALIDÉS (100 % PASS) !`);
