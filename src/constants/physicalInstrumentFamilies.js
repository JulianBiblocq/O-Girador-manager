/**
 * Référentiel des familles physiques d'instruments pour l'inventaire (`/inventory`)
 * et les modèles de lutherie (`/instrument_models`), distinct des rôles musicaux
 * de `UNIVERSE_DEFAULT_INSTRUMENTS` (pupitres membres, casting et nomenclature).
 */
import { normalizeUniverseId } from './universeDefaults.js';

export const PHYSICAL_INSTRUMENT_FAMILIES = Object.freeze({
  // Tambours et instruments à peaux accordables
  Alfaia: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([16, 18, 20, 22, 24, 26]) }),
  Surdo: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([16, 18, 20, 22, 24, 26]) }),
  Caixa: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([12, 13, 14]) }),
  Tarol: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([12, 13, 14]) }),
  Repique: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([10, 12]) }),
  Repinique: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([10, 12]) }),
  Tamborim: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([6]) }),
  Timba: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([12, 14]) }),
  Timbal: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([12, 14]) }),
  Atabaque: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([10, 11, 12, 14]) }),
  Pandeiro: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([10, 11, 12]) }),
  'Cuíca': Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([8, 10]) }),
  Zabumba: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([18, 20, 22]) }),
  Bombinho: Object.freeze({ requiresDiameterInches: true, isTunable: true, defaultDiameters: Object.freeze([14, 16]) }),

  // Métaux, calebasses, arcs et idiophones
  'Gonguê': Object.freeze({ requiresDiameterInches: false, isTunable: true, defaultDiameters: Object.freeze([]) }),
  'Agogô': Object.freeze({ requiresDiameterInches: false, isTunable: true, defaultDiameters: Object.freeze([]) }),
  Berimbau: Object.freeze({ requiresDiameterInches: false, isTunable: true, defaultDiameters: Object.freeze([]) }),
  'Agbê': Object.freeze({ requiresDiameterInches: false, isTunable: false, defaultDiameters: Object.freeze([]) }),
  Mineiro: Object.freeze({ requiresDiameterInches: false, isTunable: false, defaultDiameters: Object.freeze([]) }),
  Chocalho: Object.freeze({ requiresDiameterInches: false, isTunable: false, defaultDiameters: Object.freeze([]) }),
  Frigideira: Object.freeze({ requiresDiameterInches: false, isTunable: false, defaultDiameters: Object.freeze([]) }),
  'Triângulo': Object.freeze({ requiresDiameterInches: false, isTunable: false, defaultDiameters: Object.freeze([]) }),

  // Matériel non accordable
  Accessoire: Object.freeze({ requiresDiameterInches: false, isTunable: false, defaultDiameters: Object.freeze([]) }),
  Apito: Object.freeze({ requiresDiameterInches: false, isTunable: false, defaultDiameters: Object.freeze([]) }),
  Autre: Object.freeze({ requiresDiameterInches: false, isTunable: false, defaultDiameters: Object.freeze([]) })
});

export const UNIVERSE_PHYSICAL_FAMILIES = Object.freeze({
  maracatu: Object.freeze(['Alfaia', 'Caixa', 'Tarol', 'Gonguê', 'Agbê', 'Mineiro', 'Timbal', 'Zabumba', 'Bombinho', 'Apito', 'Accessoire', 'Autre']),
  batucada: Object.freeze(['Surdo', 'Repique', 'Caixa', 'Tarol', 'Timba', 'Tamborim', 'Agogô', 'Chocalho', 'Apito', 'Accessoire', 'Autre']),
  sambareggae: Object.freeze(['Surdo', 'Repique', 'Timbal', 'Caixa', 'Tarol', 'Agogô', 'Apito', 'Accessoire', 'Autre']),
  samba: Object.freeze(['Surdo', 'Caixa', 'Tarol', 'Repinique', 'Tamborim', 'Chocalho', 'Cuíca', 'Agogô', 'Frigideira', 'Pandeiro', 'Apito', 'Accessoire', 'Autre']),
  capoeira: Object.freeze(['Berimbau', 'Pandeiro', 'Atabaque', 'Agogô', 'Accessoire', 'Autre'])
});

// Ordre strict : alfaia avant repique, repinique avant repique, timbal avant timba, tarol avant caixa
const FAMILY_MATCH_RULES = [
  [/\b(?:accessoires?|sangles?|housses?|mailloches?|baguettes?|stand|stands|porte[- ]?instruments?|pieds?)\b/, 'Accessoire'],
  [/\b(?:apitos?|sifflets?)\b/, 'Apito'],
  [/\b(?:alfaias?|marcantes?|meiaos?|meiao)\b/, 'Alfaia'],
  [/\bsurdos?\b/, 'Surdo'],
  [/\bbombinhos?\b/, 'Bombinho'],
  [/\bzabumbas?\b/, 'Zabumba'],
  [/\btarols?\b/, 'Tarol'],
  [/\bcaixas?\b/, 'Caixa'],
  [/\brepiniques?\b/, 'Repinique'],
  [/\brepiques?\b/, 'Repique'],
  [/\b(?:tamborins?|tamborims?|tambourins?)\b/, 'Tamborim'],
  [/\btimba(?:l|is|ls)\b/, 'Timbal'],
  [/\btimbas?\b/, 'Timba'],
  [/\batabaques?\b/, 'Atabaque'],
  [/\bpandeiros?\b/, 'Pandeiro'],
  [/\bcuicas?\b/, 'Cuíca'],
  [/\bgongues?\b/, 'Gonguê'],
  [/\bagogos?\b/, 'Agogô'],
  [/\bberimbaus?\b/, 'Berimbau'],
  [/\b(?:agbes?|xequeres?|shekeres?)\b/, 'Agbê'],
  [/\b(?:mineiros?|ganzas?)\b/, 'Mineiro'],
  [/\b(?:chocalhos?|rocars?|shakers?)\b/, 'Chocalho'],
  [/\bfrigideiras?\b/, 'Frigideira'],
  [/\btriangulos?\b/, 'Triângulo'],
  [/\bautre\b/, 'Autre']
];

function foldAscii(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Normalise de façon non destructive un type/rôle/pluriel historique vers sa
 * famille physique canonique (`"Surdo 1"` → `"Surdo"`, `"Alfaia Marcante"` → `"Alfaia"`).
 * Conserve la chaîne trimmée d'origine si aucune famille canonique ne correspond.
 */
export function normalizePhysicalInstrumentFamily(rawType) {
  const trimmed = String(rawType || '').trim();
  if (!trimmed) return '';
  if (PHYSICAL_INSTRUMENT_FAMILIES[trimmed]) return trimmed;
  const folded = foldAscii(trimmed);
  for (const [pattern, canonical] of FAMILY_MATCH_RULES) {
    if (pattern.test(folded)) return canonical;
  }
  return trimmed;
}

/** Retourne les familles physiques d'inventaire contextualisées pour un univers. */
export function getPhysicalFamiliesForUniverse(universeId) {
  const norm = normalizeUniverseId(universeId);
  return [...(UNIVERSE_PHYSICAL_FAMILIES[norm] || UNIVERSE_PHYSICAL_FAMILIES.maracatu)];
}

/** Retourne les métadonnées organologiques d'une famille physique ou d'un type historique. */
export function getPhysicalFamilyMeta(typeOrFamily) {
  const family = normalizePhysicalInstrumentFamily(typeOrFamily);
  const entry = PHYSICAL_INSTRUMENT_FAMILIES[family];
  if (entry) {
    return { family, ...entry };
  }
  return {
    family,
    requiresDiameterInches: false,
    isTunable: true,
    defaultDiameters: []
  };
}

/** Indique si la famille physique est accordable (renvoie `false` pour Accessoire/Apito/idiophones fixes). */
export function isPhysicalFamilyTunable(typeOrFamily) {
  return getPhysicalFamilyMeta(typeOrFamily).isTunable;
}
