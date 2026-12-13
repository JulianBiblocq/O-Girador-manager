import React from 'react';
import CordelButton from '../CordelButton';

/**
 * Pied d'actions partagé des modales QR Code (Copier lien, Télécharger PNG, Imprimer A4, Ouvrir, Fermer).
 * Extrait de EventPublicQrCodeModal.jsx et EventMediaQrCodeModal.jsx conformément à la Règle du Boy-Scout.
 */
export default function EventQrCodeActionsFooter({
  copied = false,
  qrUrl,
  onCopy,
  onDownloadPng,
  onPrint,
  onClose,
  extremeCopyBorder = false,
  t
}) {
  return (
    <div className="flex-shrink-0 p-3 sm:p-4 border-t-2 border-dashed border-cordel-master-dark/20 flex flex-wrap gap-2 justify-center bg-cordel-bg no-print">
      <CordelButton
        type="button"
        variant="default"
        useExtremeBorder={extremeCopyBorder}
        onClick={onCopy}
        className="text-xs py-1.5 px-3 font-bold uppercase tracking-wider"
      >
        {copied ? `✅ ${t('eventDetailsUi.qrLinkCopied')}` : `📋 ${t('eventDetailsUi.qrCopyLink')}`}
      </CordelButton>

      <CordelButton
        type="button"
        variant="default"
        onClick={onDownloadPng}
        className="text-xs py-1.5 px-3 font-bold"
      >
        ⬇️ {t('eventDetailsUi.qrDownloadPng')}
      </CordelButton>

      <CordelButton
        type="button"
        variant="default"
        onClick={onPrint}
        className="text-xs py-1.5 px-3 font-bold"
      >
        🖨️ {t('eventDetailsUi.qrPrintA4')}
      </CordelButton>

      <CordelButton
        type="button"
        variant="vert"
        useExtremeBorder={true}
        onClick={() => window.open(qrUrl, '_blank', 'noopener,noreferrer')}
        className="text-xs py-1.5 px-3 font-bold"
      >
        🔗 {t('eventDetailsUi.qrOpenLink')} ↗
      </CordelButton>

      <CordelButton
        type="button"
        variant="ocre"
        useExtremeBorder={true}
        onClick={onClose}
        className="text-xs py-1.5 px-3 font-bold"
      >
        {t('common.close')}
      </CordelButton>
    </div>
  );
}
