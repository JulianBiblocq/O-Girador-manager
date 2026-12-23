/**
 * Utilitaire pur de normalisation et de formatage de la fiche acoustique `lutherieSpec`
 * partagée entre Organizador (`/inventory`) et Afinador (`batuqueTuning`).
 */

import { isPhysicalFamilyTunable } from '../constants/physicalInstrumentFamilies.js';

export const LUTHERIE_DIAMETER_PRESETS = Object.freeze([6, 8, 10, 11, 12, 13, 14, 16, 18, 20, 22, 24, 26, 28]);
export const LUTHERIE_LUG_COUNTS = Object.freeze([4, 5, 6, 7, 8, 9, 10, 12, 14, 16]);
export const LUTHERIE_MEMBRANE_KINDS = Object.freeze(['natural', 'synthetic']);
export const LUTHERIE_TENSION_SYSTEMS = Object.freeze([
  'rope', 'leather_rings', 'single_rod', 'dual_rod', 'key_lugs', 'fire', 'metal', 'gourd', 'wire'
]);

const CM_PER_INCH = 2.54;
const TENSION_SET = new Set(LUTHERIE_TENSION_SYSTEMS);
const LUG_SET = new Set(LUTHERIE_LUG_COUNTS);
const MEMBRANE_SET = new Set(LUTHERIE_MEMBRANE_KINDS);
const MANAGED_KEYS = new Set([
  'sectionId', 'subTypeLabel', 'diameterInches', 'shellDepthValue',
  'shellDepthUnit', 'tensionSystem', 'lugCount', 'membraneKind', 'isTunable'
]);

// Suggestions purement organologiques et physiques (aucun rôle musical)
const SUBTYPE_SUGGESTIONS = [
  ['alfaia', ['Cerclage bois', 'Fût profond', 'Fût court']],
  ['caixa', ['Fût piccolo', 'Fût standard', 'Fût profond']],
  ['tarol', ['Fût piccolo', 'Fût plat']],
  ['surdo', ['Fût court', 'Fût standard', 'Fût profond']],
  ['repinique', ['Fût court', 'Fût standard']],
  ['repique', ['Fût court', 'Fût standard']],
  ['atabaque', ['Fût bois douelles', 'Cerclage métal']],
  ['berimbau', ['Calebasse grande', 'Calebasse moyenne', 'Calebasse petite']],
  ['gongue', ['Simple cloche', 'Double cloche']],
  ['agogo', ['2 cloches', '3 cloches', '4 cloches']],
  ['zabumba', ['Fût plat', 'Fût profond']]
];

const TENSION_LABEL_KEYS = {
  rope: 'inventory.lutherieTensionRope',
  leather_rings: 'inventory.lutherieTensionLeatherRings',
  single_rod: 'inventory.lutherieTensionSingleRod',
  dual_rod: 'inventory.lutherieTensionDualRod',
  key_lugs: 'inventory.lutherieTensionKeyLugs',
  fire: 'inventory.lutherieTensionFire',
  metal: 'inventory.lutherieTensionMetal',
  gourd: 'inventory.lutherieTensionGourd',
  wire: 'inventory.lutherieTensionWire'
};

function parseOptionalNumber(raw) {
  if (raw === '' || raw === null || raw === undefined) return NaN;
  return Number(raw);
}

function copyUnmanagedKeys(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (!MANAGED_KEYS.has(key) && value !== undefined) target[key] = value;
  }
}

/** Retourne les suggestions de coupes / sous-types adaptées à la famille choisie. */
export function getSubTypeSuggestionsForType(instrumentType) {
  const norm = String(instrumentType || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  if (!norm) return [];
  const hit = SUBTYPE_SUGGESTIONS.find(([match]) => norm.includes(match));
  return hit ? hit[1] : [];
}

/**
 * Normalise `lutherieSpec` tout en préservant intact le `sectionId` et les clés
 * additionnelles déjà enregistrées par Afinador (`pairedLugs`, etc.).
 * Filtre strictement toute chaîne vide, `null` ou valeur hors enum (`membraneKind`, `isTunable`).
 */
export function normalizeLutherieSpec(rawSpec, existingSpec = null, options = {}) {
  const hasRaw = rawSpec && typeof rawSpec === 'object' && !Array.isArray(rawSpec);
  const hasPrev = existingSpec && typeof existingSpec === 'object' && !Array.isArray(existingSpec);
  const rawType = typeof options?.instrumentType === 'string' ? options.instrumentType.trim() : '';
  const isNonTunableType = Boolean(rawType) && !isPhysicalFamilyTunable(rawType);
  if (!hasRaw && !hasPrev && !isNonTunableType) return null;

  const src = hasRaw ? rawSpec : {};
  const prev = hasPrev ? existingSpec : {};
  const out = {};
  copyUnmanagedKeys(out, prev);
  copyUnmanagedKeys(out, src);

  const sectionId = String(src.sectionId || prev.sectionId || '').trim();
  if (sectionId) out.sectionId = sectionId;
  const subType = typeof src.subTypeLabel === 'string' ? src.subTypeLabel.trim() : '';
  if (subType) out.subTypeLabel = subType;
  const diam = parseOptionalNumber(src.diameterInches);
  if (Number.isFinite(diam) && diam >= 4 && diam <= 36) out.diameterInches = Number(diam.toFixed(2));
  const depth = parseOptionalNumber(src.shellDepthValue);
  if (Number.isFinite(depth) && depth > 0 && depth <= 200) {
    out.shellDepthValue = Number(depth.toFixed(2));
    out.shellDepthUnit = src.shellDepthUnit === 'in' ? 'in' : 'cm';
  }
  const tension = typeof src.tensionSystem === 'string' ? src.tensionSystem.trim() : '';
  if (TENSION_SET.has(tension)) out.tensionSystem = tension;
  const lugs = parseOptionalNumber(src.lugCount);
  if (Number.isFinite(lugs) && LUG_SET.has(lugs)) out.lugCount = lugs;

  const rawMembrane = Object.prototype.hasOwnProperty.call(src, 'membraneKind')
    ? src.membraneKind
    : prev.membraneKind;
  const membrane = typeof rawMembrane === 'string' ? rawMembrane.trim() : '';
  if (MEMBRANE_SET.has(membrane)) out.membraneKind = membrane;
  if (out.membraneKind === 'synthetic' || out.naturalSkinPrep === '' || out.naturalSkinPrep === null) {
    delete out.naturalSkinPrep;
  }

  if (isNonTunableType) {
    out.isTunable = false;
  } else if (typeof src.isTunable === 'boolean') {
    out.isTunable = src.isTunable;
  } else if (!rawType && typeof prev.isTunable === 'boolean') {
    out.isTunable = prev.isTunable;
  }

  return Object.keys(out).length > 0 ? out : null;
}

/** Change uniquement l'unité `cm | "` sans jamais convertir le nombre saisi. */
export function toggleShellDepthUnit(spec, nextUnit) {
  const safeSpec = spec && typeof spec === 'object' ? spec : {};
  return { ...safeSpec, shellDepthUnit: nextUnit === 'in' ? 'in' : 'cm' };
}

/** Formate l'équivalence informative secondaire (`≈ XX"` ou `≈ XX cm`). */
export function formatShellDepthEquivalence(value, unit) {
  const num = parseOptionalNumber(value);
  if (!Number.isFinite(num) || num <= 0) return '';
  return unit === 'in' ? `≈ ${(num * CM_PER_INCH).toFixed(1)} cm` : `≈ ${(num / CM_PER_INCH).toFixed(1)}"`;
}

/** Formate un résumé concis (`14" × 12 cm · Tirant unique · 6 tirants`) pour les listes/cartes. */
export function formatLutherieSpecSummary(spec, t) {
  if (!spec || typeof spec !== 'object') return '';
  const dims = [];
  const diam = parseOptionalNumber(spec.diameterInches);
  const depth = parseOptionalNumber(spec.shellDepthValue);
  if (Number.isFinite(diam) && diam > 0) dims.push(`${diam}"`);
  if (Number.isFinite(depth) && depth > 0) dims.push(`${depth} ${spec.shellDepthUnit === 'in' ? '"' : 'cm'}`);
  const parts = [];
  if (typeof spec.subTypeLabel === 'string' && spec.subTypeLabel.trim()) parts.push(spec.subTypeLabel.trim());
  if (dims.length > 0) parts.push(dims.join(' × '));
  const tensionKey = TENSION_LABEL_KEYS[spec.tensionSystem];
  if (tensionKey && typeof t === 'function') parts.push(t(tensionKey));
  if (LUG_SET.has(parseOptionalNumber(spec.lugCount)) && spec.tensionSystem !== 'fire') {
    const unitKey = spec.tensionSystem === 'rope'
      ? 'inventory.lutherieRopesUnit'
      : spec.tensionSystem === 'leather_rings' ? 'inventory.lutherieRingsUnit' : 'inventory.lutherieLugsUnit';
    parts.push(`${Number(spec.lugCount)} ${typeof t === 'function' ? t(unitKey) : 'tirants'}`);
  }
  return parts.join(' · ');
}

/** Applique la normalisation `lutherieSpec` sur un patch instrument sans écraser `sectionId`. */
export function mergeInstrumentLutherieSpecPatch(existingData, nextData) {
  const safeNext = nextData && typeof nextData === 'object' ? { ...nextData } : {};
  const instrumentType = safeNext.type ?? existingData?.type;
  const hasSpecProp = Object.prototype.hasOwnProperty.call(safeNext, 'lutherieSpec');
  const hasTypeProp = Object.prototype.hasOwnProperty.call(safeNext, 'type');
  const needsTypeSync = hasTypeProp && (
    Boolean(existingData?.lutherieSpec) ||
    (typeof safeNext.type === 'string' && safeNext.type.trim() && !isPhysicalFamilyTunable(safeNext.type))
  );
  if (hasSpecProp || needsTypeSync) {
    const rawSpec = hasSpecProp ? safeNext.lutherieSpec : existingData?.lutherieSpec || null;
    safeNext.lutherieSpec = normalizeLutherieSpec(rawSpec, existingData?.lutherieSpec || null, { instrumentType });
  }
  return safeNext;
}
