import React, { useState, useEffect, useRef } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import EmailComposeFields from './EmailComposeFields';
import EmailStatusBanner, { recordGigExchangeHistory } from './EmailStatusBanner';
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
  onSendSuccess
}) {
  const { t, locale } = useTranslation();
  const assocName = associationSettings.nom || associationSettings.associationName || 'O GIRADOR';
  const effectiveGroupId = String(groupId || gig?.groupId || associationSettings.groupId || associationSettings.id || '').trim();

  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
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
  }, [isOpen, gig?.id]);

  if (!isOpen || !gig) return null;

  const resolveNumberedGig = async () => {
    const contractNumber = await ensureGigContractNumber(db, { gig, groupId: effectiveGroupId });
    return { ...gig, contractNumber };
  };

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
      const filename = `Contrat_${numberedGig.contractNumber}_${(gig.eventName || 'prestation').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      const pdfBase64 = isDemoMode() ? '' : (await generateContractPDF(numberedGig, associationSettings)).output('base64');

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
        await updateContactLastDate(effectiveGroupId, gig.contactId || recipient);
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
      <div className="flex items-center justify-between bg-purple-50 border border-purple-300 p-2.5 rounded text-xs">
        <div className="flex flex-col">
          <span className="font-extrabold text-purple-950">
            {gig.contractNumber ? `${gig.contractNumber} — ` : ''}{t('diffusion.email.contractAttachmentName')}
          </span>
          <span className="text-[9px] font-semibold text-purple-800">{t('diffusion.email.contractAttachmentHint')}</span>
        </div>
        <button type="button" onClick={handleDownloadBackup} className="px-2.5 py-1 text-[10px] font-extrabold uppercase bg-purple-800 hover:bg-purple-900 text-white rounded cursor-pointer">
          {t('diffusion.email.contractLocalCopy')}
        </button>
      </div>
      <EmailComposeFields values={form} onChange={setField} disabled={sending} />
    </DiffusionModalShell>
  );
}
