import React, { useState, useEffect, useRef } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import EmailComposeFields from './EmailComposeFields';
import EmailStatusBanner, { recordGigExchangeHistory } from './EmailStatusBanner';
import { db } from '../../firebase';
import { updateContactLastDate } from '../../utils/updateContactLastDate';
import { sendAssociationEmail, formatPlainTextToHtml } from '../../utils/emailService';
import { formatGigDate } from '../../utils/diffusionUtils';
import { resolveRelanceContactGuard, loadLinkedContactForRelance, syncGigNextRelanceDate } from '../../utils/gigRelanceContactHelper';
import { useTranslation } from '../LanguageContext';

import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

const EMPTY_FORM = { senderEmail: '', senderName: '', recipientEmail: '', subject: '', messageBody: '' };
const RELANCE_PRESETS = ['unchanged', '+15', '+30', '+90', 'custom'];

function computeNextRelanceDate(mode, customDate) {
  if (mode === 'unchanged') return '';
  if (mode === 'custom') return String(customDate || '').trim();
  const days = Number(mode);
  if (!Number.isFinite(days) || days <= 0) return '';
  const target = new Date();
  target.setDate(target.getDate() + days);
  return target.toISOString().split('T')[0];
}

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
  const [relanceMode, setRelanceMode] = useState('unchanged');
  const [customRelanceDate, setCustomRelanceDate] = useState('');
  const [advanceStatus, setAdvanceStatus] = useState(true);
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [linkedContact, setLinkedContact] = useState(null);
  const closeTimerRef = useRef(null);
  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => () => { if (closeTimerRef.current) clearTimeout(closeTimerRef.current); }, []);

  useEffect(() => {
    if (!isOpen || !gig?.id || !effectiveGroupId) {
      setLinkedContact(null);
      return undefined;
    }
    let active = true;
    loadLinkedContactForRelance(db, { gig, groupId: effectiveGroupId }).then((contact) => {
      if (active) setLinkedContact(contact);
    });
    return () => { active = false; };
  }, [isOpen, gig?.id, gig?.contactId, gig?.contactEmail, effectiveGroupId]);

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
    setRelanceMode('unchanged');
    setCustomRelanceDate('');
    setAdvanceStatus(true);
    setStatusMessage(null);
  }, [isOpen, gig?.id, gig?.contactId]);

  if (!isOpen || !gig) return null;

  const { isBlocked, nextAutoStatus, resolvedContactId } = resolveRelanceContactGuard(gig, linkedContact);

  const handleSendRelance = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (isBlocked) {
      setStatusMessage({ type: 'error', title: t('diffusion.email.relanceBlockedTitle'), text: t('diffusion.email.relanceBlockedText') });
      return;
    }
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
        const nextRelanceDate = computeNextRelanceDate(relanceMode, customRelanceDate);
        await updateContactLastDate(effectiveGroupId, {
          contactId: resolvedContactId,
          email: recipient,
          nextRelanceDate,
          prospectStatus: advanceStatus && nextAutoStatus ? nextAutoStatus : ''
        });
        await syncGigNextRelanceDate(db, gig.id, nextRelanceDate);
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
          <CordelButton type="submit" variant="vert" disabled={sending || isBlocked} className="text-xs font-extrabold">
            {sending ? t('diffusion.email.relanceSending') : t('diffusion.email.relanceSend')}
          </CordelButton>
        </>
      )}
    >
      {isBlocked && (
        <div className="p-2.5 rounded border border-[var(--color-cordel-rouge)] bg-red-50 text-[var(--color-cordel-rouge)] text-xs font-bold">
          🚫 {t('diffusion.email.relanceBlockedText')}
        </div>
      )}
      <EmailStatusBanner statusMessage={statusMessage} />
      <EmailComposeFields values={form} onChange={setField} disabled={sending || isBlocked} showSenderName={false} showRecipientName={false} />
      {!isBlocked && nextAutoStatus && (
        <label className="flex items-center gap-2 p-2.5 rounded border border-stone-200 bg-cordel-card-bg text-xs font-semibold text-[var(--encre-noire)] cursor-pointer">
          <input
            type="checkbox"
            checked={advanceStatus}
            onChange={(e) => setAdvanceStatus(e.target.checked)}
            disabled={sending}
          />
          <span>{t('diffusion.email.autoAdvanceStatusLabel', { status: t(`diffusion.crm.prospectStatus.${nextAutoStatus}`) })}</span>
        </label>
      )}
      <div className="p-3 rounded border border-stone-200 bg-cordel-card-bg flex flex-col gap-2">
        <label className={DIFFUSION_LABEL_CLASS}>⏰ {t('diffusion.email.nextFollowUpLabel')}</label>
        <div className="flex flex-wrap items-center gap-1.5">
          {RELANCE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={sending}
              onClick={() => setRelanceMode(preset)}
              className={`px-2.5 py-1 text-[10px] font-extrabold uppercase rounded border cursor-pointer ${
                relanceMode === preset
                  ? 'bg-[var(--color-cordel-vert)] text-white border-encre-noire'
                  : 'bg-stone-100 text-stone-700 border-stone-300 hover:border-stone-500'
              }`}
            >
              {t(`diffusion.email.nextFollowUpPreset.${preset}`)}
            </button>
          ))}
        </div>
        {relanceMode === 'custom' && (
          <input
            type="date"
            value={customRelanceDate}
            onChange={(e) => setCustomRelanceDate(e.target.value)}
            disabled={sending}
            className={`${DIFFUSION_INPUT_CLASS} !w-48`}
          />
        )}
      </div>
    </DiffusionModalShell>
  );
}
