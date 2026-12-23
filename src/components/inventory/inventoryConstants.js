import { getUniverseDefaultInstruments, normalizeUniverseId } from '../../constants/universeDefaults.js';
import {
  getPhysicalFamiliesForUniverse,
  normalizePhysicalInstrumentFamily
} from '../../constants/physicalInstrumentFamilies.js';
export {
  REGIME_ATTRIBUTION_OPTIONS,
  CAUTION_STATUS_OPTIONS,
  CAUTION_TYPES,
  getRegimeLabel,
  getCautionStatusLabel,
  getCautionTypeLabel,
  normalizeInstrumentAttribution
} from './instrumentAttributionUtils.js';

/**
 * Constantes et utilitaires multi-univers partagés pour la gestion
 * de l'inventaire matériel et instrumental.
 */

export const INSTRUMENT_TYPES = [
  'Alfaia',
  'Caixa',
  'Agbê',
  'Gonguê',
  'Mineiro',
  'Apito',
  'Timbal',
  'Autre'
];

export const ETAT_OPTIONS = [
  'Neuf',
  'Bon',
  'À réparer'
];

export const INSTRUMENT_ICONS = {
  Alfaia: 'icones/alfaia.svg',
  Caixa: 'icones/caixa.svg',
  Agbê: 'icones/agbe.svg',
  Gonguê: 'icones/gongue.svg',
  Mineiro: 'icones/mineiro.svg',
  Apito: 'icones/apito.svg',
  Timbal: 'icones/timbal.svg',
  Autre: 'favicon.svg'
};

/**
 * Résout dynamiquement l'icône SVG appropriée pour un type d'instrument multi-univers
 * (Maracatu, Batucada, Samba-Reggae, Samba, Capoeira).
 *
 * @param {string} type Famille ou type d'instrument
 * @returns {string} Chemin relatif de l'icône SVG
 */
export const getInstrumentIcon = (type) => {
  if (!type) return 'favicon.svg';
  if (INSTRUMENT_ICONS[type]) return INSTRUMENT_ICONS[type];
  const lower = String(type).trim().toLowerCase();
  if (/surdo|alfaia|zabumba|bombinho|f[uû]t|marcante|mei[aã]o|fundo|dobra|resposta/.test(lower)) {
    return 'icones/alfaia.svg';
  }
  if (/caixa|tarol|repique|repinique|tamborim|tambourin|pandeiro|cu[ií]ca/.test(lower)) {
    return 'icones/caixa.svg';
  }
  if (/agog[oô]|gongu[eê]|cloche|berimbau|tri[aâ]ngulo|frigideira/.test(lower)) {
    return 'icones/gongue.svg';
  }
  if (/agb[eê]|xequer|sheker/.test(lower)) {
    return 'icones/agbe.svg';
  }
  if (/chocalho|mineiro|ganz[aá]|shaker|rocar/.test(lower)) {
    return 'icones/mineiro.svg';
  }
  if (/timbal|timba|atabaque|conga|djemb/.test(lower)) {
    return 'icones/timbal.svg';
  }
  if (/apito|sifflet/.test(lower)) {
    return 'icones/apito.svg';
  }
  return 'favicon.svg';
};

/**
 * Retourne un pictogramme emoji multi-univers cohérent pour un type d'instrument,
 * avec repli générique neutre `🥁`.
 *
 * @param {string} type Famille ou type d'instrument
 * @returns {string} Emoji représentatif
 */
export const getInstrumentEmoji = (type) => {
  const lower = String(type || '').trim().toLowerCase();
  if (/agog[oô]|gongu[eê]|cloche/.test(lower)) return '🔔';
  if (/berimbau/.test(lower)) return '🏹';
  if (/apito|sifflet/.test(lower)) return '📯';
  if (/agb[eê]|chocalho|mineiro|ganz[aá]|shaker/.test(lower)) return '🪇';
  return '🥁';
};

/**
 * Résout dynamiquement la liste des types d'instruments disponibles pour l'association.
 * - Priorité 1 : instruments configurés dans l'association (`instrumentsDisponibles` ou `nomenclature`).
 * - Priorité 2 : instruments par défaut de l'univers actif (`getUniverseDefaultInstruments`).
 * Conserve toujours l'option technique `'Autre'` en fin de liste et dédoublonne sans casse.
 *
 * @param {Object} [association] Données de configuration de l'association
 * @param {string} [universeId] Identifiant de l'univers actif
 * @returns {string[]} Liste ordonnée des types d'instruments
 */
export function getAvailableInstrumentTypes(association = {}, universeId) {
  const effectiveUniverse = normalizeUniverseId(universeId || association?.universeId || association?.universe || 'maracatu');
  const isPercussionInstrument = (inst) => {
    const lower = String(inst || '').trim().toLowerCase();
    return Boolean(lower) && lower !== 'danse' && lower !== 'chant' && lower !== 'passistas';
  };

  let candidates = [];

  if (Array.isArray(association?.instrumentsDisponibles) && association.instrumentsDisponibles.length > 0) {
    candidates = association.instrumentsDisponibles.filter(isPercussionInstrument);
  }

  if (candidates.length === 0 && association?.nomenclature) {
    const nomMap = association.nomenclature[effectiveUniverse] || association.nomenclature;
    if (nomMap && typeof nomMap === 'object') {
      const vals = Object.values(nomMap).filter((v) => typeof v === 'string' && v.trim().length > 0);
      if (vals.length > 0) {
        candidates = vals.filter(isPercussionInstrument);
      }
    }
  }

  if (candidates.length === 0) {
    candidates = getUniverseDefaultInstruments(effectiveUniverse).filter(isPercussionInstrument);
  }

  const result = [];
  const seen = new Set();

  for (const item of candidates) {
    if (!item) continue;
    const trimmed = String(item).trim();
    const lower = trimmed.toLowerCase();
    if (lower === 'autre' || seen.has(lower)) continue;
    seen.add(lower);
    result.push(trimmed);
  }

  result.push('Autre');
  return result;
}

/**
 * Retourne le type d'instrument initial pour une création, sans jamais forcer un instrument Maracatu.
 * Renvoie le premier instrument configuré du groupe (hors `'Autre'`), ou `''` si aucun n'est défini.
 *
 * @param {string[]} [availableTypes=[]] Liste résolue des types disponibles
 * @returns {string}
 */
export function getDefaultInstrumentType(availableTypes = []) {
  if (!Array.isArray(availableTypes) || availableTypes.length === 0) return '';
  const firstInstrument = availableTypes.find((item) => item && String(item).trim().toLowerCase() !== 'autre');
  return firstInstrument ? String(firstInstrument).trim() : '';
}

/**
 * Résout les familles physiques disponibles pour l'inventaire et les modèles de lutherie,
 * tout en préservant dans la liste une valeur historique déjà enregistrée sur la fiche.
 *
 * @param {string} [universeId] Identifiant de l'univers actif
 * @param {string} [existingType] Valeur existante portée par l'instrument ou le modèle
 * @returns {string[]} Liste ordonnée des familles physiques
 */
export function getPhysicalInventoryFamilies(universeId, existingType = '') {
  const families = getPhysicalFamiliesForUniverse(universeId);
  const trimmed = String(existingType || '').trim();
  if (trimmed && !families.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
    const autreIdx = families.indexOf('Autre');
    if (autreIdx !== -1) families.splice(autreIdx, 0, trimmed);
    else families.push(trimmed);
  }
  return families;
}

/**
 * Recherche le kit logistique correspondant au type exact ou à la famille physique normalisée.
 *
 * @param {string} instType Type ou famille de l'instrument
 * @param {Array} [logisticsKits=[]] Kits configurés dans l'association
 * @returns {Object|null}
 */
export function findMatchingLogisticsKit(instType, logisticsKits = []) {
  const kits = Array.isArray(logisticsKits) ? logisticsKits : [];
  const exactNorm = String(instType || '').trim().toLowerCase();
  if (!exactNorm || kits.length === 0) return null;
  const exactMatch = kits.find((k) => (k.pupitre || '').trim().toLowerCase() === exactNorm);
  if (exactMatch) return exactMatch;
  const instFamily = normalizePhysicalInstrumentFamily(instType).toLowerCase();
  return kits.find((k) => normalizePhysicalInstrumentFamily(k.pupitre).toLowerCase() === instFamily) || null;
}

/**
 * Retourne le libellé traduit pour le type d'instrument (préserve le nom métier tel qu'enregistré).
 *
 * @param {string} type Type technique enregistré
 * @param {Function} [t] Fonction de traduction
 * @returns {string}
 */
export const getInstrumentTypeLabel = (type, t) => {
  if (type === 'Autre') {
    return (t && t('inventory.other')) || 'Autre';
  }
  if (type === 'Accessoire') {
    return (t && t('inventory.familyAccessoire')) || 'Accessoire';
  }
  return type || '';
};

/**
 * Retourne le libellé traduit pour l'état physique d'un instrument.
 *
 * @param {string} etat Valeur persistée en base (`Neuf` | `Bon` | `À réparer`)
 * @param {Function} [t] Fonction de traduction
 * @returns {string}
 */
export const getEtatLabel = (etat, t) => {
  switch (etat) {
    case 'Neuf':
      return (t && t('inventory.etatNeuf')) || 'Neuf';
    case 'Bon':
      return (t && t('inventory.etatBon')) || 'Bon';
    case 'À réparer':
    case 'Para consertar':
      return (t && t('inventory.etatRepair')) || 'À réparer';
    default:
      return etat || '';
  }
};

/**
 * Calcule le texte traduit d'avancement d'un kit d'accessoires (ex. "Complet", "Vide", "2/4" ou "-").
 *
 * @param {Object} inst Instrument évalué
 * @param {Array} [logisticsKits=[]] Kits configurés
 * @param {Function} [t] Fonction de traduction
 * @returns {string}
 */
export const getKitCompletionText = (inst, logisticsKits = [], t = null) => {
  if (!inst) return '-';
  const kit = findMatchingLogisticsKit(inst.type, logisticsKits);
  if (!kit || !Array.isArray(kit.accessories) || kit.accessories.length === 0) return '-';

  const checked = Array.isArray(inst.kitChecklist) ? inst.kitChecklist : [];
  const validChecked = checked.filter((acc) => {
    return kit.accessories.some((kAcc) => (typeof kAcc === 'string' ? kAcc === acc : kAcc.supplyId === acc));
  }).length;

  if (validChecked === kit.accessories.length) {
    return t ? t('logisticsUi.kitComplete') : 'Complet';
  }
  if (validChecked === 0) {
    return t ? t('logisticsUi.kitEmpty') : 'Vide';
  }
  return `${validChecked}/${kit.accessories.length}`;
};

/**
 * Calcule le ratio numérique (0 à 1) de complétion du kit d'accessoires.
 *
 * @param {Object} inst Instrument évalué
 * @param {Array} [logisticsKits=[]] Kits configurés
 * @returns {number}
 */
export const getKitCompletionRatio = (inst, logisticsKits = []) => {
  if (!inst) return -1;
  const kit = findMatchingLogisticsKit(inst.type, logisticsKits);
  if (!kit || !Array.isArray(kit.accessories) || kit.accessories.length === 0) return -1;

  const checked = Array.isArray(inst.kitChecklist) ? inst.kitChecklist : [];
  const validChecked = checked.filter((acc) => {
    return kit.accessories.some((kAcc) => (typeof kAcc === 'string' ? kAcc === acc : kAcc.supplyId === acc));
  }).length;

  return validChecked / kit.accessories.length;
};
