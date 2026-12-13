/**
 * Batterie de tests automatisés — Lot 6.3 :
 * Pôle Lutherie, Modèles Techniques, Stocks/Outillage d'Atelier & Atelier d'Instruments Membre
 *
 * Vérifie :
 * 1. Zéro `alert(` / `window.alert(` et zéro `window.confirm(` natif sur 100 % du périmètre 6.3.
 * 2. Audit i18n, Devises (`EUR | BRL`) & Locales (`fr-FR | pt-BR`) :
 *    - 0 symbole `€` codé en dur, 0 `'fr-FR'` figé sans bascule `'pt-BR'`,
 *    - 0 chaîne FR visible en JSX / `placeholder` / `title` / `aria-label` hors `t(...)`,
 *    - Résolution à 100 % des clés statiques dans `fr.js` et `pt.js` + parité stricte 1:1 `lutherieUi` & `lutherie`.
 * 3. Multi-Univers & Rétrocompatibilité Alfaia :
 *    - `InstrumentModelEditor` / `InventoryProjectsView` n'imposent pas `'Alfaia'` sur un groupe `batucada`,
 *    - Le visualiseur spécialisé Alfaia reste fonctionnel (FR & PT-BR) tandis que Surdo/Repinique/Berimbau/Pandeiro
 *      disposent d'emplacements génériques indépendants sans `'Alfaia'` codé en dur.
 * 4. Invariance Firestore : préservation des statuts techniques (`'en_attente_controle'`, `'À réparer'`,
 *    `'En stock'`, `domaine: 'lutherie'`, etc.) et traduction d'affichage pure en FR & PT-BR.
 * 5. Loi Anti-Monolithe & Mode Cliquet strict (`<= 145` L nouveaux sous-modules, `<= 220` L standards,
 *    `newUseful <= oldUseful` pour les monolithes legacy).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import {
  translateLutherieStatus,
  translateLutherieUnit,
  translateLutherieDomain,
  translateHistoryAction,
  resolveModelInstrumentTypes,
  getDefaultModelInstrumentType,
  formatWorkshopCost
} from '../src/components/inventory/lutherieDisplayUtils.js';
import {
  resolveVisualizerFamily,
  getSliceKeyForSlot,
  buildVisualizerSliceStates
} from '../src/components/inventory/instrumentVisualizerUtils.js';
import { getInstrumentIconPath } from '../src/utils/instrumentUtils.js';
import { getStepSignal, getStepProgressRatio } from '../src/utils/workshopProjectionUtils.js';
import { formatCurrencyAmount } from '../src/utils/treasuryMathUtils.js';

const ROOT = process.cwd();

const SCOPE_FILES = [
  'src/components/inventory/lutherieDisplayUtils.js',
  'src/components/inventory/instrumentVisualizerUtils.js',
  'src/components/inventory/AlfaiaSizesMemoTable.jsx',
  'src/components/inventory/ProjectListCards.jsx',
  'src/components/inventory/ProjectCreateFormCard.jsx',
  'src/components/inventory/PartStepProgressCell.jsx',
  'src/components/inventory/SupplyFormCard.jsx',
  'src/components/inventory/WorkshopToolFormCard.jsx',
  'src/components/inventory/importBundleParser.js',
  'src/components/varal/ModelNomenclatureSection.jsx',
  'src/components/varal/PartChaptersEditor.jsx',
  'src/components/inventory/InventoryProjectsView.jsx',
  'src/hooks/useInventoryProjects.js',
  'src/components/FabricationCard.jsx',
  'src/components/inventory/AssemblySlotItem.jsx',
  'src/components/inventory/InstrumentBaptismModal.jsx',
  'src/components/inventory/InstrumentVisualizer.jsx',
  'src/utils/instrumentUtils.js',
  'src/utils/alfaiaEquipmentResolver.js',
  'src/utils/workshopProjectionUtils.js',
  'src/components/inventory/InventoryPartsView.jsx',
  'src/components/varal/PartEditor.jsx',
  'src/components/inventory/PartWorkflowModal.jsx',
  'src/components/inventory/PartHistoryLogs.jsx',
  'src/components/inventory/PartAssignmentBadge.jsx',
  'src/components/inventory/RepairDiagnosticModal.jsx',
  'src/components/varal/InstrumentModelsManager.jsx',
  'src/components/varal/InstrumentModelEditor.jsx',
  'src/components/inventory/ImportModelWizardModal.jsx',
  'src/hooks/useInstrumentModels.js',
  'src/components/inventory/SuppliesListView.jsx',
  'src/components/inventory/WorkshopToolsListView.jsx',
  'src/hooks/useSuppliesData.js',
  'src/components/profile/StudentInstrumentsWorkshop.jsx',
  'src/components/profile/MonAtelier.jsx'
];

const NEW_SUBMODULES = [
  'src/components/inventory/lutherieDisplayUtils.js',
  'src/components/inventory/instrumentVisualizerUtils.js',
  'src/components/inventory/AlfaiaSizesMemoTable.jsx',
  'src/components/inventory/ProjectListCards.jsx',
  'src/components/inventory/ProjectCreateFormCard.jsx',
  'src/components/inventory/PartStepProgressCell.jsx',
  'src/components/inventory/SupplyFormCard.jsx',
  'src/components/inventory/WorkshopToolFormCard.jsx',
  'src/components/inventory/importBundleParser.js',
  'src/components/varal/ModelNomenclatureSection.jsx',
  'src/components/varal/PartChaptersEditor.jsx'
];

const LEGACY_RATCHETS = {
  'src/components/inventory/InventoryProjectsView.jsx': 825,
  'src/hooks/useInventoryData.js': 686,
  'src/components/inventory/InventoryPartsView.jsx': 649,
  'src/components/InventoryManager.jsx': 518,
  'src/components/FabricationCard.jsx': 410,
  'src/components/inventory/SuppliesListView.jsx': 356,
  'src/components/inventory/PartWorkflowModal.jsx': 355,
  'src/components/inventory/AssemblySlotItem.jsx': 332,
  'src/components/inventory/WorkshopToolsListView.jsx': 329,
  'src/components/varal/PartEditor.jsx': 328,
  'src/components/inventory/InstrumentVisualizer.jsx': 318,
  'src/components/profile/StudentInstrumentsWorkshop.jsx': 312,
  'src/components/inventory/ImportModelWizardModal.jsx': 309,
  'src/components/varal/InstrumentModelEditor.jsx': 260
};

/** Helper de lecture récursive d'une clé pointée dans un dictionnaire locale. */
function getByPath(dict, keyPath) {
  return keyPath.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), dict);
}

/** Fabrique une fonction `t` minimale compatible avec `LanguageContext`. */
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

console.log('🧪 Lot 6.3 — Tests Lutherie, Modèles, Stocks/Outillage & Atelier Membre (i18n, Devises, Multi-Univers)\n');

// ---------------------------------------------------------------------------
// 1. Purge des 11 alert() natifs et absence de window.confirm() natif
// ---------------------------------------------------------------------------
test('1.1 Zéro alert(), window.alert() et window.confirm() sur 100 % du périmètre 6.3', () => {
  const alertOffenders = [];
  const confirmOffenders = [];
  for (const rel of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (/\b(?:window\.)?alert\s*\(/.test(clean)) alertOffenders.push(rel);
    if (/\bwindow\.confirm\s*\(/.test(clean)) confirmOffenders.push(rel);
  }
  assert.deepEqual(alertOffenders, [], `Appels alert() résiduels détectés dans : ${alertOffenders.join(', ')}`);
  assert.deepEqual(confirmOffenders, [], `Appels window.confirm() natifs détectés dans : ${confirmOffenders.join(', ')}`);
});

// ---------------------------------------------------------------------------
// 2. Audit i18n, Devises (EUR | BRL) & Locales (fr-FR | pt-BR)
// ---------------------------------------------------------------------------
test('2.1 Zéro symbole € codé en dur et zéro toLocaleString/toLocaleDateString("fr-FR") figé sans pt-BR', () => {
  const euroOffenders = [];
  const localeOffenders = [];
  for (const rel of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (/€/.test(src)) euroOffenders.push(rel);
    if (/toLocale(?:Date|Time)?String\s*\(\s*['"]fr-FR['"]/.test(src)) {
      localeOffenders.push(rel);
    }
  }
  assert.deepEqual(euroOffenders, [], `Symbole € codé en dur détecté dans : ${euroOffenders.join(', ')}`);
  assert.deepEqual(localeOffenders, [], `Locale fr-FR figée détectée dans : ${localeOffenders.join(', ')}`);

  // Vérification formatage monétaire EUR | BRL via formatWorkshopCost
  const fmtEur = (n) => formatCurrencyAmount(n, { currency: 'EUR', locale: 'fr' });
  const fmtBrl = (n) => formatCurrencyAmount(n, { currency: 'BRL', locale: 'pt' });
  assert.match(formatWorkshopCost(45.5, fmtEur), /45,50\s*€/);
  assert.match(formatWorkshopCost(45.5, fmtBrl), /R\$\s*45,50/);
  assert.match(formatWorkshopCost('25 €', fmtBrl), /R\$\s*25,00/);
  assert.equal(formatWorkshopCost('Modéré', fmtEur), 'Modéré');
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
      if (/^[\d.,\s/%+-]+$/.test(val)) continue;
      attrOffenders.push(`${rel} -> "${val}"`);
    }

    for (const m of clean.matchAll(jsxTextRe)) {
      const text = m[1].trim();
      if (!text) continue;
      if (/^[\p{Emoji}\uFE0F\u200D\p{P}\p{S}\d\s×✕✓⏳←→▾▴•:+/-]+$/u.test(text)) continue;
      jsxOffenders.push(`${rel} -> "${text}"`);
    }
  }

  assert.deepEqual(attrOffenders, [], `Attributs UI codés en dur détectés :\n${attrOffenders.join('\n')}`);
  assert.deepEqual(jsxOffenders, [], `Textes JSX visibles hors t(...) détectés :\n${jsxOffenders.join('\n')}`);
});

test('2.3 Résolution 100 % des clés statiques dans fr.js & pt.js + parité stricte 1:1 lutherieUi & lutherie', () => {
  const missingFr = [];
  const missingPt = [];

  for (const rel of SCOPE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of src.matchAll(/\b(?:t|tr)\s*\(\s*['"]([a-zA-Z0-9_.]+)['"]/g)) {
      const key = m[1];
      if (getByPath(fr, key) === undefined) missingFr.push(`${key} @ ${rel}`);
      if (getByPath(pt, key) === undefined) missingPt.push(`${key} @ ${rel}`);
    }
  }

  assert.deepEqual(missingFr, [], `Clés manquantes dans fr.js : ${missingFr.join(', ')}`);
  assert.deepEqual(missingPt, [], `Clés manquantes dans pt.js : ${missingPt.join(', ')}`);

  const extractVars = (str) => Array.from(String(str).matchAll(/\{(\w+)\}/g)).map((m) => m[1]).sort();
  for (const ns of ['lutherieUi', 'lutherie']) {
    const frKeys = Object.keys(fr[ns] || {}).sort();
    const ptKeys = Object.keys(pt[ns] || {}).sort();
    assert.ok(frKeys.length > 0, `Namespace ${ns} vide`);
    assert.deepEqual(frKeys, ptKeys, `Divergence de clés FR vs PT-BR sur ${ns}`);
    for (const k of frKeys) {
      assert.ok(String(fr[ns][k]).trim().length > 0, `Valeur vide dans fr.${ns}.${k}`);
      assert.ok(String(pt[ns][k]).trim().length > 0, `Valeur vide dans pt.${ns}.${k}`);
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
// 3. Multi-Univers & Rétrocompatibilité Alfaia
// ---------------------------------------------------------------------------
test('3.1 Ouverture Multi-Univers (Modèles, Chantiers, Visualiseur & Icônes) avec rétrocompatibilité Alfaia', () => {
  // InstrumentModelEditor, InventoryProjectsView et ImportModelWizardModal ne forcent plus Alfaia
  const noAlfaiaHardcode = [
    'src/components/varal/InstrumentModelEditor.jsx',
    'src/components/inventory/InventoryProjectsView.jsx',
    'src/components/inventory/ImportModelWizardModal.jsx',
    'src/components/inventory/ProjectListCards.jsx'
  ];
  for (const rel of noAlfaiaHardcode) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(/alfaia/i.test(src), false, `${rel} ne doit plus imposer Alfaia en dur`);
  }

  // Batucada : aucun Alfaia imposé par défaut
  const batucadaTypes = resolveModelInstrumentTypes({ association: { universeId: 'batucada' }, universeId: 'batucada' });
  assert.equal(batucadaTypes.includes('Alfaia'), false, 'Batucada ne doit pas recevoir Alfaia par défaut');
  assert.equal(getDefaultModelInstrumentType({ association: { universeId: 'batucada' }, universeId: 'batucada' }), 'Surdo 1');

  // Rétrocompatibilité modèle importé : conserve currentType même hors univers courant
  const importedTypes = resolveModelInstrumentTypes({
    association: { universeId: 'batucada' },
    universeId: 'batucada',
    currentType: 'Alfaia'
  });
  assert.equal(importedTypes.includes('Alfaia'), true, 'Le type déjà enregistré sur un modèle doit être conservé');

  // Rétrocompatibilité Maracatu / Samambaia
  const maracatuDefault = getDefaultModelInstrumentType({
    association: { instrumentsDisponibles: ['Alfaia', 'Caixa'], universeId: 'maracatu' },
    universeId: 'maracatu'
  });
  assert.equal(maracatuDefault, 'Alfaia');

  // Visualiseur Alfaia fonctionnel (FR & PT-BR) + rendu générique indépendant pour Surdo / Berimbau
  const tFr = makeT(fr);
  const tPt = makeT(pt);
  assert.equal(resolveVisualizerFamily('Alfaia'), 'alfaia_drum');
  assert.equal(getSliceKeyForSlot('Fût central', 'Alfaia'), 'shell');
  assert.equal(getSliceKeyForSlot('Casco principal', 'Alfaia'), 'shell');
  assert.equal(getSliceKeyForSlot('Peau de frappe', 'Alfaia'), 'top_skin');
  assert.equal(getSliceKeyForSlot('Pele batedeira', 'Alfaia'), 'top_skin');
  assert.equal(getSliceKeyForSlot('Cerclage supérieur', 'Alfaia'), 'top_hoop');
  assert.equal(getSliceKeyForSlot('Aro superior', 'Alfaia'), 'top_hoop');

  assert.equal(resolveVisualizerFamily('Surdo 1'), 'generic');
  assert.equal(resolveVisualizerFamily('Berimbau Gunga'), 'generic');
  const surdoStates = buildVisualizerSliceStates({
    modelType: 'Surdo 1',
    slots: [
      { slotId: 'slot_casco', nom: 'Casco 22"', chapitres: [{ titre: 'Montagem' }] },
      { slotId: 'slot_pele', nom: 'Pele resposta', chapitres: [{ titre: 'Afinação' }] }
    ],
    assignedMap: { slot_casco: 'p1' },
    inventoryParts: [{ id: 'p1', currentStepIndex: 0, statutEtape: 'en_attente_controle' }],
    t: tPt
  });
  assert.equal(surdoStates.slot_casco.status, 'to_control');
  assert.match(surdoStates.slot_casco.label, /Aguardando revisão/);
  assert.equal(surdoStates.slot_pele.status, 'unassigned');
  assert.match(surdoStates.slot_pele.label, /Não iniciado/);

  // Résolution d'icônes multi-univers dans instrumentUtils
  assert.equal(getInstrumentIconPath('Surdo 1'), '/icones/alfaia.svg');
  assert.equal(getInstrumentIconPath('Repinique'), '/icones/caixa.svg');
  assert.equal(getInstrumentIconPath('Tamborim'), '/icones/caixa.svg');
  assert.equal(getInstrumentIconPath('Chocalho'), '/icones/mineiro.svg');
  assert.equal(getInstrumentIconPath('Berimbau Gunga'), '/icones/gongue.svg');
  assert.equal(getInstrumentIconPath('Atabaque'), '/icones/timbal.svg');
  assert.equal(getStepSignal(0, 0, 'en_attente_controle', tFr).label, 'À contrôler');
  assert.equal(getStepSignal(0, 0, 'en_attente_controle', tPt).label, 'Aguardando revisão');
  assert.equal(getStepProgressRatio(4, 2, 'en_cours', tPt), '2 / 4 concluídas');
});

// ---------------------------------------------------------------------------
// 4. Invariance Firestore & Traduction pure d'affichage
// ---------------------------------------------------------------------------
test('4.1 Préservation des statuts techniques Firestore et traduction pure FR | PT-BR', () => {
  const tFr = makeT(fr);
  const tPt = makeT(pt);

  assert.equal(translateLutherieStatus('en_attente_controle', tFr), 'En attente de contrôle');
  assert.equal(translateLutherieStatus('en_attente_controle', tPt), 'Aguardando revisão');
  assert.equal(translateLutherieStatus('À réparer', tPt), 'Para reparo');
  assert.equal(translateLutherieStatus('à réparer', tPt), 'Para reparo');
  assert.equal(translateLutherieStatus('En stock', tPt), 'Em estoque');
  assert.equal(translateLutherieStatus('Assemblé', tPt), 'Montado');
  assert.equal(translateLutherieStatus('En cours', tPt), 'Em andamento');
  assert.equal(translateLutherieStatus('valide', tPt), 'Aprovado');
  assert.equal(translateLutherieUnit('unités', tPt), 'Unidades');
  assert.equal(translateLutherieDomain('lutherie', tPt), 'Luthieria');
  assert.equal(translateLutherieDomain('costumerie', tPt), pt.lutherie.craftDomainCostumerie);
  assert.equal(translateHistoryAction('Validation', tPt), 'Aprovação');
  assert.equal(translateHistoryAction('Retouche demandée', tPt), 'Ajuste solicitado');

  // Vérification dans les sources : les clés techniques Firestore ne sont pas altérées
  const wfSrc = fs.readFileSync(path.join(ROOT, 'src/components/inventory/PartWorkflowModal.jsx'), 'utf8');
  assert.ok(wfSrc.includes("'en_attente_controle'"), 'PartWorkflowModal doit conserver en_attente_controle');
  assert.ok(wfSrc.includes("'terminee'"), 'PartWorkflowModal doit conserver terminee');

  const partsSrc = fs.readFileSync(path.join(ROOT, 'src/components/inventory/InventoryPartsView.jsx'), 'utf8');
  assert.ok(partsSrc.includes("'À réparer'"), 'InventoryPartsView doit conserver À réparer en valeur technique');
  assert.ok(partsSrc.includes("'En stock'"), 'InventoryPartsView doit conserver En stock en valeur technique');

  const supSrc = fs.readFileSync(path.join(ROOT, 'src/components/inventory/SuppliesListView.jsx'), 'utf8');
  assert.ok(supSrc.includes("'lutherie'"), 'SuppliesListView doit conserver domaine lutherie');
});

// ---------------------------------------------------------------------------
// 5. Loi Anti-Monolithe & Mode Cliquet strict
// ---------------------------------------------------------------------------
test('5.1 Plafonds stricts respectés (<= 145 L nouveaux sous-modules, <= 220 L standards, cliquet legacy)', () => {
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

console.log(`\n🏆 Lot 6.3 : ${passed} / ${passed} groupes d'assertions VALIDÉS (100 % PASS) !`);
