import React, { useState, useCallback } from 'react';
import useConfirm from '../../hooks/useConfirm';
import { useViewSimulator } from '../../context/ViewSimulatorContext';
import { showCordelToast } from '../../utils/cordelToastBus';
import { executeConfirmedPhotoRemoval, executePhotoOptOutToggle } from '../trombinoscope/trombiStudioRunners';

/**
 * Barre d'actions portrait de « Mon Profil » :
 * import fichier, selfie, retrait en 1 clic et verrou « Rester sans photo ».
 */
export default function ProfileAvatarActionsBar({
  targetUid,
  hasCustomPhoto,
  isOptOut,
  uploadingPhoto,
  saving,
  handlePhotoSelected,
  onLocalPhotoPatch,
  t
}) {
  const confirm = useConfirm();
  const { isSimulating } = useViewSimulator();
  const [isBusy, setIsBusy] = useState(false);
  const disabled = Boolean(uploadingPhoto || saving || isBusy);

  const handleRemoveMyPhoto = useCallback(async () => {
    if (!targetUid || disabled) return;
    setIsBusy(true);
    try {
      await executeConfirmedPhotoRemoval({
        targetUid,
        confirm,
        title: t('trombiUi.removePhotoConfirmTitle'),
        message: t('profileUi.removeMyPhotoConfirmMsg'),
        confirmLabel: t('trombiUi.removePhotoConfirmBtn'),
        cancelLabel: t('common.cancel'),
        isSimulating,
        showToast: showCordelToast,
        t,
        onSuccess: () => onLocalPhotoPatch?.({ photoURL: '' })
      });
    } catch (err) {
      console.error('ProfileAvatarActionsBar - Erreur retrait photo :', err);
      showCordelToast(t('trombiUi.photoActionError'), 'error');
    } finally {
      setIsBusy(false);
    }
  }, [targetUid, disabled, confirm, t, isSimulating, onLocalPhotoPatch]);

  const handleToggleOptOut = useCallback(async (e) => {
    const nextOptOut = e.target.checked;
    if (!targetUid || disabled) return;
    setIsBusy(true);
    try {
      await executePhotoOptOutToggle({
        targetUid,
        wantOptOut: nextOptOut,
        hasExistingPhoto: hasCustomPhoto,
        confirm,
        title: t('trombiUi.optOutWithPhotoConfirmTitle'),
        message: t('profileUi.optOutProfileConfirmMsg'),
        confirmLabel: t('trombiUi.optOutWithPhotoConfirmBtn'),
        cancelLabel: t('common.cancel'),
        isSimulating,
        showToast: showCordelToast,
        t,
        onSuccess: () => onLocalPhotoPatch?.(nextOptOut ? { photoURL: '', noTrombiPhoto: true } : { noTrombiPhoto: false })
      });
    } catch (err) {
      console.error('ProfileAvatarActionsBar - Erreur verrou sans photo :', err);
      showCordelToast(t('trombiUi.photoActionError'), 'error');
    } finally {
      setIsBusy(false);
    }
  }, [targetUid, disabled, hasCustomPhoto, confirm, t, isSimulating, onLocalPhotoPatch]);

  const labelBtnClass =
    'relative overflow-hidden text-[10px] font-black uppercase tracking-widest bg-cordel-bg border border-encre-noire px-3 py-1.5 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_var(--color-cordel-encre)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-95 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1 select-none';

  return (
    <div className="flex flex-col items-center xl:items-end gap-2 w-full">
      {!hasCustomPhoto && !isOptOut && (
        <div className="bg-cordel-bg-light/90 border border-dashed border-cordel-master-dark/25 p-2 rounded-[6px] text-center xl:text-right w-full max-w-md">
          <p className="text-[10px] text-cordel-master-dark font-semibold leading-relaxed">
            💡 <span className="font-extrabold text-cordel-wood">{t('userProfile.photoTipTitle')}</span> {t('userProfile.photoTipDesc')}
          </p>
        </div>
      )}

      <div className="flex flex-wrap justify-center xl:justify-end gap-2 max-w-full">
        <label className={labelBtnClass}>
          📸 {uploadingPhoto ? '⏳ ' + t('userProfile.uploading') : t('userProfile.changePhoto')}
          <input type="file" accept="image/*,.heic,.heif" disabled={disabled} onChange={handlePhotoSelected} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
        </label>
        <label className={labelBtnClass}>
          📷 {t('userProfile.takePhoto')}
          <input type="file" accept="image/*" capture="user" disabled={disabled} onChange={handlePhotoSelected} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
        </label>
        {hasCustomPhoto && (
          <button
            type="button"
            disabled={disabled}
            onClick={handleRemoveMyPhoto}
            className="text-[10px] font-black uppercase tracking-widest bg-[var(--color-cordel-rouge)] text-white border border-encre-noire px-3 py-1.5 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_var(--color-cordel-encre)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-110 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1 select-none"
          >
            🗑️ {t('profileUi.removeMyPhotoBtn')}
          </button>
        )}
      </div>

      <label className="flex items-start gap-2 max-w-md text-left cursor-pointer select-none pt-0.5">
        <input type="checkbox" disabled={disabled} checked={isOptOut} onChange={handleToggleOptOut} className="mt-0.5 accent-[var(--color-cordel-ocre)] cursor-pointer shrink-0" />
        <span className="flex flex-col gap-0.5 min-w-0">
          <span className="text-[10.5px] font-black text-encre-noire leading-tight">🔒 {t('profileUi.optOutProfileLabel')}</span>
          <span className="text-[9.5px] font-semibold text-cordel-master-dark/75 leading-snug">{t('trombiUi.optOutToggleSubtext')}</span>
        </span>
      </label>
    </div>
  );
}
