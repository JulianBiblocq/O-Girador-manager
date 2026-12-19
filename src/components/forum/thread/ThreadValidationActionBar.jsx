import React from 'react';
import CordelButton from '../../CordelButton';
import { useTranslation } from '../../LanguageContext';

/**
 * Barre d'actions décisionnelles et d'export pour `ThreadValidationCard.jsx` :
 * copie texte, téléchargement multi-photos, ouverture Studio Social, validation pair,
 * demande de retouche et forçage discret.
 */
export default function ThreadValidationActionBar({
  copySuccess = false,
  mediaCount = 0,
  canOpenInStudio = false,
  canPeerApprove = false,
  canRequestRetouche = false,
  canForceApprove = false,
  submittingAction = false,
  statut = 'en_attente',
  onCopyText,
  onDownloadPhotos,
  onOpenInStudio,
  onApprove,
  onForceApprove,
  onOpenRetouche
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onCopyText}
          className="text-[11px] font-bold px-2.5 py-1 rounded border border-[#181716]/30 bg-white hover:bg-[#f4ecd8] text-[#181716] cursor-pointer"
        >
          📋 {copySuccess ? t('commsUi.copiedBtn') : t('commsUi.copyTextBtn')}
        </button>

        {mediaCount > 0 && (
          <button
            type="button"
            onClick={onDownloadPhotos}
            className="text-[11px] font-bold px-2.5 py-1 rounded border border-[#181716]/30 bg-white hover:bg-[#f4ecd8] text-[#181716] cursor-pointer"
          >
            📥 {mediaCount > 1
              ? t('commsUi.downloadManyPhotosBtn', { count: mediaCount })
              : t('commsUi.downloadSinglePhotoBtn')}
          </button>
        )}

        {canOpenInStudio && (
          <button
            type="button"
            onClick={onOpenInStudio}
            className="text-[11px] font-bold px-2.5 py-1 rounded border border-cordel-wood/50 bg-cordel-bg-light hover:bg-white text-cordel-wood hover:text-[#8b2a1a] cursor-pointer"
          >
            ↗️ {t('commsUi.openInStudioBtn')}
          </button>
        )}
      </div>

      {(canPeerApprove || canRequestRetouche || canForceApprove) && (
        <div className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t-2 border-dashed ${statut === 'en_attente' ? 'border-[#181716]/20' : 'border-encre-noire/20'}`}>
          <div>
            {canForceApprove && (
              <button
                type="button"
                disabled={submittingAction}
                onClick={onForceApprove}
                className="text-[11px] font-bold text-[#181716] hover:text-[#8b2a1a] underline cursor-pointer disabled:opacity-50"
              >
                ⚡ {t('commsUi.validationForceLink')}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canRequestRetouche && (
              <CordelButton
                variant="default"
                disabled={submittingAction}
                onClick={onOpenRetouche}
                className="text-xs px-3 py-1.5 font-bold uppercase text-cordel-wood"
              >
                {t('commsUi.requestRetoucheBtn')}
              </CordelButton>
            )}
            {canPeerApprove && (
              <CordelButton
                variant="vert"
                disabled={submittingAction}
                onClick={onApprove}
                className="text-xs px-4 py-1.5 font-black uppercase"
              >
                ✅ {t('commsUi.validatePeerBtn')}
              </CordelButton>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
