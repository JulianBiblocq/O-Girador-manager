/**
 * Utilitaires purs pour le Mode Studio du Trombinoscope :
 * filtrage des portraits manquants, normalisation d'image recadrée,
 * résolution de propriété élève/parent et comparateur mémoïsé des vignettes.
 */

import { isMemberArchived } from '../../utils/memberUtils.js';
import { filterUserAssignedTags } from '../../utils/tagUtils.js';
import {
  getEffectiveMemberTags,
  isInstitutionalTag,
  getCanonicalTagKey
} from './trombinoscopeUtils.js';

/** Indique si un adhérent actif n'a ni photo ni verrou « Rester sans photo ». */
export function isMemberMissingPhoto(member) {
  return Boolean(member) && !member.photoURL && member.noTrombiPhoto !== true && !isMemberArchived(member);
}

/** Compte les membres affichables sans portrait et sans refus de photo. */
export function countMissingTrombiPhotos(members = []) {
  return (members || []).reduce((acc, m) => (isMemberMissingPhoto(m) ? acc + 1 : acc), 0);
}

/** Filtre la liste selon l'option Studio « Sans photo ». */
export function filterMembersForStudio(members = [], { studioMode = false, onlyMissingPhotos = false } = {}) {
  if (!studioMode || !onlyMissingPhotos) return members || [];
  return (members || []).filter((m) => isMemberMissingPhoto(m));
}

/** Vérifie si l'acteur est le membre lui-même ou le parent gestionnaire de l'enfant. */
export function isMemberOwnerOrParent(actorUid, targetMember) {
  const cleanActor = String(actorUid || '').trim();
  const targetUid = String(targetMember?.id || targetMember?.uid || '').trim();
  if (!cleanActor || !targetUid) return false;
  if (cleanActor === targetUid) return true;
  return targetMember?.isDependent === true && String(targetMember?.managedBy || '').trim() === cleanActor;
}

/** Construit l'objet acteur normalisé pour l'évaluation RBAC du Mode Studio. */
export function buildPhotoActor(resolvedProfile, effectiveUid, currentGroupId) {
  const uid = String(effectiveUid || resolvedProfile?.uid || resolvedProfile?.id || '').trim();
  return {
    ...(resolvedProfile || {}),
    uid,
    id: uid,
    groupId: resolvedProfile?.groupId || currentGroupId || ''
  };
}

async function readBlobAsDataUrl(blob) {
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(blob);
    });
  }
  if (typeof blob?.arrayBuffer === 'function' && typeof btoa === 'function') {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) {
      bin += String.fromCharCode(bytes[i]);
    }
    return `data:${blob.type || 'image/jpeg'};base64,${btoa(bin)}`;
  }
  throw new Error('FileReader indisponible dans cet environnement.');
}

/** Convertit la sortie de `CordelImageEditor` (data-URL ou Blob/File) en data-URL JPEG/WebP prête pour l'upload. */
export async function normalizeCroppedImageToBase64(croppedOutput, cropToSquareFn) {
  if (!croppedOutput) return '';
  if (typeof croppedOutput === 'string') {
    const trimmed = croppedOutput.trim();
    if (/^data:image\/(?:jpeg|webp);base64,/i.test(trimmed)) return trimmed;
    if (typeof cropToSquareFn === 'function') {
      const converted = await cropToSquareFn(trimmed, 512);
      if (converted) return converted;
    }
    return trimmed;
  }

  if (typeof Blob !== 'undefined' && croppedOutput instanceof Blob) {
    if (typeof cropToSquareFn === 'function' && typeof Image !== 'undefined') {
      const converted = await cropToSquareFn(croppedOutput, 512);
      if (typeof converted === 'string' && converted.startsWith('data:image/')) {
        return converted;
      }
    }
    return readBlobAsDataUrl(croppedOutput);
  }
  return '';
}

/** Collecte et déduplique les tags d'un membre avant filtrage des badges génériques. */
export function collectUniqueMemberTags(member, tagsDisponibles = []) {
  if (!member) return [];
  const effectiveTags = getEffectiveMemberTags(member);
  const assignedFromConfig = filterUserAssignedTags(effectiveTags, tagsDisponibles);
  const seen = new Set();
  const resultList = [];
  const addTag = (tag) => {
    const key = getCanonicalTagKey(tag);
    if (key && !seen.has(key)) {
      seen.add(key);
      resultList.push(tag);
    }
  };
  assignedFromConfig.forEach(addTag);
  (Array.isArray(member.tags) ? member.tags : []).forEach(addTag);
  effectiveTags.forEach((tag) => {
    if (isInstitutionalTag(tag)) addTag(tag);
  });
  return resultList;
}

/** Détecte si le membre appartient au Bureau ou au Conseil d'Administration. */
export function isMemberBureauOrCa(role, tags = []) {
  if (['bureau', 'ca', 'admin', 'super-admin', 'president', 'tresorier', 'secretaire'].includes(role)) {
    return true;
  }
  return (Array.isArray(tags) ? tags : []).some((tg) =>
    /bureau|ca|president|président|tresorier|trésorier/i.test(String(tg).replace(/\./g, ''))
  );
}

/** Comparateur `React.memo` de `MemberStampCard` incluant l'état Studio et les verrous photo. */
export function areMemberStampPropsEqual(p, n) {
  return (
    p.member.id === n.member.id &&
    p.isOnline === n.isOnline &&
    p.isCurrentUser === n.isCurrentUser &&
    p.canSeePushStatus === n.canSeePushStatus &&
    p.locale === n.locale &&
    Boolean(p.member.fcmTokens?.length) === Boolean(n.member.fcmTokens?.length) &&
    p.pupitreColor === n.pupitreColor &&
    p.member.photoURL === n.member.photoURL &&
    p.member.noTrombiPhoto === n.member.noTrombiPhoto &&
    p.member.noTrombiPhotoBy === n.member.noTrombiPhotoBy &&
    p.member.photoUpdatedByUid === n.member.photoUpdatedByUid &&
    p.member.prenom === n.member.prenom &&
    p.member.nom === n.member.nom &&
    p.member.surnom === n.member.surnom &&
    p.member.role === n.member.role &&
    p.member.instrument === n.member.instrument &&
    p.member.instrumentPrincipal === n.member.instrumentPrincipal &&
    p.member.primaryPupitreId === n.member.primaryPupitreId &&
    p.member.niveau === n.member.niveau &&
    p.member.level === n.member.level &&
    p.member.isLeadSinger === n.member.isLeadSinger &&
    p.member.isDependent === n.member.isDependent &&
    p.member.dateNaissance === n.member.dateNaissance &&
    p.member.afficherDateNaissance === n.member.afficherDateNaissance &&
    p.studio?.studioMode === n.studio?.studioMode &&
    p.studio?.canAccessStudio === n.studio?.canAccessStudio &&
    p.studio?.busyMemberId === n.studio?.busyMemberId &&
    p.studio?.actor?.uid === n.studio?.actor?.uid &&
    JSON.stringify(p.member.tags) === JSON.stringify(n.member.tags) &&
    JSON.stringify(p.member.secondaryBadges) === JSON.stringify(n.member.secondaryBadges)
  );
}
