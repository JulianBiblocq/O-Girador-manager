import React, { useState } from 'react';
import { downloadSignedPdfFromPath } from '../../services/signedPdfStorageService';
import { buildSignedPdfFilename } from '../../utils/signaturePdfRenderer';
import { useTranslation } from '../LanguageContext';

/** Formate la date d'une signature pour le journal personnel du titulaire. */
function formatSignedDate(ts, locale = 'fr') {
  if (!ts) return '—';
  const dateObj = ts?.toDate ? ts.toDate() : (ts?.seconds ? new Date(ts.seconds * 1000) : new Date(ts));
  if (Number.isNaN(dateObj.getTime())) return '—';
  const bcp47 = String(locale || 'fr').startsWith('pt') ? 'pt-BR' : 'fr-FR';
  return dateObj.toLocaleDateString(bcp47, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/**
 * Accordéon « 📜 Historique de mes signatures (X) » affiché dans Mon Profil.
 * Liste chronologiquement les documents validés et signés par le titulaire.
 */
export default function SignatureHistoryAccordion({ signedItems = [], currencySymbol = '€', onError }) {
  const { t, locale } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  const handleDownload = async (item) => {
    if (!item?.signedPdfPath) return;
    setDownloadingId(item.id);
    try {
      const filename = buildSignedPdfFilename(item.docType, item.docSummary);
      await downloadSignedPdfFromPath(item.signedPdfPath, filename);
    } catch (err) {
      console.error('SignatureHistoryAccordion - Erreur téléchargement PDF signé :', err);
      if (onError) onError(err?.message || t('signaturesVault.downloadSignedError'));
    } finally {
      setDownloadingId(null);
    }
  };

  const docTypeLabel = (docType) => t(`signaturesVault.docType_${docType || 'document'}`, docType || 'Document');

  return (
    <div className="border border-encre-noire/20 rounded overflow-hidden bg-cordel-bg-light/50">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full py-2.5 px-3 flex items-center justify-between gap-2 text-left bg-cordel-bg/60 hover:bg-cordel-bg transition-colors cursor-pointer"
      >
        <span className="text-[11px] font-black uppercase tracking-wider text-encre-noire">
          📜 {t('signaturesVault.historyTitle', { count: signedItems.length })}
        </span>
        <span className="text-[10px] font-extrabold text-cordel-wood">
          {isOpen ? '▲' : '▾'}
        </span>
      </button>

      {isOpen && (
        <div className="p-3 border-t border-dashed border-encre-noire/15 flex flex-col gap-2">
          {signedItems.length === 0 ? (
            <p className="text-[11px] italic text-encre-noire/65 text-center py-2">
              {t('signaturesVault.historyEmpty')}
            </p>
          ) : (
            signedItems.map((item) => {
              const summary = item.docSummary || {};
              const amountText = summary.amount !== null && summary.amount !== undefined && summary.amount !== ''
                ? `${Number(summary.amount).toFixed(2)} ${currencySymbol}`
                : null;
              return (
                <div
                  key={item.id}
                  className="p-2.5 rounded border border-encre-noire/15 bg-white/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]/30">
                        {docTypeLabel(item.docType)}
                      </span>
                      <span className="text-xs font-extrabold text-encre-noire truncate">
                        {summary.title || summary.reference || 'Document officiel'}
                      </span>
                    </div>
                    <p className="text-[10px] font-semibold text-encre-noire/75">
                      {formatSignedDate(item.signedAt || item.createdAt, locale)}
                      {summary.recipientName ? ` • ${summary.recipientName}` : ''}
                      {amountText ? ` • ${amountText}` : ''}
                    </p>
                    <p className="text-[10px] text-encre-noire/60">
                      {t('signaturesVault.requestedByLabel', { name: item.requestedByName || '—' })}
                    </p>
                  </div>

                  {item.signedPdfPath && (
                    <button
                      type="button"
                      disabled={downloadingId === item.id}
                      onClick={() => handleDownload(item)}
                      className="px-2.5 py-1 text-[10px] font-black uppercase rounded border border-encre-noire/30 bg-cordel-bg hover:bg-white text-encre-noire cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {downloadingId === item.id ? '⏳' : `📥 ${t('signaturesVault.btnDownloadSigned')}`}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
