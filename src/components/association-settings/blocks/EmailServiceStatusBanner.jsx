import React from 'react';
import CordelCard from '../../CordelCard';

/**
 * Encart informatif (lecture seule) indiquant l'état du service d'envoi d'e-mails
 * configuré au niveau de l'association dans le pôle Studio.
 */
export default function EmailServiceStatusBanner({ formData, t }) {
  const isBrevoConfigured = Boolean(formData?.brevoApiKey?.trim());
  const expediteurEmail =
    formData?.emailOfficiel ||
    formData?.emailExpediteur ||
    formData?.emailContact ||
    formData?.email ||
    t('studio.communication.nonConfigure');

  return (
    <CordelCard
      variant="default"
      className="p-4 bg-cordel-bg-light border-2 border-encre-noire shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3">
        <span className="text-2xl">✉️</span>
        <div className="flex flex-col">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-xs font-black uppercase tracking-widest text-cordel-wood">
              {t('studio.communication.serviceDEnvoiEMails')}
            </h4>
            <span
              className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border ${
                isBrevoConfigured
                  ? 'bg-[var(--color-cordel-vert)]/10 text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]/40'
                  : 'bg-[var(--color-cordel-ocre)]/10 text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)]/40'
              }`}
            >
              {isBrevoConfigured
                ? t('studio.communication.serviceDEnvoiConfigure')
                : t('studio.communication.envoiDesactiveApiNonRenseignee')}
            </span>
          </div>
          <p className="text-[11px] text-cordel-master-dark font-semibold mt-0.5">
            {t('studio.communication.expediteurOfficiel')}{' '}
            <strong className="text-encre-noire font-bold">{expediteurEmail}</strong>
          </p>
        </div>
      </div>

      <p className="text-[10px] text-cordel-master-dark/75 italic max-w-xs leading-tight sm:text-right">
        {t('studio.communication.laGestionDeLaCle')}{' '}
        <strong>{t('studio.communication.configurationCommunicationEMailsAutomatisations')}</strong>.
      </p>
    </CordelCard>
  );
}
