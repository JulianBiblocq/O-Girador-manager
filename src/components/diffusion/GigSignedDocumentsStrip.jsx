import React from 'react';
import { useTranslation } from '../LanguageContext';

const DOC_ORDER = ['devis', 'contrat', 'facture'];

function resolveStatusTone(signatureStatus) {
  if (signatureStatus === 'signed') {
    return 'border-[var(--color-cordel-vert)]/50 bg-[var(--color-cordel-vert)]/10 text-[var(--color-cordel-vert)]';
  }
  if (signatureStatus === 'changes_requested') {
    return 'border-[var(--color-cordel-rouge)]/50 bg-[var(--color-cordel-rouge)]/10 text-[var(--color-cordel-rouge)]';
  }
  return 'border-[var(--color-cordel-ocre)]/50 bg-[var(--color-cordel-ocre)]/10 text-[var(--color-cordel-ocre)]';
}

/**
 * Encart direct des pièces officielles suivies en signature (Devis, Contrat, Facture)
 * affiché dans `GigDetailsModal` avec accès immédiat au téléchargement et à l'envoi du PDF signé.
 * Retourne `null` si aucune pièce n'a de suivi de signature (Règle « Zéro Bloc Vide »).
 */
export default function GigSignedDocumentsStrip({
  docsState = null,
  readOnly = false,
  busyDocType = '',
  onDownloadSigned,
  onSendSignedEmail
}) {
  const { t } = useTranslation();

  const activeItems = DOC_ORDER
    .map((key) => docsState?.[key])
    .filter((item) => item && Boolean(item.signatureStatus));

  if (activeItems.length === 0) return null;

  return (
    <div className="p-3 rounded-lg border-2 border-dashed border-encre-noire/25 bg-cordel-bg/60 flex flex-col gap-2 text-left">
      <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">
        🔐 {t('diffusion.details.signedDocsStripTitle')}
      </span>

      <div className="flex flex-col gap-2">
        {activeItems.map((item) => {
          const isBusy = busyDocType === item.docType;
          const docLabel = t(`signaturesVault.docType_${item.docType}`, item.docType);
          const refText = item.reference ? ` ${item.reference}` : '';
          const isSignedReady = item.signatureStatus === 'signed' && Boolean(item.signedPdfPath);

          return (
            <div
              key={item.docType}
              className={`p-2.5 rounded border flex flex-col gap-1.5 ${resolveStatusTone(item.signatureStatus)}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
                  <span>{docLabel}{refText}</span>
                  <span className="text-[11px] font-bold">
                    {item.signatureStatus === 'signed'
                      ? `• ✅ ${item.signedByName
                        ? t('diffusion.details.signedByLabel', { signer: item.signedByName })
                        : t('signaturesVault.signedReadyBadge')}`
                      : item.signatureStatus === 'changes_requested'
                        ? `• 📝 ${t('diffusion.details.changesRequestedLabel')}`
                        : `• ⏳ ${t('diffusion.details.pendingSignatureLabel')}`}
                  </span>
                </div>

                {isSignedReady && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDownloadSigned && onDownloadSigned(item)}
                      className="px-2 py-1 text-[10px] font-black uppercase rounded border border-[var(--color-cordel-vert)] bg-white text-[var(--color-cordel-vert)] cursor-pointer disabled:opacity-50"
                    >
                      📥 {t('signaturesVault.btnDownloadSigned')}
                    </button>
                    {!readOnly && onSendSignedEmail && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onSendSignedEmail(item)}
                        className="px-2 py-1 text-[10px] font-black uppercase rounded bg-[var(--color-cordel-vert)] text-white cursor-pointer disabled:opacity-50"
                      >
                        ✉️ {t('signaturesVault.btnSendSignedEmail')}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {item.signatureStatus === 'changes_requested' && item.signatureComment && (
                <p className="text-[11px] font-semibold leading-snug bg-white/80 rounded px-2 py-1 border border-[var(--color-cordel-rouge)]/30">
                  « {item.signatureComment} »
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
