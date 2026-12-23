import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';
import {
  isPublishableLutherieDoc,
  toggleLutherieDocumentPublic,
} from '../../services/lutherieCommunityService';

/**
 * Bouton autonome de partage communautaire d'une fiche `/documents` (`TutosFabrication`)
 * vers la bibliothèque publique O Girador (aligné sur `toggle_model_public`).
 */
export default function LutherieCommunityShareButton({
  docItem,
  groupId,
  compact = false,
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [override, setOverride] = useState(null);
  const [errorState, setErrorState] = useState(null);

  if (!docItem || !isPublishableLutherieDoc(docItem)) return null;
  const resolvedGroupId = groupId || docItem.groupId;
  if (!resolvedGroupId || !docItem.id) return null;

  const docVersionKey = `${docItem.id}:${Boolean(docItem.isPublic)}:${docItem.publicationStatus || ''}`;
  const activeOverride = override?.key === docVersionKey ? override : null;
  const localPublic = activeOverride ? activeOverride.isPublic : Boolean(docItem.isPublic);
  const localStatus = activeOverride
    ? activeOverride.publicationStatus
    : (docItem.publicationStatus || (docItem.isPublic ? 'published' : 'draft'));
  const errorMsg = errorState?.key === docVersionKey ? errorState.message : '';

  const isPending = !localPublic && localStatus === 'pending_review';
  const showRewardHint = !localPublic && !docItem?.rewardClaimed;
  const rewardHint = showRewardHint ? t('lutherie.communityShareRewardHint') : '';
  const label = localPublic
    ? t('lutherie.communityPublishedBadge')
    : isPending
      ? t('lutherie.communityPendingBadge')
      : t('lutherie.communityShareBtn');
  const baseTitle = localPublic
    ? t('lutherie.communityUnpublishTitle')
    : t('lutherie.communityShareTitle');
  const titleText = rewardHint ? `${baseTitle} — ${rewardHint}` : baseTitle;

  const handleToggle = async (event) => {
    event?.stopPropagation?.();
    if (busy) return;
    setBusy(true);
    setErrorState(null);
    try {
      const res = await toggleLutherieDocumentPublic({
        groupId: resolvedGroupId,
        docId: docItem.id,
      });
      const nextPublic = Boolean(res?.isPublic);
      const nextStatus = res?.publicationStatus || (nextPublic ? 'published' : 'draft');
      setOverride({ key: docVersionKey, isPublic: nextPublic, publicationStatus: nextStatus });
    } catch (err) {
      setErrorState({ key: docVersionKey, message: err?.message || t('lutherie.communityShareError') });
    } finally {
      setBusy(false);
    }
  };

  const baseCls = compact
    ? 'px-2 py-0.5 text-[9px] font-black uppercase rounded border shadow-2xs cursor-pointer transition-colors disabled:opacity-60'
    : 'px-3 py-1.5 text-xs font-black uppercase rounded border shadow-xs cursor-pointer transition-colors disabled:opacity-60 flex items-center gap-1.5';
  const toneCls = localPublic
    ? 'bg-emerald-100 text-emerald-900 border-emerald-700 hover:bg-emerald-200'
    : isPending
      ? 'bg-amber-100 text-amber-900 border-amber-700 hover:bg-amber-200'
      : 'bg-sky-100 text-sky-900 border-sky-800 hover:bg-sky-200';

  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <button
        type="button"
        disabled={busy}
        onClick={handleToggle}
        title={titleText}
        className={`${baseCls} ${toneCls}`}
      >
        {busy ? '⏳' : label}
      </button>
      {!compact && rewardHint && (
        <span className="text-[10px] text-cordel-master-dark/75 max-w-[260px] text-right leading-tight">
          {rewardHint}
        </span>
      )}
      {errorMsg && (
        <span className="text-[9px] font-bold text-red-700 max-w-[180px] text-right leading-tight">
          {errorMsg}
        </span>
      )}
    </span>
  );
}
