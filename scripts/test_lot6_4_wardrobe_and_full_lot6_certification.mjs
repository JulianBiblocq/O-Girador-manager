/**
 * Batterie de tests automatisés & Certification Finale 100 % du Lot 6
 * (Passe 6.4 : Pôle Costumerie, Vestiaire Membre & Ateliers Couture/Artisanat + Audit AST Intégral Lot 6)
 *
 * Certifie :
 * 1. Zéro dialogue natif : `0` `alert(` / `window.alert(` et `0` `window.confirm(` sur 100 % du Lot 6 (115 fichiers).
 * 2. Scan AST (`@babel/parser`) i18n complet : `0` chaîne visible FR hors `t(...)` sur 100 % du Lot 6.
 * 3. Devises (`EUR | BRL`) & Locales (`fr-FR | pt-BR`) : `0` symbole `€` codé en dur, `0` locale `'fr-FR'` figée.
 * 4. Étanchéité, Hygiène & Règle 0 : `0` `'samambaia'`, `0` fallback `'o-girador'`, `0` `'inventoryParts'`,
 *    `0` import direct `locales/fr`, `0` violation de la Règle 0.
 * 5. Parité linguistique stricte 1:1 : 100 % des clés statiques `t('...')` résolues dans `fr.js` & `pt.js`,
 *    nombre total de clés feuilles `FR === PT-BR`, `0` valeur vide, parité des variables `{...}`.
 * 6. Passe 6.4 : Ouverture Multi-Univers, Section Danse optionnelle, Invariance Firestore,
 *    Loi Anti-Monolithe (`<= 145` L nouveaux sous-modules, `<= 220` L standards dont `PostEventCostumeReturnModal.jsx`,
 *    `AtelierArtisanat.jsx` et `CostumeSizesTable.jsx`) et Mode Cliquet strict.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import {
  UNSPECIFIED_SIZE_KEY,
  resolveCostumeTargetOptions,
  getDefaultCostumeTargetCategory,
  translateCostumeTargetCategory,
  translateWardrobePieceState,
  translateWardrobePieceStatus,
  translateCostumeEmplacement,
  translateCostumeReturnStatus,
  resolveCostumeFilterTabs,
  computeMemberSizeStats
} from '../src/utils/wardrobeDisplayUtils.js';
import {
  getFallbackCoutureTutorials,
  getDefaultCoutureTutos
} from '../src/utils/atelierCoutureUtils.js';
import {
  filterArtisanatDocuments,
  sortArtisanatDocuments
} from '../src/utils/atelierArtisanatUtils.js';

const ROOT = process.cwd();

const LOT6_FILES = [
  // Services & utils domaine / RBAC Lot 6.1 & 6.4
  'src/services/logisticsLutherieService.js',
  'src/services/wardrobeDomainService.js',
  'src/utils/wardrobePoleAccessUtils.js',
  'src/utils/wardrobeCsvExportUtils.js',
  'src/utils/wardrobeDisplayUtils.js',
  'src/utils/atelierCoutureUtils.js',
  'src/utils/atelierArtisanatUtils.js',
  'src/utils/costumeReturnUtils.js',
  // Logistique, Commandes, Kits, Flotte & Mon Matériel (Lot 6.2)
  'src/components/InventoryManager.jsx',
  'src/hooks/useInventoryData.js',
  'src/components/inventory/inventoryConstants.js',
  'src/components/inventory/instrumentAttributionUtils.js',
  'src/components/inventory/inventoryCsvExport.js',
  'src/components/inventory/inventorySortUtils.js',
  'src/components/inventory/InstrumentsDataTable.jsx',
  'src/components/inventory/InstrumentStatusBadgesCell.jsx',
  'src/components/inventory/InstrumentEditModal.jsx',
  'src/components/inventory/InventoryItemModal.jsx',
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
  'src/components/association-settings/blocks/WardrobeBlock.jsx',
  'src/components/association-settings/modules/WardrobeMemberModeCard.jsx',
  'src/components/documents/CostumerieDocumentsTable.jsx',
  'src/components/event-details/EventWardrobeSummaryCard.jsx',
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
  'src/components/profile/UserMaterielAccordionCards.jsx',
  // Lutherie & Atelier Instruments (Lot 6.3)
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
  'src/components/profile/MonAtelier.jsx',
  // Costumerie, Ateliers Couture/Artisanat & Mon Vestiaire (Lot 6.4)
  'src/components/mestre/WardrobeManager.jsx',
  'src/components/mestre/WardrobeSubTabsBar.jsx',
  'src/components/mestre/WardrobePhysicalStockSection.jsx',
  'src/components/mestre/WardrobeCoutureProjectsSection.jsx',
  'src/components/mestre/WardrobeCoutureProjectForm.jsx',
  'src/components/mestre/CostumeSizesTable.jsx',
  'src/components/mestre/CostumesAdminManager.jsx',
  'src/components/mestre/CostumeModelCard.jsx',
  'src/components/mestre/CostumeEditorModal.jsx',
  'src/components/mestre/CostumePieceFormBox.jsx',
  'src/components/mestre/WorkshopEditorModal.jsx',
  'src/components/mestre/WorkshopMediaUploadSection.jsx',
  'src/components/profile/AtelierCouture.jsx',
  'src/components/profile/AtelierCoutureBookletBody.jsx',
  'src/components/profile/CollectiveWorkshopView.jsx',
  'src/components/profile/CollectiveCraftCounterCard.jsx',
  'src/components/profile/CollectiveTutorialsGrid.jsx',
  'src/components/profile/PieceTutorialModal.jsx',
  'src/components/profile/AtelierArtisanat.jsx',
  'src/components/profile/ArtisanatFicheCard.jsx',
  'src/components/profile/MonVestiaire.jsx',
  'src/components/profile/CostumePieceActionModal.jsx',
  'src/components/profile/CostumeVisualizer.jsx',
  'src/components/profile/CostumeChecklist.jsx',
  'src/components/profile/PostEventCostumeReturnModal.jsx',
  'src/components/profile/CostumeReturnStatusOptions.jsx'
];

const LOT64_NEW_SUBMODULES = [
  'src/utils/wardrobeDisplayUtils.js',
  'src/utils/atelierArtisanatUtils.js',
  'src/components/profile/ArtisanatFicheCard.jsx',
  'src/components/mestre/WardrobeCoutureProjectsSection.jsx',
  'src/components/mestre/WardrobeCoutureProjectForm.jsx',
  'src/components/mestre/CostumeModelCard.jsx',
  'src/components/mestre/WorkshopMediaUploadSection.jsx',
  'src/components/profile/AtelierCoutureBookletBody.jsx',
  'src/components/profile/CollectiveCraftCounterCard.jsx',
  'src/components/profile/CollectiveTutorialsGrid.jsx',
  'src/components/profile/CostumePieceActionModal.jsx',
  'src/components/profile/CostumeReturnStatusOptions.jsx'
];

const LOT64_LEGACY_RATCHETS = {
  'src/components/mestre/WardrobeManager.jsx': 522,
  'src/components/profile/MonVestiaire.jsx': 475,
  'src/components/profile/AtelierCouture.jsx': 393,
  'src/components/profile/CollectiveWorkshopView.jsx': 385,
  'src/components/mestre/WorkshopEditorModal.jsx': 370,
  'src/components/mestre/CostumesAdminManager.jsx': 311
};

const LOT64_STANDARD_FILES = [
  'src/components/mestre/WardrobeSubTabsBar.jsx',
  'src/components/mestre/WardrobePhysicalStockSection.jsx',
  'src/components/mestre/CostumeSizesTable.jsx',
  'src/components/mestre/CostumeEditorModal.jsx',
  'src/components/mestre/CostumePieceFormBox.jsx',
  'src/components/profile/PieceTutorialModal.jsx',
  'src/components/profile/AtelierArtisanat.jsx',
  'src/components/profile/PostEventCostumeReturnModal.jsx',
  'src/components/profile/CostumeChecklist.jsx',
  'src/components/profile/CostumeVisualizer.jsx',
  'src/utils/atelierCoutureUtils.js',
  'src/utils/costumeReturnUtils.js',
  'src/utils/wardrobeCsvExportUtils.js',
  'src/utils/wardrobePoleAccessUtils.js',
  'src/services/wardrobeDomainService.js'
];

/** Lecture récursive d'une clé pointée dans un dictionnaire de traduction. */
function getByPath(dict, keyPath) {
  return keyPath.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), dict);
}

/** Fabrique une fonction `t` compatible avec `LanguageContext`. */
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

/** Collecte récursivement toutes les clés feuilles d'un dictionnaire locale. */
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

/** Parcours générique d'un AST Babel. */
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

const UI_ATTRS = new Set(['placeholder', 'title', 'aria-label']);
const isPunctOrEmoji = (s) => /^[\p{Emoji}\uFE0F\u200D\p{P}\p{S}\d\s×✕✓⏳←→▾▴•:+\-/—–|°%"'()[\]{}]+$/u.test(s);
const isVisibleText = (s) => /[a-zA-ZÀ-ÿ]{2,}/.test(s) && !/^https?:\/\//.test(s) && !/^[A-Z0-9_./:-]+$/.test(s);

let passed = 0;
function test(label, fn) {
  fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

console.log(`🧪 Lot 6.4 & Certification Finale 100 % du Lot 6 (${LOT6_FILES.length} fichiers audités par AST)\n`);

// ---------------------------------------------------------------------------
// 1. Audit AST complet : Zéro dialogue natif, Zéro chaîne visible FR, Devises, Locales, Hygiène & Règle 0
// ---------------------------------------------------------------------------
test(`1.1 Audit AST intégral sur les ${LOT6_FILES.length} fichiers du Lot 6 : zéro alert/confirm natif, zéro chaîne FR hors t(...)`, () => {
  const nativeDialogs = [];
  const i18nOffenders = [];
  const euroOffenders = [];
  const localeOffenders = [];

  for (const rel of LOT6_FILES) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Fichier introuvable dans le périmètre Lot 6 : ${rel}`);
    const src = fs.readFileSync(abs, 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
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

  assert.deepEqual(nativeDialogs, [], `Dialogues natifs détectés :\n${nativeDialogs.join('\n')}`);
  assert.deepEqual(i18nOffenders, [], `Chaînes visibles hors t(...) détectées par AST :\n${i18nOffenders.join('\n')}`);
  assert.deepEqual(euroOffenders, [], `Symbole € codé en dur détecté dans : ${euroOffenders.join(', ')}`);
  assert.deepEqual(localeOffenders, [], `Locale 'fr-FR' figée sans bascule pt-BR dans : ${localeOffenders.join(', ')}`);
});

test(`1.2 Étanchéité SaaS, Hygiène & Règle 0 sur les ${LOT6_FILES.length} fichiers du Lot 6`, () => {
  const samambaiaOffenders = [];
  const ogiradorFallbackOffenders = [];
  const phantomCollectionOffenders = [];
  const directFrImportOffenders = [];
  const rule0Offenders = [];

  // Construction dynamique du détecteur Règle 0 (apostrophe parasite avant -or, francisation, accent parasite)
  const apos = "'";
  const rule0Patterns = [
    new RegExp(`(?:Orquestrad|Organizad|Sequenciad|Cantad|Dançad|Mostrad|Afinad)${apos}or`, 'i'),
    new RegExp(`O${apos}Girador`, 'i'),
    new RegExp('S[eé]quenciad' + 'or', 'i'),
    new RegExp('Orch' + 'estrad' + 'or', 'i')
  ];

  for (const rel of LOT6_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (/samambaia/i.test(clean)) samambaiaOffenders.push(rel);
    if (/['"]o-girador['"]/i.test(clean)) ogiradorFallbackOffenders.push(rel);
    if (/['"]inventoryParts['"]/.test(clean)) phantomCollectionOffenders.push(rel);
    if (/from\s+['"][^'"]*locales\/fr(?:\.js)?['"]/.test(clean)) directFrImportOffenders.push(rel);
    if (rule0Patterns.some((re) => re.test(clean))) rule0Offenders.push(rel);
  }

  assert.deepEqual(samambaiaOffenders, [], `Adhérence samambaia détectée : ${samambaiaOffenders.join(', ')}`);
  assert.deepEqual(ogiradorFallbackOffenders, [], `Fallback 'o-girador' détecté : ${ogiradorFallbackOffenders.join(', ')}`);
  assert.deepEqual(phantomCollectionOffenders, [], `Collection fantôme 'inventoryParts' détectée : ${phantomCollectionOffenders.join(', ')}`);
  assert.deepEqual(directFrImportOffenders, [], `Import direct locales/fr détecté : ${directFrImportOffenders.join(', ')}`);
  assert.deepEqual(rule0Offenders, [], `Violation Règle 0 détectée : ${rule0Offenders.join(', ')}`);
});

// ---------------------------------------------------------------------------
// 2. Parité linguistique stricte 1:1 (Lot 6 & Dictionnaires complets FR === PT-BR)
// ---------------------------------------------------------------------------
test('2.1 Résolution 100 % des clés statiques t(...) du Lot 6 + Parité globale stricte FR === PT-BR (0 valeur vide)', () => {
  const missingFr = [];
  const missingPt = [];

  for (const rel of LOT6_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of src.matchAll(/\b(?:t|tFunc|tr)\s*\(\s*['"]([a-zA-Z0-9_.]+)['"]/g)) {
      const key = m[1];
      if (getByPath(fr, key) === undefined) missingFr.push(`${key} @ ${rel}`);
      if (getByPath(pt, key) === undefined) missingPt.push(`${key} @ ${rel}`);
    }
  }

  assert.deepEqual(missingFr, [], `Clés manquantes dans fr.js : ${missingFr.join(', ')}`);
  assert.deepEqual(missingPt, [], `Clés manquantes dans pt.js : ${missingPt.join(', ')}`);

  // Parité des 7 namespaces dédiés du Lot 6 + variables `{...}` + absence de €
  const lot6Namespaces = ['logisticsUi', 'kitsUi', 'fleetUi', 'ordersUi', 'materielUi', 'lutherieUi', 'wardrobeUi'];
  const extractVars = (str) => Array.from(String(str).matchAll(/\{(\w+)\}/g)).map((m) => m[1]).sort();

  for (const ns of lot6Namespaces) {
    const frKeys = Object.keys(fr[ns] || {}).sort();
    const ptKeys = Object.keys(pt[ns] || {}).sort();
    assert.ok(frKeys.length > 0, `Namespace ${ns} vide`);
    assert.deepEqual(frKeys, ptKeys, `Divergence FR vs PT-BR sur ${ns}`);
    for (const k of frKeys) {
      assert.ok(String(fr[ns][k]).trim().length > 0, `Valeur vide dans fr.${ns}.${k}`);
      assert.ok(String(pt[ns][k]).trim().length > 0, `Valeur vide dans pt.${ns}.${k}`);
      assert.deepEqual(extractVars(fr[ns][k]), extractVars(pt[ns][k]), `Divergence placeholders sur ${ns}.${k}`);
      assert.equal(/€/.test(fr[ns][k]), false, `Symbole € interdit dans fr.${ns}.${k}`);
      assert.equal(/€/.test(pt[ns][k]), false, `Symbole € interdit dans pt.${ns}.${k}`);
    }
  }

  // Parité globale absolue des dictionnaires fr.js & pt.js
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
// 3. Passe 6.4 : Multi-Univers, Section Danse optionnelle & Invariance Firestore
// ---------------------------------------------------------------------------
test('3.1 Ouverture Multi-Univers (AtelierCouture / CollectiveWorkshopView) & Section Danse optionnelle', () => {
  const tFr = makeT(fr);
  const tPt = makeT(pt);

  // Aucune mention Maracatu dans les fiches génériques bilingues
  const fallbackFr = getFallbackCoutureTutorials(tFr);
  const fallbackPt = getFallbackCoutureTutorials(tPt);
  const defaultFr = getDefaultCoutureTutos(tFr);
  const defaultPt = getDefaultCoutureTutos(tPt);
  assert.equal(/maracatu/i.test(JSON.stringify({ fallbackFr, fallbackPt, defaultFr, defaultPt })), false);
  assert.equal(defaultFr.length, 3);
  assert.equal(defaultPt.length, 3);
  assert.match(defaultPt[2].titre, /Saia ampla/i);

  // Section Danse active par défaut (rétrocompatibilité totale)
  const optsDefault = resolveCostumeTargetOptions({}, '', tPt);
  assert.deepEqual(optsDefault.map((o) => o.value), ['Danse', 'Percussion', 'Tous', 'Autre']);
  assert.equal(getDefaultCostumeTargetCategory({}), 'Danse');

  // Section Danse explicitement désactivée : masquée à la création, conservée si tenue existante 'Danse'
  const noDanceCfg = { hasDanceSection: false };
  const optsNoDanceNew = resolveCostumeTargetOptions(noDanceCfg, '', tFr);
  assert.deepEqual(optsNoDanceNew.map((o) => o.value), ['Percussion', 'Tous', 'Autre']);
  assert.equal(getDefaultCostumeTargetCategory(noDanceCfg), 'Percussion');

  const optsNoDanceExisting = resolveCostumeTargetOptions({ sections: { danse: false } }, 'Danse', tPt);
  assert.deepEqual(optsNoDanceExisting.map((o) => o.value), ['Danse', 'Percussion', 'Tous', 'Autre']);

  // Filtres MonVestiaire
  const tabsHidden = resolveCostumeFilterTabs(noDanceCfg, [{ targetCategory: 'Percussion' }], tFr);
  assert.deepEqual(tabsHidden.map((tab) => tab.id), ['tous', 'Percussion']);
  const tabsKept = resolveCostumeFilterTabs(noDanceCfg, [{ targetCategory: 'Danse' }], tFr);
  assert.deepEqual(tabsKept.map((tab) => tab.id), ['tous', 'Danse', 'Percussion']);

  // Traductions pures d'affichage (FR & PT-BR) sans modifier les clés Firestore
  assert.equal(translateCostumeTargetCategory('Tous', tPt), pt.costumerie.tousLesPupitres);
  assert.equal(translateWardrobePieceState('Bon', tPt), pt.costumerie.bon);
  assert.equal(translateWardrobePieceStatus('emprunte', tPt, { withIcon: true }), `🎒 ${pt.costumerie.emprunte}`);
  assert.equal(translateCostumeEmplacement('tete', tPt), 'Cabeça');
  assert.equal(translateCostumeReturnStatus('retouche', tPt), 'Ajuste necessário');

  // Statistiques mensurations
  const stats = computeMemberSizeStats([
    { tailleTshirt: 'M', taillePantalon: 'L' },
    { tailleTshirt: '', taillePantalon: 'XS' }
  ]);
  assert.equal(stats.tshirtsCounts.M, 1);
  assert.equal(stats.tshirtsCounts[UNSPECIFIED_SIZE_KEY], 1);
  assert.equal(stats.pantsCounts.XS, 1);

  // Filtrage & tri artisanat
  const docs = [
    { id: '1', categoryId: 'TutosFabrication', domaine: 'artisanat', titre: 'Reliure', createdAt: '2025-01-01' },
    { id: '2', categoryId: 'TutosFabrication', domaine: 'lutherie', titre: 'Fût', createdAt: '2026-01-01' },
    { id: '3', categoryId: 'TutosFabrication', domaine: 'artisanat', titre: 'Carnet cuir', createdAt: '2026-06-01' }
  ];
  const filteredArt = filterArtisanatDocuments(sortArtisanatDocuments(docs));
  assert.deepEqual(filteredArt.map((d) => d.id), ['3', '1']);
});

test('3.2 Invariance Firestore vérifiée dans les sources Costumerie & Vestiaire', () => {
  const stockSrc = fs.readFileSync(path.join(ROOT, 'src/components/mestre/WardrobePhysicalStockSection.jsx'), 'utf8');
  for (const val of ['XS', 'XXL', 'Neuf', 'Bon', 'Moyen', 'Abîmé', 'local', 'emprunte', 'reparation']) {
    assert.ok(stockSrc.includes(val), `Valeur technique ${val} manquante dans WardrobePhysicalStockSection.jsx`);
  }

  const sizesSrc = fs.readFileSync(path.join(ROOT, 'src/components/mestre/CostumeSizesTable.jsx'), 'utf8');
  assert.ok(sizesSrc.includes('tailleTshirt'), 'tailleTshirt manquant dans CostumeSizesTable.jsx');
  assert.ok(sizesSrc.includes('taillePantalon'), 'taillePantalon manquant dans CostumeSizesTable.jsx');

  const vestiaireSrc = fs.readFileSync(path.join(ROOT, 'src/components/profile/MonVestiaire.jsx'), 'utf8');
  assert.ok(vestiaireSrc.includes('userCostumeChecklist'), 'userCostumeChecklist manquant dans MonVestiaire.jsx');

  const collectiveSrc = fs.readFileSync(path.join(ROOT, 'src/components/profile/CollectiveWorkshopView.jsx'), 'utf8');
  assert.ok(collectiveSrc.includes('piecesConfectionneesCount'), 'piecesConfectionneesCount manquant dans CollectiveWorkshopView.jsx');

  const returnOptSrc = fs.readFileSync(path.join(ROOT, 'src/components/profile/CostumeReturnStatusOptions.jsx'), 'utf8');
  for (const st of ["'rendu'", "'lavage'", "'retouche'"]) {
    assert.ok(returnOptSrc.includes(st), `Statut technique ${st} manquante dans CostumeReturnStatusOptions.jsx`);
  }
});

// ---------------------------------------------------------------------------
// 4. Loi Anti-Monolithe & Mode Cliquet strict (Passe 6.4)
// ---------------------------------------------------------------------------
test('4.1 Plafonds stricts respectés (<= 145 L nouveaux sous-modules, <= 220 L standards & PostEventCostumeReturnModal, cliquet legacy)', () => {
  for (const rel of LOT64_NEW_SUBMODULES) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= 145, `Nouveau sous-module ${rel} dépasse 145 L utiles (${u})`);
  }

  for (const [rel, cap] of Object.entries(LOT64_LEGACY_RATCHETS)) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= cap, `${rel} dépasse son cliquet (${u} > ${cap})`);
  }

  for (const rel of LOT64_STANDARD_FILES) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= 220, `Fichier standard ${rel} dépasse 220 L utiles (${u})`);
  }
});

console.log(`\n🏆 Lot 6.4 & Certification Finale Lot 6 : ${passed} / ${passed} groupes d'assertions VALIDÉS (100 % PASS) !`);
