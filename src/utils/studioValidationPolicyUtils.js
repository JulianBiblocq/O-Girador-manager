/**
 * Politique client & Mode Démo pour le circuit de validation pair-à-pair du Studio Social.
 * Miroir exact de `functions/helpers/studioValidationPolicyHelper.js` et
 * `studioValidationTagMatcherHelper.js` (H/F, `inheritsFrom`, zéro passe-droit Mestre/CA).
 */

import { isActiveLot6Profile } from './lot6PoleAccessUtils.js';
import { canManageStudioSettingsClient } from './commsStudioVitrineAccessUtils.js';
export {
  ALLOWED_FACEBOOK_LAYOUT_IDS,
  sanitizeFacebookLayout
} from '../components/studio/preview/facebookLayoutCatalog.js';

export const ALLOWED_AUTO_VALIDATE_HOURS = [0, 24, 48, 72, 168];
export const DEFAULT_AUTO_VALIDATE_HOURS = 48;
export const DEFAULT_APPROVAL_MODE = 'unanimity';
const FALLBACK_REVIEWER_KEYWORDS = ['communiquant', 'communicante', 'communication', 'studio'];
const FORCE_APPROVE_ROLES = ['mestre', 'admin', 'super-admin', 'superadmin'];

/** Normalise une chaîne d'étiquette (minuscules, trim, sans accents). */
export function foldValidationTag(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Extrait l'identifiant canonique d'un badge (chaîne ou objet). */
export function extractValidationTagId(tag) {
  if (!tag) return '';
  if (typeof tag === 'string') return tag.trim();
  return String(tag.id || tag.nomM || tag.nomF || tag.name || tag.nom || '').trim();
}

function buildTagIndex(tagsDisponibles = []) {
  const index = new Map();
  for (const item of Array.isArray(tagsDisponibles) ? tagsDisponibles : []) {
    if (!item) continue;
    const keys = typeof item === 'string' ? [item] : [item.id, item.nomM, item.nomF, item.name, item.nom];
    keys.forEach((k) => {
      const folded = foldValidationTag(k);
      if (folded) index.set(folded, item);
    });
  }
  return index;
}

/** Collecte les clés pliées des badges explicitement portés par un profil (+ `inheritsFrom`). */
export function collectExplicitProfileTagKeys(profileData, tagsDisponibles = []) {
  if (!profileData || typeof profileData !== 'object') return new Set();
  const tagIndex = buildTagIndex(tagsDisponibles);
  const collected = new Set();
  const queue = [];
  const enqueue = (raw) => {
    const folded = foldValidationTag(raw);
    if (!folded || collected.has(folded)) return;
    collected.add(folded);
    queue.push(folded);
  };

  const rawTags = Array.isArray(profileData.tags) ? profileData.tags : [];
  rawTags.forEach((tag) => {
    if (typeof tag === 'string') enqueue(tag);
    else if (tag && typeof tag === 'object') {
      [tag.id, tag.nomM, tag.nomF, tag.name, tag.nom].forEach(enqueue);
    }
  });
  if (typeof profileData.roleOfficiel === 'string' && profileData.roleOfficiel.trim()) {
    enqueue(profileData.roleOfficiel);
  }

  while (queue.length > 0) {
    const current = queue.shift();
    const obj = tagIndex.get(current);
    if (!obj || typeof obj !== 'object') continue;
    [obj.id, obj.nomM, obj.nomF, obj.name, obj.nom].forEach(enqueue);
    if (Array.isArray(obj.inheritsFrom)) {
      obj.inheritsFrom.forEach((p) => {
        if (typeof p === 'string') enqueue(p);
        else if (p && typeof p === 'object') [p.id, p.nomM, p.nomF, p.name, p.nom].forEach(enqueue);
      });
    }
  }
  return collected;
}

/** Vérifie qu'un profil actif porte explicitement un badge de `reviewerTags` (sans passe-droit Mestre/CA). */
export function hasExplicitReviewerBadge(profileData, reviewerTags = [], tagsDisponibles = []) {
  if (!isActiveLot6Profile(profileData) || profileData?.isDependent === true) return false;
  const tagIndex = buildTagIndex(tagsDisponibles);
  const targetKeys = new Set();
  (Array.isArray(reviewerTags) ? reviewerTags : []).forEach((raw) => {
    const folded = foldValidationTag(extractValidationTagId(raw));
    if (!folded) return;
    targetKeys.add(folded);
    const obj = tagIndex.get(folded);
    if (obj && typeof obj === 'object') {
      [obj.id, obj.nomM, obj.nomF, obj.name, obj.nom].map(foldValidationTag).filter(Boolean).forEach((k) => targetKeys.add(k));
    }
  });
  if (targetKeys.size === 0) return false;

  const memberKeys = collectExplicitProfileTagKeys(profileData, tagsDisponibles);
  for (const key of memberKeys) {
    if (targetKeys.has(key)) return true;
  }
  return false;
}

/** Normalise `studioValidationConfig` côté client/Démo avec repli automatique. */
export function normalizeStudioValidationConfigClient(assocData = {}) {
  const raw = assocData?.studioValidationConfig && typeof assocData.studioValidationConfig === 'object'
    ? assocData.studioValidationConfig
    : {};
  const tagsDisponibles = Array.isArray(assocData?.tagsDisponibles)
    ? assocData.tagsDisponibles
    : (Array.isArray(assocData?.tags) ? assocData.tags : []);

  let reviewerTags = Array.isArray(raw.reviewerTags) ? raw.reviewerTags.map(extractValidationTagId).filter(Boolean) : [];
  if (reviewerTags.length === 0) {
    const matriceTags = assocData?.permissionsMatrice?.['studio-social'];
    if (Array.isArray(matriceTags) && matriceTags.length > 0) {
      reviewerTags = matriceTags.map(extractValidationTagId).filter(Boolean);
    }
  }
  if (reviewerTags.length === 0) {
    reviewerTags = tagsDisponibles
      .filter((item) => {
        const aliases = typeof item === 'string' ? [item] : [item?.id, item?.nomM, item?.nomF, item?.name];
        return aliases.some((a) => FALLBACK_REVIEWER_KEYWORDS.some((kw) => foldValidationTag(a).includes(kw)));
      })
      .map(extractValidationTagId)
      .filter(Boolean);
  }

  const parsedHours = Number(raw.autoValidateHours);
  return {
    reviewerTags: Array.from(new Set(reviewerTags)),
    channelId: typeof raw.channelId === 'string' ? raw.channelId.trim() : '',
    approvalMode: raw.approvalMode === 'first_peer' ? 'first_peer' : DEFAULT_APPROVAL_MODE,
    autoValidateHours: ALLOWED_AUTO_VALIDATE_HOURS.includes(parsedHours) ? parsedHours : DEFAULT_AUTO_VALIDATE_HOURS
  };
}

/** Formate un badge pour affichage inclusif `nomM / nomF` (ex. `Communiquant / Communicante`). */
export function formatValidationTagDisplay(tagKey, tagsDisponibles = []) {
  const index = buildTagIndex(tagsDisponibles);
  const obj = index.get(foldValidationTag(extractValidationTagId(tagKey)));
  if (!obj || typeof obj === 'string') return extractValidationTagId(tagKey);
  const m = String(obj.nomM || obj.name || obj.id || '').trim();
  const f = String(obj.nomF || '').trim();
  if (m && f && foldValidationTag(m) !== foldValidationTag(f)) return `${m} / ${f}`;
  return m || f || extractValidationTagId(tagKey);
}

/** Vérifie si le profil effectif peut configurer le circuit de validation (respecte le Simulateur de vue). */
export function canManageStudioValidationConfigClient(opts = {}) {
  const profile = opts.profileData;
  if (!profile || typeof profile !== 'object') return false;
  if (profile.isSimulated !== true && profile.isSystemAdmin === true) return true;
  if (canManageStudioSettingsClient(opts)) return true;
  const role = foldValidationTag(profile.role);
  return ['mestre', 'admin', 'bureau', 'super-admin'].includes(role);
}

/** Vérifie si l'utilisateur peut forcer la validation (auteur, Mestre, Admin ou Super-Admin). */
export function canForceApproveStudioPublication({ uid, profileData, redacteurId }) {
  if (uid && redacteurId && uid === redacteurId) return true;
  if (profileData?.isSimulated !== true && profileData?.isSystemAdmin === true) return true;
  const role = foldValidationTag(profileData?.role);
  const official = foldValidationTag(profileData?.roleOfficiel);
  return FORCE_APPROVE_ROLES.includes(role) || FORCE_APPROVE_ROLES.includes(official);
}
