import { useState, useMemo, useCallback } from 'react';
import { useViewSimulator } from '../../context/ViewSimulatorContext';
import useConfirm from '../../hooks/useConfirm';
import { canUseTrombiStudio } from '../../utils/trombiPhotoPermissions';
import { useTrombinoscopePhotoActions } from './useTrombinoscopePhotoActions';
import { buildPhotoActor, countMissingTrombiPhotos, isMemberOwnerOrParent } from './trombiStudioHelpers';
import {
  buildOptOutLocalPatch,
  executeConfirmedPhotoRemoval,
  executePhotoOptOutToggle,
  executeStudioCroppedUpload
} from './trombiStudioRunners';

/**
 * Hook d'orchestration du Mode Studio du Trombinoscope :
 * gère les droits effectifs (Simulateur de vue inclus), la file « Sans photo »
 * et les opérations upload / retrait / verrou RGPD via `trombiPhotoService`.
 */
export function useTrombinoscopeStudio({ memberState, profileData, showToast, t }) {
  const {
    members,
    setMembers,
    effectiveUid,
    effectivePhotoURL,
    currentGroupId,
    permissionsMatrice
  } = memberState;

  const { effectiveProfile, isSimulating } = useViewSimulator();
  const confirm = useConfirm();
  const photoActions = useTrombinoscopePhotoActions({ effectivePhotoURL, showToast, t });
  const [studioMode, setStudioMode] = useState(false);
  const [onlyMissingPhotos, setOnlyMissingPhotos] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState(null);

  const resolvedProfile = isSimulating && effectiveProfile ? effectiveProfile : profileData;
  const actor = useMemo(
    () => buildPhotoActor(resolvedProfile, effectiveUid, currentGroupId),
    [resolvedProfile, effectiveUid, currentGroupId]
  );
  const canAccessStudio = useMemo(() => canUseTrombiStudio(actor, permissionsMatrice), [actor, permissionsMatrice]);

  // Réinitialise automatiquement le Mode Studio dès que les droits effectifs disparaissent
  const [prevCanAccess, setPrevCanAccess] = useState(canAccessStudio);
  if (prevCanAccess !== canAccessStudio) {
    setPrevCanAccess(canAccessStudio);
    if (!canAccessStudio) {
      setStudioMode(false);
      setOnlyMissingPhotos(false);
    }
  }

  const updateStudioMode = useCallback((nextOrUpdater) => {
    setStudioMode((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : Boolean(nextOrUpdater);
      if (!next) setOnlyMissingPhotos(false);
      return next;
    });
  }, []);

  const missingPhotosCount = useMemo(() => countMissingTrombiPhotos(members), [members]);

  const patchMemberLocal = useCallback((targetUid, patch) => {
    setMembers((prev) => prev.map((m) => (m.id === targetUid ? { ...m, ...patch } : m)));
  }, [setMembers]);

  const runBusyAction = useCallback(async (targetUid, errorContext, task) => {
    setBusyMemberId(targetUid);
    try {
      await task();
    } catch (err) {
      console.error(`TrombiStudio - ${errorContext} :`, err);
      showToast(t('trombiUi.photoActionError'), 'error');
    } finally {
      setBusyMemberId(null);
    }
  }, [showToast, t]);

  const handleConfirmCroppedImage = useCallback(async (croppedOutput) => {
    const targetMember = photoActions.targetMemberRef.current || photoActions.activeTargetMember;
    const targetUid = String(targetMember?.id || effectiveUid || '').trim();
    photoActions.closeEditor();
    if (!targetUid) return;

    await runBusyAction(targetUid, 'Erreur upload portrait', () =>
      executeStudioCroppedUpload({
        croppedOutput,
        cropImageToSquareCover: photoActions.cropImageToSquareCover,
        targetUid,
        actor,
        isSimulating,
        showToast,
        t,
        onSuccess: (patch) => patchMemberLocal(targetUid, patch)
      })
    );
  }, [photoActions, effectiveUid, runBusyAction, actor, isSimulating, showToast, t, patchMemberLocal]);

  const handleRemoveMemberPhoto = useCallback(async (targetMember) => {
    if (!targetMember?.id) return;
    const memberName = `${targetMember.prenom || ''} ${targetMember.nom || ''}`.trim();
    await runBusyAction(targetMember.id, 'Erreur retrait portrait', () =>
      executeConfirmedPhotoRemoval({
        targetUid: targetMember.id,
        memberName,
        confirm,
        isSimulating,
        showToast,
        t,
        onSuccess: () => patchMemberLocal(targetMember.id, { photoURL: '', photoUpdatedByUid: null, photoUpdatedByName: null })
      })
    );
  }, [confirm, isSimulating, patchMemberLocal, runBusyAction, showToast, t]);

  const handleToggleMemberOptOut = useCallback(async (targetMember, nextOptOut) => {
    if (!targetMember?.id) return;
    const wantOptOut = Boolean(nextOptOut);
    const memberName = `${targetMember.prenom || ''} ${targetMember.nom || ''}`.trim();
    const isSelf = isMemberOwnerOrParent(actor.uid, targetMember);
    await runBusyAction(targetMember.id, 'Erreur verrou sans photo', () =>
      executePhotoOptOutToggle({
        targetUid: targetMember.id,
        memberName,
        wantOptOut,
        hasExistingPhoto: Boolean(targetMember.photoURL),
        confirm,
        isSimulating,
        showToast,
        t,
        onSuccess: () => patchMemberLocal(targetMember.id, buildOptOutLocalPatch(wantOptOut, isSelf))
      })
    );
  }, [actor.uid, confirm, isSimulating, patchMemberLocal, runBusyAction, showToast, t]);

  return {
    actor,
    canAccessStudio,
    studioMode,
    setStudioMode: updateStudioMode,
    onlyMissingPhotos,
    setOnlyMissingPhotos,
    missingPhotosCount,
    busyMemberId,
    photoActions,
    triggerCameraCapture: photoActions.openCameraForMember,
    triggerFileImport: photoActions.openFileImportForMember,
    handleConfirmCroppedImage,
    handleRemoveMemberPhoto,
    handleToggleMemberOptOut
  };
}
