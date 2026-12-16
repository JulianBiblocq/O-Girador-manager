import React from 'react';
import {
  canUploadMemberTrombiPhoto,
  canRemoveMemberTrombiPhoto,
  canToggleMemberTrombiOptOut
} from '../../utils/trombiPhotoPermissions';
import { isMemberOwnerOrParent } from './trombiStudioHelpers';

/**
 * Barre de contrôle du portrait dans la fiche membre détaillée :
 * contrôle complet pour l'élève/parent et prise de vue unitaire pour photographe/Mestre/Admin.
 */
export default function MemberPhotoControlBar({ member, studio, t }) {
  if (!member || !studio) return null;

  const actor = studio.actor;
  const isOwnerOrParent = isMemberOwnerOrParent(actor?.uid, member);
  const canAccessStudio = Boolean(studio.canAccessStudio);
  if (!isOwnerOrParent && !canAccessStudio) return null;

  const isBusy = studio.busyMemberId === member.id;
  const hasPhoto = Boolean(member.photoURL);
  const isOptOut = member.noTrombiPhoto === true;
  const addedByThirdParty =
    hasPhoto &&
    Boolean(member.photoUpdatedByUid) &&
    member.photoUpdatedByUid !== member.id &&
    member.photoUpdatedByUid !== actor?.uid;

  const canUpload = canUploadMemberTrombiPhoto({ actor, targetMember: member, isStudioAuthorized: canAccessStudio });
  const canRemove = canRemoveMemberTrombiPhoto({ actor, targetMember: member, isStudioAuthorized: canAccessStudio });
  const canToggleOptOut = canToggleMemberTrombiOptOut({
    actor,
    targetMember: member,
    isStudioAuthorized: canAccessStudio,
    nextOptOut: !isOptOut
  });

  const actionBtn =
    'px-2.5 py-1.5 rounded border border-encre-noire text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all shadow-[1.5px_1.5px_0px_0px_var(--color-cordel-encre)] active:shadow-none disabled:opacity-50';

  return (
    <div className="w-full p-2.5 rounded-md border border-dashed border-cordel-master-dark/30 bg-cordel-bg/70 flex flex-col gap-2 text-left">
      {isOwnerOrParent && addedByThirdParty && (
        <p className="text-[10px] font-bold text-cordel-master-dark/85 leading-snug">
          📸 {t('trombiUi.portraitAddedBy', { name: member.photoUpdatedByName || t('trombiUi.photographerFallback') })}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {canUpload && (
          <>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => studio.triggerCameraCapture(member)}
              className={`${actionBtn} bg-[var(--color-cordel-vert)] text-white`}
            >
              📸 {isOwnerOrParent ? t('trombiUi.btnTakeOrChangePhoto') : t('trombiUi.btnStudioShoot')}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => studio.triggerFileImport(member)}
              className={`${actionBtn} bg-cordel-bg-light text-encre-noire`}
            >
              🖼️ {t('trombiUi.btnImportPhoto')}
            </button>
          </>
        )}

        {hasPhoto && canRemove && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => studio.handleRemoveMemberPhoto(member)}
            className={`${actionBtn} bg-[var(--color-cordel-rouge)] text-white`}
          >
            🗑️ {isOwnerOrParent ? t('trombiUi.btnRemovePhoto') : t('trombiUi.btnRemoveShort')}
          </button>
        )}

        {!isOwnerOrParent && !canUpload && hasPhoto && (
          <span className="text-[10px] font-bold text-cordel-master-dark/75">
            👤 {t('trombiUi.personalPhotoProtectedHint')}
          </span>
        )}
      </div>

      {isOwnerOrParent ? (
        <label className="flex items-start gap-2 pt-1 border-t border-dashed border-cordel-master-dark/20 cursor-pointer select-none">
          <input
            type="checkbox"
            disabled={isBusy}
            checked={isOptOut}
            onChange={(e) => studio.handleToggleMemberOptOut(member, e.target.checked)}
            className="mt-0.5 accent-[var(--color-cordel-ocre)] cursor-pointer shrink-0"
          />
          <span className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[11px] font-black text-encre-noire leading-tight">
              🔒 {t('trombiUi.optOutToggleLabel')}
            </span>
            <span className="text-[9.5px] font-semibold text-cordel-master-dark/75 leading-snug">
              {t('trombiUi.optOutToggleSubtext')}
            </span>
          </span>
        </label>
      ) : (
        canToggleOptOut && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => studio.handleToggleMemberOptOut(member, !isOptOut)}
            className="self-center px-2.5 py-1 rounded border border-encre-noire/60 bg-cordel-bg-light text-[10px] font-bold text-encre-noire cursor-pointer hover:brightness-95 disabled:opacity-50"
          >
            {isOptOut ? `↺ ${t('trombiUi.btnUnlockNoPhoto')}` : `🔒 ${t('trombiUi.btnMarkNoPhoto')}`}
          </button>
        )
      )}
    </div>
  );
}
