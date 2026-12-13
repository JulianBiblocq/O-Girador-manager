import React, { useState, useEffect, useRef } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import EmailComposeFields from './EmailComposeFields';
import EmailStatusBanner, { recordGigExchangeHistory } from './EmailStatusBanner';
import { updateContactLastDate } from '../../utils/updateContactLastDate';
import { sendAssociationEmail, formatPlainTextToHtml } from '../../utils/emailService';
import { formatGigDate } from '../../utils/diffusionUtils';
import { useTranslation } from '../LanguageContext';

const EMPTY_FORM = { senderEmail: '', senderName: '', recipientEmail: '', subject: '', messageBody: '' };

/**
 * Modale de relance e-mail rapide : utilisable depuis un dossier de prestation (`gig.id` renseigné,
 * l'historique et `lastContactDate` du dossier sont mis à jour) ou depuis une fiche contact CRM (pseudo-dossier sans `id`,
 * seule la date de dernier contact du contact est actualisée).
 */
export default function GigRelanceEmailModal({
  isOpen,
  onClose,
  gig,
  groupId,
  associationSettings = {},
  onSuccess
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
    const clientNom = gig.organizer || t('diffusion.email.defaultOrganizer');
    const dateStr = formatGigDate(gig.date, locale);
    const hasEvent = Boolean(gig.eventName);
    setForm({
      senderEmail: associationSettings.emailReplyTo || associationSettings.email || associationSettings.emailOfficiel || '',
      senderName: assocName,
      recipientEmail: gig.contactEmail || '',
      subject: hasEvent ? t('diffusion.email.relanceSubject', { event: gig.eventName }) : t('diffusion.email.relanceSubjectContact', { assoc: assocName }),
      messageBody: t(hasEvent ? 'diffusion.email.relanceBody' : 'diffusion.email.relanceBodyContact', {
        client: clientNom,
        event: gig.eventName || '',
        dateClause: dateStr ? t('diffusion.email.dateClause', { date: dateStr }) : '',
        assoc: assocName
      })
    });
    setStatusMessage(null);
  }, [isOpen, gig?.id, gig?.contactId]);

  if (!isOpen || !gig) return null;

  const handleSendRelance = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!form.recipientEmail.trim()) {
      setStatusMessage({ type: 'error', title: t('diffusion.email.missingRecipientTitle'), text: t('diffusion.email.missingRecipientText') });
      return;
    }

    setSending(true);
    setStatusMessage(null);
    try {
      const recipient = form.recipientEmail.trim();
      const result = await sendAssociationEmail({
        groupId: effectiveGroupId,
        senderEmail: form.senderEmail.trim(),
        senderName: assocName,
        to: [{ email: recipient, name: gig.organizer || recipient }],
        subject: form.subject.trim(),
        messageBody: form.messageBody,
        htmlContent: formatPlainTextToHtml(form.messageBody)
      }, { ...associationSettings, groupId: effectiveGroupId });

      if (result.success) {
        await updateContactLastDate(effectiveGroupId, gig.contactId || recipient);
        await recordGigExchangeHistory(gig.id, {
          type: 'relance',
          description: t('diffusion.email.relanceHistory', {
            date: new Date().toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'fr-FR'),
            email: recipient
          })
        });
        setStatusMessage({
          type: 'success',
          title: t('diffusion.email.relanceSentTitle'),
          text: t('diffusion.email.relanceSentText', { email: recipient })
        });
        closeTimerRef.current = setTimeout(() => {
          if (onSuccess) onSuccess();
          onClose();
        }, 1800);
      }
    } catch (err) {
      console.error('GigRelanceEmailModal - Exception relance :', err);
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
      icon="🔔"
      title={t('diffusion.email.relanceModalTitle')}
      subtitle={gig.organizer || ''}
      maxWidth="max-w-lg"
      onClose={onClose}
      closeDisabled={sending}
      onSubmit={handleSendRelance}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={sending} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton type="submit" variant="vert" disabled={sending} className="text-xs font-extrabold">
            {sending ? t('diffusion.email.relanceSending') : t('diffusion.email.relanceSend')}
          </CordelButton>
        </>
      )}
    >
      <EmailStatusBanner statusMessage={statusMessage} />
      <EmailComposeFields values={form} onChange={setField} disabled={sending} showSenderName={false} showRecipientName={false} />
    </DiffusionModalShell>
  );
}
