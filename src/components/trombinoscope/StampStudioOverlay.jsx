import React from 'react';
import { resolveStampStudioPermissions } from './trombiStudioRunners';

/**
 * Calque d'actions rapides superposé aux vignettes en « Mode Studio » :
 * prise de vue arrière, import de fichier, retrait en 1 clic ou verrou sans photo.
 */
export default function StampStudioOverlay({ member, studio, t }) {
  if (!studio?.studioMode || !studio?.canAccessStudio || !member) return null;

  const actor = studio.actor;
  const isBusy = studio.busyMemberId === member.id;
  const hasPhoto = Boolean(member.photoURL);
  const isOptOut = member.noTrombiPhoto === true;
  const { canUpload, canRemove, canSetOptOut, canUnlockOptOut } = resolveStampStudioPermissions(actor, member);

  const stopAndRun = (e, fn) => {
    e.stopPropagation();
    if (!isBusy && typeof fn === 'function') fn();
  };

  const stopKeyDown = (e) => {
    e.stopPropagation();
  };

  const btnBase =
    'px-1.5 py-1 rounded border border-white/50 text-[10px] font-black leading-none text-white cursor-pointer active:scale-95 disabled:opacity-50';

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onKeyDown={stopKeyDown}
      className="absolute inset-x-0 bottom-0 z-30 p-1 bg-black/75 backdrop-blur-xs flex flex-wrap items-center justify-center gap-1 select-none"
    >
      {isOptOut ? (
        canUnlockOptOut ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={(e) => stopAndRun(e, () => studio.handleToggleMemberOptOut(member, false))}
            onKeyDown={stopKeyDown}
            title={t('trombiUi.studioUnlockNoPhotoTitle')}
            className={`${btnBase} bg-[var(--color-cordel-ocre)]`}
          >
            🔒 {t('trombiUi.studioNoPhotoBadge')} ↺
          </button>
        ) : (
          <span className="px-1.5 py-0.5 rounded bg-black/70 border border-white/30 text-[9px] font-black text-white">
            🔒 {t('trombiUi.studioNoPhotoBadge')}
          </span>
        )
      ) : !hasPhoto ? (
        <>
          {canUpload && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={(e) => stopAndRun(e, () => studio.triggerCameraCapture(member))}
                onKeyDown={stopKeyDown}
                title={t('trombiUi.studioBtnPhoto')}
                className={`${btnBase} bg-[var(--color-cordel-vert)]`}
              >
                📸 {t('trombiUi.studioBtnPhoto')}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={(e) => stopAndRun(e, () => studio.triggerFileImport(member))}
                onKeyDown={stopKeyDown}
                title={t('trombiUi.studioBtnFile')}
                className={`${btnBase} bg-[var(--color-cordel-bleu-ardoise)]`}
              >
                🖼️ {t('trombiUi.studioBtnFile')}
              </button>
            </>
          )}
          {canSetOptOut && (
            <button
              type="button"
              disabled={isBusy}
              onClick={(e) => stopAndRun(e, () => studio.handleToggleMemberOptOut(member, true))}
              onKeyDown={stopKeyDown}
              title={t('trombiUi.studioSetNoPhotoTitle')}
              className={`${btnBase} bg-[var(--color-cordel-ocre)]`}
            >
              🔒
            </button>
          )}
        </>
      ) : canUpload ? (
        <>
          <span className="text-[10px] leading-none" aria-hidden="true">✅</span>
          <button
            type="button"
            disabled={isBusy}
            onClick={(e) => stopAndRun(e, () => studio.triggerCameraCapture(member))}
            onKeyDown={stopKeyDown}
            title={t('trombiUi.studioRetakeTitle')}
            className={`${btnBase} bg-[var(--color-cordel-vert)]`}
          >
            📸
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={(e) => stopAndRun(e, () => studio.triggerFileImport(member))}
            onKeyDown={stopKeyDown}
            title={t('trombiUi.studioReplaceFileTitle')}
            className={`${btnBase} bg-[var(--color-cordel-bleu-ardoise)]`}
          >
            🖼️
          </button>
          {canRemove && (
            <button
              type="button"
              disabled={isBusy}
              onClick={(e) => stopAndRun(e, () => studio.handleRemoveMemberPhoto(member))}
              onKeyDown={stopKeyDown}
              title={t('trombiUi.studioRemoveTitle')}
              className={`${btnBase} bg-[var(--color-cordel-rouge)]`}
            >
              🗑️
            </button>
          )}
        </>
      ) : (
        <span className="px-1.5 py-0.5 rounded bg-black/70 border border-white/30 text-[9px] font-black text-white">
          👤 {t('trombiUi.studioPersonalPhotoBadge')}
        </span>
      )}
    </div>
  );
}
