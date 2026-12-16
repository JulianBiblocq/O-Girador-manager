/**
 * Miroir Mode Démo (100 % local, sans réseau) pour la Cloud Function `manageTrombinoscopePhoto`.
 * Reproduit les 3 actions (`uploadPhoto`, `removePhoto`, `setPhotoOptOut`),
 * le contrôle RBAC (`trombiPhotoPermissions.js`) et la notification interne membre / parent.
 */

import {
  getDemoAuthUser,
  getDemoProfileData,
  getDemoDoc,
  updateDemoDoc
} from './demoManager.js';
import { makeDemoError } from './demoLutherieSimulatorHelper.js';
import {
  canUseTrombiStudio,
  canUploadMemberTrombiPhoto,
  canRemoveMemberTrombiPhoto,
  canToggleMemberTrombiOptOut
} from '../utils/trombiPhotoPermissions.js';
import {
  validateDemoImageBase64,
  findDemoAssociation,
  createDemoPhotoNotification
} from './demoTrombinoscopePhotoUtils.js';

/** Point d'entrée Mode Démo de `manageTrombinoscopePhoto`. */
export function simulateDemoTrombinoscopePhoto(payload = {}) {
  const demoUser = getDemoAuthUser();
  const caller = (demoUser?.uid && getDemoDoc('users', demoUser.uid)) || getDemoProfileData();
  const callerUid = String(demoUser?.uid || caller?.uid || caller?.id || '').trim();
  if (!callerUid || !caller) {
    throw makeDemoError('unauthenticated', 'Authentification requise (Mode Démo).');
  }

  const action = String(payload?.action || '').trim();
  const targetUid = String(payload?.targetUid || '').trim();
  if (!action || !targetUid) {
    throw makeDemoError('invalid-argument', 'Paramètres action et targetUid requis (Mode Démo).');
  }

  const target = getDemoDoc('users', targetUid);
  if (!target) {
    throw makeDemoError('not-found', 'Membre cible introuvable (Mode Démo).');
  }

  const groupId = target.groupId || caller.groupId;
  const assoc = findDemoAssociation(groupId);
  const isStudioAuthorized = canUseTrombiStudio(caller, assoc?.permissionsMatrice);
  const isOwnerOrParent =
    callerUid === targetUid ||
    (target.isDependent === true && String(target.managedBy || '').trim() === callerUid);
  const actorName = `${caller.prenom || ''} ${caller.nom || ''}`.trim() || 'Membre';
  const nowIso = new Date().toISOString();
  const clearPhotoPatch = {
    photoURL: '',
    photoUpdatedAt: nowIso,
    photoUpdatedByUid: null,
    photoUpdatedByName: null
  };

  if (action === 'uploadPhoto') {
    if (!canUploadMemberTrombiPhoto({ actor: caller, targetMember: target, isStudioAuthorized })) {
      throw makeDemoError('permission-denied', 'Modification de photo refusée (Mode Démo).');
    }
    const cleanDataUrl = validateDemoImageBase64(payload.imageBase64);
    updateDemoDoc('users', targetUid, {
      photoURL: cleanDataUrl,
      photoUpdatedAt: nowIso,
      photoUpdatedByUid: callerUid,
      photoUpdatedByName: actorName,
      noTrombiPhoto: false,
      noTrombiPhotoBy: null,
      noTrombiPhotoSetByUid: null
    });
    if (!isOwnerOrParent) {
      createDemoPhotoNotification({ callerUid, caller, targetUid, target, groupId });
    }
    return { ok: true, demo: true, action, targetUid, photoURL: cleanDataUrl };
  }

  if (action === 'removePhoto') {
    if (!canRemoveMemberTrombiPhoto({ actor: caller, targetMember: target, isStudioAuthorized })) {
      throw makeDemoError('permission-denied', 'Suppression de photo refusée (Mode Démo).');
    }
    updateDemoDoc('users', targetUid, clearPhotoPatch);
    return { ok: true, demo: true, action, targetUid, photoURL: '' };
  }

  if (action === 'setPhotoOptOut') {
    if (typeof payload.optOut !== 'boolean') {
      throw makeDemoError('invalid-argument', 'Le paramètre optOut doit être un booléen (Mode Démo).');
    }
    if (!canToggleMemberTrombiOptOut({ actor: caller, targetMember: target, isStudioAuthorized, nextOptOut: payload.optOut })) {
      throw makeDemoError('permission-denied', 'Modification du verrou photo refusée (Mode Démo).');
    }
    const optOutPatch = payload.optOut
      ? {
          ...clearPhotoPatch,
          noTrombiPhoto: true,
          noTrombiPhotoBy: isOwnerOrParent ? 'self' : 'photographer',
          noTrombiPhotoSetByUid: callerUid,
          noTrombiPhotoUpdatedAt: nowIso
        }
      : {
          noTrombiPhoto: false,
          noTrombiPhotoBy: null,
          noTrombiPhotoSetByUid: null,
          noTrombiPhotoUpdatedAt: nowIso
        };
    updateDemoDoc('users', targetUid, optOutPatch);
    return { ok: true, demo: true, action, targetUid, optOut: payload.optOut };
  }

  throw makeDemoError('invalid-argument', `Action manageTrombinoscopePhoto inconnue : ${action}`);
}
