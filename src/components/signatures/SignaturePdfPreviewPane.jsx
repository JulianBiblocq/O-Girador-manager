import React, { useEffect, useState } from 'react';
import { renderSignatureDocumentPdf } from '../../utils/signaturePdfRenderer';
import { useTranslation } from '../LanguageContext';

/**
 * Aperçu intégré du document PDF non signé (généré en mémoire avant apposition de la signature).
 * Offre un bouton d'ouverture/téléchargement de secours pour les navigateurs mobiles ne rendant pas les `<iframe>` PDF.
 */
export default function SignaturePdfPreviewPane({ request, associationSettings = {} }) {
  const { t, locale } = useTranslation();
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!request) return undefined;
    let active = true;
    let createdUrl = '';
    setLoading(true);
    setErrorMsg('');

    renderSignatureDocumentPdf({
      docType: request.docType,
      pdfPayload: request.pdfPayload || {},
      associationSettings,
      signatureImage: null,
      locale
    })
      .then((pdfDoc) => {
        if (!active) return;
        const blob = pdfDoc.output('blob');
        createdUrl = URL.createObjectURL(blob);
        setPreviewUrl(createdUrl);
      })
      .catch((err) => {
        console.error('SignaturePdfPreviewPane - Erreur aperçu PDF :', err);
        if (active) setErrorMsg(err?.message || t('signaturesVault.previewError'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [request?.id, request?.docType, associationSettings, locale, t]);

  if (loading) {
    return (
      <div className="h-64 rounded border border-dashed border-encre-noire/25 flex flex-col items-center justify-center gap-2 bg-cordel-bg/40">
        <span className="animate-spin text-2xl">⏳</span>
        <span className="text-xs font-bold text-encre-noire/70">{t('signaturesVault.previewLoading')}</span>
      </div>
    );
  }

  if (errorMsg || !previewUrl) {
    return (
      <div className="p-4 rounded border border-[var(--color-cordel-rouge)]/40 bg-[var(--color-cordel-rouge)]/10 text-xs font-bold text-[var(--color-cordel-rouge)]">
        {errorMsg || t('signaturesVault.previewError')}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-encre-noire/70">
          📄 {t('signaturesVault.previewUnsignedTitle')}
        </span>
        <a
          href={previewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] font-black uppercase underline text-cordel-wood hover:opacity-80"
        >
          ↗ {t('signaturesVault.previewOpenTab')}
        </a>
      </div>
      <iframe
        title={t('signaturesVault.previewUnsignedTitle')}
        src={previewUrl}
        className="w-full h-72 sm:h-80 rounded border-2 border-encre-noire/30 bg-white"
      />
    </div>
  );
}
