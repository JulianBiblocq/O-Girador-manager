/**
 * Miroir client de la politique RBAC cloisonnée du Lot 8.1 (`manageCommsStudioVitrine`).
 * Aligné sur `functions/helpers/commsStudioVitrinePolicyHelper.js` :
 * - Salons Porte-Voix (`forum_channels`)
 * - Varal (`documents` par pôle/catégorie)
 * - Studio (`associations/{groupId}` champs Studio en liste blanche)
 * - Vitrine Admin (`associations/{groupId}` champs Vitrine en liste blanche)
 */

import {
  normalizeLot6Token,
  isActiveLot6Profile,
  isBlockedByOnboardingSas,
  collectLot6NormalizedTags
} from './lot6PoleAccessUtils.js';
import { isSuperAdminProfile } from './permissionUtils.js';

export { isBlockedByOnboardingSas };

const TRANSVERSAL_EXEC_ROLES = [
  'admin', 'mestre', 'bureau', 'president', 'président', 'presidente', 'présidente'
];

export const FORUM_MATRICE_KEYS = ['forum', 'secretariat', 'config-comms', 'forum-channels'];
const FORUM_KEYWORDS = [
  'modérateur', 'moderateur', 'porte-voix', 'portevoix',
  'secrétaire', 'secretaire', 'secrétariat', 'secretariat', 'communication'
];

export const STUDIO_MATRICE_KEYS = ['studio', 'studio-social', 'studio-lexique', 'studio-communication', 'newsletter'];
const STUDIO_KEYWORDS = ['studio', 'communication', 'newsletter'];

export const VITRINE_MATRICE_KEYS = [
  'vitrine', 'vitrine-general', 'vitrine-apparence', 'vitrine-contenu',
  'vitrine-galerie', 'vitrine-pro', 'vitrine-formules', 'public-theme'
];
const VITRINE_KEYWORDS = ['vitrine', 'webmaster', 'communication'];

const VARAL_POLE_SCOPES = {
  costumerie: {
    matriceKeys: ['costumerie', 'varal-costumerie', 'varal-manager'],
    keywords: ['costumerie', 'costume', 'costumes', 'costumière', 'costumiere', 'couture', 'couturier', 'vestiaire', 'habillage']
  },
  lutherie: {
    matriceKeys: ['lutherie', 'varal-lutherie', 'varal-manager'],
    keywords: ['lutherie', 'luthier', 'atelier', 'artisan', 'fabrication']
  },
  studio: {
    matriceKeys: ['studio', 'varal-photos', 'varal-manager'],
    keywords: ['studio', 'communication', 'photo', 'photos', 'média', 'media']
  },
  secretariat: {
    matriceKeys: ['secretariat', 'varal-secretariat', 'gouvernance', 'ca-documents', 'varal-manager'],
    keywords: ['secrétaire', 'secretaire', 'secrétariat', 'secretariat', 'gouvernance', 'ca', 'conseil']
  },
  pedagogie: {
    matriceKeys: ['pedagogie', 'mestre', 'varal-manager'],
    keywords: ['pédagogie', 'pedagogie', 'mestre', 'mestria', 'direction', 'artistique']
  },
  general: {
    matriceKeys: ['varal-manager', 'pedagogie', 'mestre', 'secretariat', 'studio', 'gouvernance'],
    keywords: ['pédagogie', 'pedagogie', 'mestre', 'secrétariat', 'secretariat', 'studio', 'communication', 'gouvernance']
  }
};

function normalizeMatriceTags(rawTags) {
  if (!Array.isArray(rawTags)) return [];
  return rawTags
    .map((t) => normalizeLot6Token(typeof t === 'string' ? t : (t?.id || t?.nomF || t?.nomM)))
    .filter(Boolean);
}

function matchesKeywordSafe(tagString, keyword) {
  const t = normalizeLot6Token(tagString);
  const kw = normalizeLot6Token(keyword);
  if (!t || !kw) return false;
  if (kw === 'ca') {
    return t === 'ca' || t === 'c.a' || t === 'c.a.' || /(?:^|[\s/_-])ca(?:$|[\s/_-])/i.test(t);
  }
  return t === kw || t.includes(kw);
}

function hasTransversalAccess(profileData, breakGlassActive, serverMode) {
  if (!profileData || typeof profileData !== 'object') return false;
  const role = normalizeLot6Token(profileData.role);
  const officialRole = normalizeLot6Token(profileData.roleOfficiel);
  if (serverMode && (profileData.isSystemAdmin === true || role === 'super-admin' || role === 'superadmin')) return true;
  if (breakGlassActive && isSuperAdminProfile(profileData)) return true;
  return TRANSVERSAL_EXEC_ROLES.includes(role) || TRANSVERSAL_EXEC_ROLES.includes(officialRole);
}

/** Résout le pôle Varal cible depuis les métadonnées documentaires. */
export function resolveVaralDocumentPoleClient(docContext = {}) {
  const type = normalizeLot6Token(docContext.type || docContext.typeDoc);
  const cat = normalizeLot6Token(docContext.categoryId || docContext.categorie);
  const themeFab = normalizeLot6Token(docContext.thematiqueFabrication);
  const explicitPole = normalizeLot6Token(docContext.poleId || docContext.pole);

  if (explicitPole && VARAL_POLE_SCOPES[explicitPole]) return explicitPole;
  if (themeFab === 'costumerie' || /costum|patron|coutur|habill|vestiair/.test(cat)) return 'costumerie';
  if (type === 'fabrication' || themeFab === 'lutherie' || /luther|fabricat|atelier/.test(cat)) return 'lutherie';
  if (/photo|media|média|album|studio/.test(cat)) return 'studio';
  if (/comptesrendus|administ|secretar|gouvern|statut|pv/.test(cat)) return 'secretariat';
  if (type === 'song' || type === 'culture_fiche' || /toada|cultur|tutoriel|pedagog|partit|audio/.test(cat)) return 'pedagogie';
  return 'general';
}

function evaluateClientScope(opts, matriceKeys, fallbackKeywords) {
  const profile = opts.profileData;
  if (!profile || typeof profile !== 'object') return false;
  const sysBypass = (opts.serverMode || opts.breakGlassActive) && profile.isSimulated !== true && profile.isSystemAdmin === true;
  if (sysBypass) return true;
  if (!isActiveLot6Profile(profile)) return false;

  const cleanTarget = normalizeLot6Token(opts.targetGroupId);
  if (cleanTarget && normalizeLot6Token(profile.groupId) !== cleanTarget) return false;
  if (hasTransversalAccess(profile, opts.breakGlassActive, opts.serverMode)) return true;

  const userTags = collectLot6NormalizedTags(profile, opts.effectiveUserTags, opts.tagsDisponibles);
  const matrice = opts.permissionsMatrice || {};
  const allowed = matriceKeys.flatMap((key) => normalizeMatriceTags(matrice[key]));

  if (allowed.length > 0) {
    return allowed.includes('all') || allowed.some((entry) => userTags.includes(entry));
  }
  return userTags.some((tag) => fallbackKeywords.some((kw) => matchesKeywordSafe(tag, kw)));
}

/** Accès gestion des salons Porte-Voix côté client / Démo. */
export function canManageForumChannelsClient(opts = {}) {
  return evaluateClientScope(opts, FORUM_MATRICE_KEYS, FORUM_KEYWORDS);
}

/** Accès gestion d'un document Varal selon son pôle côté client / Démo. */
export function canManageVaralDocumentClient(opts = {}) {
  const pole = resolveVaralDocumentPoleClient(opts.docContext || {});
  const scope = VARAL_POLE_SCOPES[pole] || VARAL_POLE_SCOPES.general;
  return evaluateClientScope(opts, scope.matriceKeys, scope.keywords);
}

/** Accès gestion Studio côté client / Démo. */
export function canManageStudioSettingsClient(opts = {}) {
  return evaluateClientScope(opts, STUDIO_MATRICE_KEYS, STUDIO_KEYWORDS);
}

/** Accès gestion Vitrine Admin côté client / Démo. */
export function canManageVitrineSettingsClient(opts = {}) {
  return evaluateClientScope(opts, VITRINE_MATRICE_KEYS, VITRINE_KEYWORDS);
}
