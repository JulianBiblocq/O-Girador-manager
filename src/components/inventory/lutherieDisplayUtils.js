import {
  getAvailableInstrumentTypes,
  getDefaultInstrumentType
} from './inventoryConstants.js';

/**
 * Utilitaires purs d'affichage bilingue (FR | PT-BR), de résolution multi-univers
 * et de formatage monétaire pour le pôle Lutherie et les ateliers d'instruments.
 *
 * Invariance Firestore : ces helpers traduisent uniquement les libellés visibles
 * sans jamais modifier les clés techniques persistées en base.
 */

const STATUS_KEY_MAP = {
  'en stock': 'lutherieUi.statusInStock',
  'assemblé': 'lutherieUi.statusAssembled',
  assemble: 'lutherieUi.statusAssembled',
  'en cours': 'lutherieUi.statusInProgress',
  en_cours: 'lutherieUi.statusInProgress',
  'terminé': 'lutherieUi.statusFinished',
  'terminée': 'lutherieUi.statusFinished',
  termine: 'lutherieUi.statusFinished',
  terminee: 'lutherieUi.statusFinished',
  en_attente_controle: 'lutherieUi.statusWaitingReview',
  a_valider: 'lutherieUi.statusWaitingReview',
  valide: 'lutherieUi.statusValidated',
  'validé': 'lutherieUi.statusValidated',
  'validée': 'lutherieUi.statusValidated',
  'à réparer': 'lutherieUi.stateToRepair',
  a_reparer: 'lutherieUi.stateToRepair',
  'para consertar': 'lutherieUi.stateToRepair',
  neuf: 'lutherieUi.stateNew',
  bon: 'lutherieUi.stateGood',
  'bon état': 'lutherieUi.stateGood',
  'usé': 'lutherieUi.stateWorn',
  'au rebut': 'lutherieUi.stateScrapped'
};

const UNIT_KEY_MAP = {
  'unités': 'lutherie.optUnitUnites',
  'unité': 'lutherie.optUnitUnites',
  'u.': 'lutherieUi.unitShort',
  'mètres': 'lutherie.optUnitMetres',
  'mètre': 'lutherie.optUnitMetres',
  bobines: 'lutherie.optUnitBobines',
  bobine: 'lutherie.optUnitBobines',
  kg: 'lutherie.optUnitKg',
  litres: 'lutherie.optUnitLitres',
  litre: 'lutherie.optUnitLitres'
};

const DOMAIN_KEY_MAP = {
  lutherie: 'lutherie.filterCategoryLutherie',
  costumerie: 'lutherie.craftDomainCostumerie',
  artisanat: 'lutherie.filterCategoryArtisanat'
};

const WORKSHOP_EXTRA_CATEGORIES = ['Maintenance', 'Costume'];

/**
 * Traduit un statut ou état technique Firestore de lutherie en libellé localisé.
 * Préserve la chaîne d'origine si aucune correspondance n'est trouvée.
 *
 * @param {string} status Valeur technique stockée en base
 * @param {Function} [t] Fonction de traduction active
 * @returns {string} Libellé traduit
 */
export function translateLutherieStatus(status, t) {
  if (!status) return '';
  const normalized = String(status).trim().toLowerCase();
  const key = STATUS_KEY_MAP[normalized];
  if (key && typeof t === 'function') {
    return t(key) || String(status);
  }
  return String(status);
}

/**
 * Traduit une unité technique de stock (`unités`, `mètres`, `bobines`, `kg`, `litres`).
 *
 * @param {string} unit Unité enregistrée en base
 * @param {Function} [t] Fonction de traduction active
 * @returns {string} Libellé traduit
 */
export function translateLutherieUnit(unit, t) {
  if (!unit) return '';
  const normalized = String(unit).trim().toLowerCase();
  const key = UNIT_KEY_MAP[normalized];
  if (key && typeof t === 'function') {
    return t(key) || String(unit);
  }
  return String(unit);
}

/**
 * Traduit un identifiant de domaine d'atelier (`lutherie` | `costumerie` | `artisanat`).
 *
 * @param {string} domaine Domaine technique
 * @param {Function} [t] Fonction de traduction active
 * @returns {string} Libellé traduit
 */
export function translateLutherieDomain(domaine, t) {
  if (!domaine) return '';
  const normalized = String(domaine).trim().toLowerCase();
  const key = DOMAIN_KEY_MAP[normalized];
  if (key && typeof t === 'function') {
    return t(key) || String(domaine);
  }
  return String(domaine);
}

/**
 * Traduit le type d'action d'une entrée du journal de contrôle d'une pièce.
 *
 * @param {string} action Libellé technique d'action (`Validation`, `Retouche demandée`, ...)
 * @param {Function} [t] Fonction de traduction active
 * @returns {string} Libellé traduit
 */
export function translateHistoryAction(action, t) {
  if (typeof t !== 'function') return action || '';
  const lower = String(action || '').trim().toLowerCase();
  if (!lower || lower === 'contrôle' || lower === 'controle') {
    return t('lutherieUi.historyActionControl');
  }
  if (lower.includes('validation')) {
    return t('lutherieUi.historyActionValidation');
  }
  if (lower.includes('retouche')) {
    return t('lutherieUi.historyActionRework');
  }
  return String(action);
}

/**
 * Résout dynamiquement la liste des familles/types proposés pour un modèle d'instrument,
 * selon l'association et son univers actif, tout en conservant les types existants
 * et le type déjà enregistré sur le modèle édité (rétrocompatibilité totale).
 *
 * @param {Object} params
 * @param {Object} [params.association] Paramètres de l'association
 * @param {string} [params.universeId] Identifiant d'univers actif
 * @param {Array} [params.existingModels] Modèles déjà enregistrés dans le groupe
 * @param {string} [params.currentType] Type actuellement porté par le document édité
 * @returns {string[]} Liste dédoublonnée et ordonnée
 */
export function resolveModelInstrumentTypes({
  association = {},
  universeId,
  existingModels = [],
  currentType = ''
} = {}) {
  const baseTypes = getAvailableInstrumentTypes(association, universeId);
  const seen = new Set();
  const result = [];

  const pushUnique = (raw) => {
    if (!raw) return;
    const trimmed = String(raw).trim();
    const lower = trimmed.toLowerCase();
    if (!trimmed || seen.has(lower)) return;
    seen.add(lower);
    result.push(trimmed);
  };

  baseTypes.filter((item) => item !== 'Autre').forEach(pushUnique);
  (existingModels || []).forEach((model) => pushUnique(model?.type));
  pushUnique(currentType);
  WORKSHOP_EXTRA_CATEGORIES.forEach(pushUnique);
  pushUnique('Autre');

  return result;
}

/**
 * Retourne le type par défaut pour un nouveau modèle ou chantier d'instrument,
 * sans jamais imposer un instrument Maracatu sur un autre univers.
 *
 * @param {Object} params
 * @param {Object} [params.association] Paramètres de l'association
 * @param {string} [params.universeId] Identifiant d'univers actif
 * @param {string[]} [params.availableTypes] Liste déjà résolue si disponible
 * @returns {string} Type initial résolu
 */
export function getDefaultModelInstrumentType({
  association = {},
  universeId,
  availableTypes = null
} = {}) {
  const types = Array.isArray(availableTypes) && availableTypes.length > 0
    ? availableTypes
    : getAvailableInstrumentTypes(association, universeId);
  return getDefaultInstrumentType(types) || 'Autre';
}

/**
 * Formate un coût ou budget d'atelier avec le formateur monétaire actif (`EUR | BRL`)
 * lorsqu'une valeur numérique est détectée, et conserve les mentions textuelles libres.
 *
 * @param {number|string} rawCost Coût saisi ou stocké
 * @param {Function} [formatAmount] Formateur issu de `useAssociationCurrency`
 * @returns {string} Valeur formatée
 */
export function formatWorkshopCost(rawCost, formatAmount) {
  if (rawCost === null || rawCost === undefined || rawCost === '') return '';
  if (typeof formatAmount !== 'function') return String(rawCost);
  if (typeof rawCost === 'number' && Number.isFinite(rawCost)) {
    return formatAmount(rawCost);
  }
  const str = String(rawCost).trim();
  const numericCandidate = str.replace(/\s*(?:\u20AC|eur|brl|r\$)\s*/gi, '').replace(',', '.').trim();
  if (/^-?\d+(?:\.\d+)?$/.test(numericCandidate)) {
    const parsed = Number(numericCandidate);
    if (Number.isFinite(parsed)) {
      return formatAmount(parsed);
    }
  }
  return str;
}
