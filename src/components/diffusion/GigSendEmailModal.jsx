import React, { useState, useEffect, useRef } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import EmailComposeFields from './EmailComposeFields';
import EmailStatusBanner, { recordGigExchangeHistory } from './EmailStatusBanner';
import { updateContactLastDate } from '../../utils/updateContactLastDate';
import { downloadInvoicePDF } from '../../utils/invoicePdfGenerator';
import { downloadSignedPdfFromPath } from '../../services/signedPdfStorageService';
import { sendAssociationEmail, formatPlainTextToHtml } from '../../utils/emailService';
import { formatGigDate } from '../../utils/diffusionUtils';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';
import { useTranslation } from '../LanguageContext';

const EMPTY_FORM = { senderEmail: '', senderName: '', recipientEmail: '', recipientName: '', subject: '', messageBody: '' };

/**
 * Modale d'envoi d'e-mail transactionnel avec pièce jointe Devis ou Facture PDF.
 */
export default function GigSendEmailModal({
  isOpen,
  onClose,
  gig,
  groupId,
  invoicePayload,
  associationSettings = {},
  pdfBase64,
  pdfFilename,
  signedPdfPath = '',
  onSendSuccess
}) {
  const { t, locale } = useTranslation();
  const money = useDiffusionMoney(associationSettings);
  const isFacture = invoicePayload?.type === 'facture';
  const docKey = isFacture ? 'invoice' : 'quote';
  const assocName = associationSettings.emailSenderName || associationSettings.nom || associationSettings.associationName || 'O GIRADOR';
  const effectiveGroupId = String(groupId || gig?.groupId || associationSettings.groupId || associationSettings.id || '').trim();

  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [showErrorDetails, setShowErrorDetails] = useState(false);
  const closeTimerRef = useRef(null);
  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => () => { if (closeTimerRef.current) clearTimeout(closeTimerRef.current); }, []);

  // Pré-remplissage unique par document (aucune réinitialisation sur simple mise à jour temps réel du dossier)
  useEffect(() => {
    if (!isOpen || !gig || !invoicePayload) return;
    const clientNom = gig.organizer || invoicePayload.client?.nom || t('diffusion.email.defaultClient');
    const dateStr = formatGigDate(gig.date || invoicePayload.dateEmission, locale);
    const docNum = invoicePayload.numero || '';
    setForm({
      senderEmail: associationSettings.emailReplyTo || associationSettings.email || associationSettings.publicContactEmail || '',
      senderName: assocName,
      recipientEmail: gig.contactEmail || invoicePayload.client?.email || '',
      recipientName: clientNom,
      subject: t(`diffusion.email.${docKey}Subject`, { num: docNum, event: gig.eventName || '' }),
      messageBody: t(`diffusion.email.${docKey}Body`, {
        client: clientNom,
        num: docNum,
        amount: money.format(invoicePayload.montantTTC),
        event: gig.eventName || '',
        dateClause: dateStr ? t('diffusion.email.dateClause', { date: dateStr }) : '',
        assoc: assocName
      })
    });
    setStatusMessage(null);
    setShowErrorDetails(false);
  }, [isOpen, gig?.id, invoicePayload?.numero, invoicePayload?.type]);

  if (!isOpen || !gig || !invoicePayload) return null;

  const docLabel = t(`diffusion.email.${docKey}Label`);

  const handleSendEmail = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!form.recipientEmail.trim()) {
      setStatusMessage({ type: 'error', title: t('diffusion.email.missingRecipientTitle'), text: t('diffusion.email.missingRecipientText') });
      return;
    }
    if (!form.senderEmail.trim()) {
      setStatusMessage({ type: 'error', title: t('diffusion.email.missingSenderTitle'), text: t('diffusion.email.missingSenderText') });
      return;
    }

    setSending(true);
    setStatusMessage(null);
    try {
      const recipient = form.recipientEmail.trim();
      const result = await sendAssociationEmail({
        groupId: effectiveGroupId,
        senderEmail: form.senderEmail.trim(),
        senderName: form.senderName.trim() || assocName,
        to: [{ email: recipient, name: form.recipientName.trim() || recipient }],
        subject: form.subject.trim(),
        messageBody: form.messageBody,
        htmlContent: formatPlainTextToHtml(form.messageBody),
        attachment: [{ name: pdfFilename || `${docLabel}_${invoicePayload.numero || 'DOC'}.pdf`, content: pdfBase64 }]
      }, { ...associationSettings, groupId: effectiveGroupId });

      if (result.success) {
        await updateContactLastDate(effectiveGroupId, {
          contactId: gig.contactId || '',
          email: recipient,
          onlyAdvanceFromNonContacted: true
        });
        await recordGigExchangeHistory(gig.id, {
          type: isFacture ? 'facture' : 'devis',
          description: t(`diffusion.email.${docKey}History`, {
            num: invoicePayload.numero || '',
            date: new Date().toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'fr-FR'),
            email: recipient
          })
        });
        setStatusMessage({
          type: 'success',
          title: t(`diffusion.email.${docKey}SentTitle`),
          text: t('diffusion.email.sentText', { email: recipient, id: result.messageId })
        });
        closeTimerRef.current = setTimeout(() => {
          if (onSendSuccess) onSendSuccess();
          onClose();
        }, 2000);
      }
    } catch (err) {
      console.error("GigSendEmailModal - Exception d'envoi :", err);
      setStatusMessage({
        type: 'error',
        title: t('diffusion.email.sendErrorTitle'),
        text: t('diffusion.email.sendErrorText', { message: err.message || t('diffusion.email.networkError') })
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <DiffusionModalShell
      icon="✉️"
      title={t(`diffusion.email.${docKey}ModalTitle`)}
      subtitle={`${docLabel} N° ${invoicePayload.numero} — ${gig.eventName}`}
      onClose={onClose}
      closeDisabled={sending}
      onSubmit={handleSendEmail}
      footerStart={(
        <button
          type="button"
          onClick={() => (signedPdfPath
            ? downloadSignedPdfFromPath(signedPdfPath, pdfFilename || `${docLabel}_${invoicePayload.numero}.pdf`)
            : downloadInvoicePDF(invoicePayload, associationSettings))}
          className="text-[11px] font-bold text-stone-600 hover:text-stone-900 underline cursor-pointer"
        >
          {t('diffusion.email.downloadBackup')}
        </button>
      )}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={sending} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton type="submit" variant="vert" disabled={sending} className="text-xs font-extrabold uppercase tracking-wider">
            {sending ? t('diffusion.email.sending') : t('diffusion.email.send')}
          </CordelButton>
        </>
      )}
    >
      <EmailStatusBanner statusMessage={statusMessage} showErrorDetails={showErrorDetails} onToggleDetails={() => setShowErrorDetails(!showErrorDetails)} />
      <EmailComposeFields values={form} onChange={setField} disabled={sending} bodyRows={6} />
      <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-300 rounded text-xs">
        <span className="font-bold text-emerald-900 text-[11px]">
          📎 {t('diffusion.email.attachment')} <span className="font-mono">{pdfFilename || `${docLabel}_${invoicePayload.numero}.pdf`}</span>
        </span>
        <span className="text-[9px] font-extrabold uppercase bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded">
          {t('diffusion.email.pdfGenerated')}
        </span>
      </div>
    </DiffusionModalShell>
  );
}
