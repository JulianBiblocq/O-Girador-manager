import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

function Field({ label, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label className={DIFFUSION_LABEL_CLASS}>{label}</label>
      {children}
    </div>
  );
}

/**
 * Champs communs de composition d'e-mail transactionnel du Pôle Diffusion
 * (expéditeur, destinataire, objet et corps du message) partagés par les modales Devis/Facture, Contrat et Relance.
 */
export default function EmailComposeFields({
  values,
  onChange,
  disabled = false,
  showSenderName = true,
  showRecipientName = true,
  bodyRows = 5
}) {
  const { t } = useTranslation();
  const bind = (key) => ({
    value: values[key] ?? '',
    disabled,
    onChange: (e) => onChange(key, e.target.value),
    className: DIFFUSION_INPUT_CLASS
  });

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-stone-50 p-3 rounded border border-stone-200">
        <Field label={t('diffusion.email.senderEmail')}>
          <input type="email" required placeholder={t('diffusion.email.senderEmailPlaceholder')} {...bind('senderEmail')} />
        </Field>
        {showSenderName && (
          <Field label={t('diffusion.email.senderName')}>
            <input type="text" {...bind('senderName')} />
          </Field>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label={t('diffusion.email.recipientEmail')}>
          <input type="email" required placeholder={t('diffusion.email.recipientEmailPlaceholder')} {...bind('recipientEmail')} />
        </Field>
        {showRecipientName && (
          <Field label={t('diffusion.email.recipientName')}>
            <input type="text" placeholder={t('diffusion.email.recipientNamePlaceholder')} {...bind('recipientName')} />
          </Field>
        )}
      </div>

      <Field label={t('diffusion.email.subject')}>
        <input type="text" required {...bind('subject')} />
      </Field>

      <Field label={t('diffusion.email.messageBody')}>
        <textarea rows={bodyRows} {...bind('messageBody')} className={`${DIFFUSION_INPUT_CLASS} leading-relaxed resize-none`} />
      </Field>
    </>
  );
}
