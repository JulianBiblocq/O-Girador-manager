/**
 * Utilitaires purs de normalisation, d'alias de genre/accents et d'évaluation
 * de `permissionsMatrice` pour `permissionUtils.js` et `ViewSimulatorContext.jsx`.
 */
import { findTagObject, resolveEffectiveUserTags } from './tagUtils.js';

const CANONICAL_GENDER_GROUPS = [
  ['president', 'presidente', 'presidence'],
  ['vice president', 'vice presidente', 'vice-president', 'vice-presidente'],
  ['tresorier', 'tresoriere', 'tresorerie'],
  ['vice tresorier', 'vice tresoriere', 'vice-tresorier', 'vice-tresoriere'],
  ['secretaire', 'secretariat'],
  ['vice secretaire', 'vice-secretaire'],
  ['costumier', 'costumiere', 'costumerie'],
  ['logisticien', 'logisticienne', 'logistique'],
  ['communicant', 'communicante'],
  ['diffuseur', 'diffuseuse', 'diffusion'],
  ['luthier', 'luthiere', 'lutherie'],
  ['moderateur', 'moderatrice'],
  ['referent', 'referente'],
  ['mestre', 'mestra'],
  ['administrateur', 'administratrice'],
  ['ca', 'c.a', 'c.a.']
];

const RESERVED_SYSTEM_TOKENS = new Set(['super-admin', 'superadmin']);

/**
 * Normalise un jeton textuel en minuscules sans accents ni espaces superflus.
 */
export function normalizePermissionToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Extrait les chaînes représentatives d'une entrée de badge (chaîne ou objet `{ id, name, nomM, nomF }`).
 */
export function extractTagStrings(tagEntry) {
  if (!tagEntry) return [];
  if (typeof tagEntry === 'string') return [tagEntry];
  if (typeof tagEntry === 'object') {
    return [tagEntry.id, tagEntry.name, tagEntry.nom, tagEntry.nomM, tagEntry.nomF].filter(
      (v) => typeof v === 'string' && v.trim().length > 0
    );
  }
  return [];
}

/**
 * Ajoute un jeton et ses variantes canoniques (accents, genre M/F, ponctuation C.A.) dans un Set.
 */
function addTokenWithAliases(targetSet, rawToken) {
  const lower = String(rawToken || '').trim().toLowerCase();
  if (!lower || RESERVED_SYSTEM_TOKENS.has(lower)) return;
  const ascii = normalizePermissionToken(lower);
  if (!ascii || RESERVED_SYSTEM_TOKENS.has(ascii)) return;

  targetSet.add(lower);
  targetSet.add(ascii);

  const compact = ascii.replace(/[._-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (compact && !RESERVED_SYSTEM_TOKENS.has(compact)) {
    targetSet.add(compact);
  }

  for (const group of CANONICAL_GENDER_GROUPS) {
    if (group.includes(ascii) || group.includes(compact)) {
      for (const alias of group) {
        targetSet.add(alias);
      }
    }
  }
}

/**
 * Construit l'ensemble complet des jetons normalisés d'un utilisateur
 * (tags directs, `effectiveUserTags`, `roleOfficiel`, héritages `inheritsFrom`, genre M/F et rôle `bureau`/`ca`).
 */
export function buildNormalizedUserTagSet(profileData, effectiveUserTags = [], tagsDisponibles = []) {
  const baseEntries = [
    ...(Array.isArray(effectiveUserTags) ? effectiveUserTags : []),
    ...(Array.isArray(profileData?.tags) ? profileData.tags : []),
    ...(profileData?.roleOfficiel ? [profileData.roleOfficiel] : [])
  ];

  const systemRole = normalizePermissionToken(profileData?.role);
  if (systemRole === 'bureau' || systemRole === 'ca') {
    baseEntries.push(systemRole);
  }

  const resolved = Array.isArray(tagsDisponibles) && tagsDisponibles.length > 0
    ? resolveEffectiveUserTags(baseEntries, tagsDisponibles)
    : baseEntries;

  const result = new Set();
  for (const entry of [...baseEntries, ...resolved]) {
    for (const str of extractTagStrings(entry)) {
      addTokenWithAliases(result, str);
    }
    if (Array.isArray(tagsDisponibles) && tagsDisponibles.length > 0) {
      const found = findTagObject(entry, tagsDisponibles);
      if (found) {
        for (const str of extractTagStrings(found)) {
          addTokenWithAliases(result, str);
        }
      }
    }
  }
  return result;
}

/**
 * Extrait un tableau sécurisé de jetons autorisés depuis une entrée de `permissionsMatrice`.
 * Protège contre tout format non-tableau (ex. ancien objet `{ read, write }`).
 */
export function extractMatriceEntryList(rawEntry) {
  if (Array.isArray(rawEntry)) return rawEntry;
  if (rawEntry && typeof rawEntry === 'object') {
    const combined = [
      ...(Array.isArray(rawEntry.read) ? rawEntry.read : []),
      ...(Array.isArray(rawEntry.write) ? rawEntry.write : [])
    ];
    return Array.from(new Set(combined));
  }
  return [];
}

/**
 * Vérifie si l'ensemble des badges normalisés de l'utilisateur intersecte une liste autorisée de la matrice.
 */
export function matchesMatriceAllowedList(userTagSet, rawEntry, tagsDisponibles = []) {
  const list = extractMatriceEntryList(rawEntry);
  if (list.length === 0) return false;

  const allowedSet = new Set();
  for (const item of list) {
    for (const str of extractTagStrings(item)) {
      addTokenWithAliases(allowedSet, str);
    }
    if (Array.isArray(tagsDisponibles) && tagsDisponibles.length > 0) {
      const found = findTagObject(item, tagsDisponibles);
      if (found) {
        for (const str of extractTagStrings(found)) {
          addTokenWithAliases(allowedSet, str);
        }
      }
    }
  }

  for (const token of userTagSet) {
    if (allowedSet.has(token)) return true;
  }
  return false;
}

/**
 * Retourne les identifiants de sous-onglets rattachés à un pôle donné dans `TAB_TO_POLE_MAP`.
 */
export function getPoleSubTabIds(poleId, tabToPoleMap = {}) {
  return Object.entries(tabToPoleMap)
    .filter(([, parentPole]) => parentPole === poleId)
    .map(([tabId]) => tabId);
}

/**
 * Indique si au moins un sous-onglet du pôle dispose d'une règle explicite non vide dans `permissionsMatrice`.
 */
export function hasExplicitSubTabRules(poleId, permissionsMatrice, tabToPoleMap = {}) {
  if (!permissionsMatrice || typeof permissionsMatrice !== 'object') return false;
  const subTabs = getPoleSubTabIds(poleId, tabToPoleMap);
  return subTabs.some((tabId) => extractMatriceEntryList(permissionsMatrice[tabId]).length > 0);
}

const TAB_PERMISSION_ALIASES = {
  'secretariat-reports': ['activity-reports'],
  'activity-reports': ['secretariat-reports'],
  orders: ['orders-manager'],
  'orders-manager': ['orders'],
  'config-badges': ['tag-manager'],
  'wardrobe-projects': ['wardrobe-couture'],
  'wardrobe-pieces': ['wardrobe-inventory']
};

/**
 * Héritage par défaut uniquement lorsque la clé du nouvel onglet N2 n'est pas
 * encore définie explicitement dans `permissionsMatrice` (un tableau `[]` verrouille l'accès).
 */
const TAB_INHERIT_IF_UNSET = {
  'diffusion-contacts': 'gigs-pipeline'
};

/**
 * Vérifie les droits explicites d'un onglet (avec alias historiques et héritage non verrouillé)
 * dans `permissionsMatrice`.
 */
export function matchesTabMatricePermission(tabId, userTagSet, permissionsMatrice, tagsDisponibles = []) {
  if (!permissionsMatrice || typeof permissionsMatrice !== 'object') return false;
  const hasExplicitEntry =
    Object.prototype.hasOwnProperty.call(permissionsMatrice, tabId) &&
    permissionsMatrice[tabId] !== undefined &&
    permissionsMatrice[tabId] !== null;
  const fallbackKey = !hasExplicitEntry ? TAB_INHERIT_IF_UNSET[tabId] : null;
  const candidateKeys = [
    tabId,
    ...(TAB_PERMISSION_ALIASES[tabId] || []),
    ...(fallbackKey ? [fallbackKey] : [])
  ];
  for (const key of candidateKeys) {
    if (matchesMatriceAllowedList(userTagSet, permissionsMatrice[key], tagsDisponibles)) {
      return true;
    }
  }
  return false;
}
