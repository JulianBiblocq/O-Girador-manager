/**
 * Exécuteurs partagés d'actions portrait (confirmation Cordel + appel `trombiPhotoService`)
 * réutilisés entre le Mode Studio du Trombinoscope et « Mon Profil ».
 */

import { canUploadMemberTrombiPhoto, canRemoveMemberTrombiPhoto, canToggleMemberTrombiOptOut } from '../../utils/trombiPhotoPermissions';
import { uploadTrombiPhoto, removeTrombiPhoto, setTrombiPhotoOptOut } from '../../services/trombiPhotoService';
import { normalizeCroppedImageToBase64 } from './trombiStudioHelpers';

/** Calcule les autorisations Studio d'une vignette pour `StampStudioOverlay`. */
export function resolveStampStudioPermissions(actor, member) {
  return {
    canUpload: canUploadMemberTrombiPhoto({ actor, targetMember: member, isStudioAuthorized: true }),
    canRemove: canRemoveMemberTrombiPhoto({ actor, targetMember: member, isStudioAuthorized: true }),
    canSetOptOut: canToggleMemberTrombiOptOut({ actor, targetMember: member, isStudioAuthorized: true, nextOptOut: true }),
    canUnlockOptOut: canToggleMemberTrombiOptOut({ actor, targetMember: member, isStudioAuthorized: true, nextOptOut: false })
  };
}

/** Exécute le retrait d'un portrait après confirmation modale Cordel. */
export async function executeConfirmedPhotoRemoval({
  targetUid,
  memberName = '',
  confirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  isSimulating,
  showToast,
  t,
  onSuccess
}) {
  if (!targetUid) return false;
  const resolvedName = memberName || t('trombiUi.memberFallback');
  const confirmed = await confirm({
    title: title || t('trombiUi.removePhotoConfirmTitle'),
    message: message || t('trombiUi.removePhotoConfirmMsg', { name: resolvedName }),
    confirmLabel: confirmLabel || t('trombiUi.removePhotoConfirmBtn'),
    cancelLabel: cancelLabel || t('common.cancel'),
    variant: 'danger'
  });
  if (!confirmed) return false;

  const res = await removeTrombiPhoto({
    targetUid,
    isSimulating,
    showToast,
    blockedMessage: t('trombiUi.simulationWriteBlocked')
  });
  if (res?.blocked) return false;
  onSuccess?.();
  showToast(t('trombiUi.photoRemovedSuccess'), 'success');
  return true;
}

/** Exécute la bascule du verrou « Rester sans photo » avec confirmation si une photo existe. */
export async function executePhotoOptOutToggle({
  targetUid,
  memberName = '',
  wantOptOut,
  hasExistingPhoto,
  confirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  isSimulating,
  showToast,
  t,
  onSuccess
}) {
  if (!targetUid) return false;
  if (wantOptOut && hasExistingPhoto) {
    const resolvedName = memberName || t('trombiUi.memberFallback');
    const confirmed = await confirm({
      title: title || t('trombiUi.optOutWithPhotoConfirmTitle'),
      message: message || t('trombiUi.optOutWithPhotoConfirmMsg', { name: resolvedName }),
      confirmLabel: confirmLabel || t('trombiUi.optOutWithPhotoConfirmBtn'),
      cancelLabel: cancelLabel || t('common.cancel'),
      variant: 'warning'
    });
    if (!confirmed) return false;
  }

  const res = await setTrombiPhotoOptOut({
    targetUid,
    optOut: wantOptOut,
    isSimulating,
    showToast,
    blockedMessage: t('trombiUi.simulationWriteBlocked')
  });
  if (res?.blocked) return false;
  onSuccess?.();
  showToast(t(wantOptOut ? 'trombiUi.optOutEnabledSuccess' : 'trombiUi.optOutDisabledSuccess'), 'success');
  return true;
}

/** Normalise une image recadrée et l'envoie vers `manageTrombinoscopePhoto`. */
export async function executeStudioCroppedUpload({
  croppedOutput,
  cropImageToSquareCover,
  targetUid,
  actor,
  isSimulating,
  showToast,
  t,
  onSuccess
}) {
  const imageBase64 = await normalizeCroppedImageToBase64(croppedOutput, cropImageToSquareCover);
  if (!imageBase64) throw new Error('Image vide');
  const res = await uploadTrombiPhoto({
    targetUid,
    imageBase64,
    isSimulating,
    showToast,
    blockedMessage: t('trombiUi.simulationWriteBlocked')
  });
  if (res?.blocked) return false;
  const actorName = `${actor?.prenom || ''} ${actor?.nom || ''}`.trim() || t('trombiUi.memberFallback');
  onSuccess?.({
    photoURL: res?.photoURL || imageBase64,
    photoUpdatedByUid: actor?.uid || null,
    photoUpdatedByName: actorName,
    noTrombiPhoto: false,
    noTrombiPhotoBy: null
  });
  showToast(t('trombiUi.photoUpdatedSuccess'), 'success');
  return true;
}

/** Construit le patch local après bascule du verrou « Rester sans photo ». */
export function buildOptOutLocalPatch(wantOptOut, isSelf) {
  if (!wantOptOut) {
    return { noTrombiPhoto: false, noTrombiPhotoBy: null };
  }
  return {
    photoURL: '',
    photoUpdatedByUid: null,
    photoUpdatedByName: null,
    noTrombiPhoto: true,
    noTrombiPhotoBy: isSelf ? 'self' : 'photographer'
  };
}
