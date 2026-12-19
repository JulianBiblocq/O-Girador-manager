import React, { useState, useEffect, useRef } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import EmailComposeFields from './EmailComposeFields';
import EmailStatusBanner, { recordGigExchangeHistory } from './EmailStatusBanner';
import DocumentSignatureActionsBar from '../signatures/DocumentSignatureActionsBar';
import { useDocumentSignatureFlow } from '../../hooks/useDocumentSignatureFlow';
import { useGigDocumentsSignatureState } from '../../hooks/useGigDocumentsSignatureState';
import { db } from '../../firebase';
import { generateContractPDF, downloadContractPDF } from '../../utils/contractPdfGenerator';
import { ensureGigContractNumber } from '../../utils/billingSequenceService';
import { updateContactLastDate } from '../../utils/updateContactLastDate';
import { sendAssociationEmail, formatPlainTextToHtml } from '../../utils/emailService';
import { formatGigDate } from '../../utils/diffusionUtils';
import { isDemoMode } from '../../demo/demoManager';
import { useTranslation } from '../LanguageContext';

const EMPTY_FORM = { senderEmail: '', senderName: '', recipientEmail: '', recipientName: '', subject: '', messageBody: '' };

/**
 * Modale d'envoi du Contrat de Prestation PDF par e-mail.
 * Le numéro `CTR-YYYY-0001` est attribué une seule fois par dossier (idempotent) à la première génération ou impression.
 */
export default function GigSendContractModal({
  isOpen,
  onClose,
  gig,
  groupId,
  associationSettings = {},
  initialSignedAttachment = null,
  onSendSuccess
}) {
  const { t, locale } = useTranslation();
  const assocName = associationSettings.nom || associationSettings.associationName || 'O GIRADOR';
  const effectiveGroupId = String(groupId || gig?.groupId || associationSettings.groupId || associationSettings.id || '').trim();
  const { docsState } = useGigDocumentsSignatureState({ groupId: effectiveGroupId, gig, enabled: isOpen });

  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [signedAttachment, setSignedAttachment] = useState({ pdfBase64: '', filename: '', signedPdfPath: '' });
  const closeTimerRef = useRef(null);
  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => () => { if (closeTimerRef.current) clearTimeout(closeTimerRef.current); }, []);

  useEffect(() => {
    if (!isOpen || !gig) return;
    const clientNom = gig.organizer || gig.client?.nom || t('diffusion.email.defaultOrganizer');
    const dateStr = formatGigDate(gig.date, locale);
    const eventName = gig.eventName || t('diffusion.email.defaultEvent');
    setForm({
      senderEmail: associationSettings.emailReplyTo || associationSettings.email || associationSettings.emailOfficiel || associationSettings.publicContactEmail || '',
      senderName: assocName,
      recipientEmail: gig.contactEmail || gig.client?.email || '',
      recipientName: clientNom,
      subject: t('diffusion.email.contractSubject', { event: eventName }),
      messageBody: t('diffusion.email.contractBody', {
        client: clientNom,
        event: eventName,
        dateClause: dateStr ? t('diffusion.email.dateClause', { date: dateStr }) : '',
        assoc: assocName
      })
    });
    setStatusMessage(null);
    setSignedAttachment(
      initialSignedAttachment?.pdfBase64
        ? {
            pdfBase64: initialSignedAttachment.pdfBase64,
            filename: initialSignedAttachment.filename || '',
            signedPdfPath: initialSignedAttachment.signedPdfPath || ''
          }
        : { pdfBase64: '', filename: '', signedPdfPath: '' }
    );
  }, [isOpen, gig?.id, initialSignedAttachment]);

  const resolveNumberedGig = async () => {
    const contractNumber = await ensureGigContractNumber(db, { gig, groupId: effectiveGroupId });
    return { ...gig, contractNumber };
  };

  const sigFlow = useDocumentSignatureFlow({
    groupId: effectiveGroupId,
    docType: 'contrat',
    sourceCollection: 'gigs_pipeline',
    associationSettings,
    locale,
    t,
    setBusy: setSending,
    onFeedback: (text, type) => setStatusMessage({ type, title: '', text }),
    prepareDocument: async () => {
      const numberedGig = await resolveNumberedGig();
      return {
        sourceDocId: gig?.id,
        pdfPayload: numberedGig,
        docSummary: { title: `${numberedGig.contractNumber} — ${gig?.eventName || ''}`, reference: numberedGig.contractNumber, recipientName: gig?.organizer || '', amount: gig?.amount ?? null },
        signedFilename: `Contrat_${numberedGig.contractNumber}_signe.pdf`
      };
    },
    onSignedReady: ({ pdfBase64, filename, signedPdfPath, pdfDoc }) => {
      setSignedAttachment({ pdfBase64, filename, signedPdfPath: signedPdfPath || '' });
      if (pdfDoc) pdfDoc.save(filename);
      setStatusMessage({ type: 'success', title: t('signaturesVault.signedReadyBadge'), text: t('signaturesVault.selfSignReadyToSend') });
    }
  });

  if (!isOpen || !gig) return null;

  const handleDownloadBackup = async () => {
    try {
      await downloadContractPDF(await resolveNumberedGig(), associationSettings);
    } catch (err) {
      setStatusMessage({ type: 'error', title: t('diffusion.email.sendErrorTitle'), text: err.message });
    }
  };

  const handleSendContract = async (e) => {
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
      const numberedGig = await resolveNumberedGig();
      const defaultFilename = `Contrat_${numberedGig.contractNumber}_${(gig.eventName || 'prestation').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      const filename = signedAttachment.filename || defaultFilename;
      const pdfBase64 = signedAttachment.pdfBase64 || (isDemoMode() ? '' : (await generateContractPDF(numberedGig, associationSettings)).output('base64'));

      const result = await sendAssociationEmail({
        groupId: effectiveGroupId,
        senderEmail: form.senderEmail.trim(),
        senderName: form.senderName.trim() || assocName,
        to: [{ email: recipient, name: form.recipientName.trim() || recipient }],
        subject: form.subject.trim(),
        messageBody: form.messageBody,
        htmlContent: formatPlainTextToHtml(form.messageBody),
        attachment: [{ name: filename, content: pdfBase64 }]
      }, { ...associationSettings, groupId: effectiveGroupId });

      if (result.success) {
        await updateContactLastDate(effectiveGroupId, {
          contactId: gig.contactId || '',
          email: recipient,
          onlyAdvanceFromNonContacted: true
        });
        await recordGigExchangeHistory(gig.id, {
          type: 'contrat',
          description: t('diffusion.email.contractHistory', {
            num: numberedGig.contractNumber,
            date: new Date().toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'fr-FR'),
            email: recipient
          })
        });
        setStatusMessage({
          type: 'success',
          title: t('diffusion.email.contractSentTitle'),
          text: t('diffusion.email.sentText', { email: recipient, id: result.messageId })
        });
        closeTimerRef.current = setTimeout(() => {
          if (onSendSuccess) onSendSuccess();
          onClose();
        }, 2000);
      }
    } catch (err) {
      console.error("GigSendContractModal - Exception lors de l'envoi :", err);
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
      icon="✍️"
      title={t('diffusion.email.contractModalTitle')}
      subtitle={`${gig.eventName || ''} — ${gig.organizer || ''}`}
      onClose={onClose}
      closeDisabled={sending}
      onSubmit={handleSendContract}
      footerStart={(
        <button type="button" onClick={handleDownloadBackup} className="text-[11px] font-bold text-stone-600 hover:text-stone-900 underline cursor-pointer">
          {t('diffusion.email.contractDownloadBackup')}
        </button>
      )}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={sending} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton type="submit" variant="vert" disabled={sending} className="text-xs font-extrabold uppercase tracking-wider">
            {sending ? t('diffusion.email.contractSending') : t('diffusion.email.contractSend')}
          </CordelButton>
        </>
      )}
    >
      <EmailStatusBanner statusMessage={statusMessage} />
      <DocumentSignatureActionsBar
        groupId={effectiveGroupId}
        docType="contrat"
        associationSettings={associationSettings}
        existingSignedPdfPath={signedAttachment.signedPdfPath || docsState.contrat.signedPdfPath}
        existingSignedFilename={`Contrat_${gig.contractNumber || 'officiel'}_signe.pdf`}
        existingSignatureStatus={signedAttachment.signedPdfPath ? 'signed' : docsState.contrat.signatureStatus}
        disabled={sending}
        onRequestSignature={sigFlow.handleRequestSignature}
        onSelfSign={sigFlow.handleSelfSign}
        onExportUnsigned={handleDownloadBackup}
        onUseExistingSignedPdf={sigFlow.handleUseExistingSigned}
        onNotify={(text, type) => setStatusMessage({ type, title: '', text })}
      />
      <EmailComposeFields values={form} onChange={setField} disabled={sending} />
    </DiffusionModalShell>
  );
}
