import React from 'react';
import { useNewsletterSubscribers } from '../../../hooks/useNewsletterSubscribers';
import CordelCard from '../../CordelCard';
import { XiloMegaphone } from '../../XiloIcons';

/**
 * Bloc du pôle Studio gérant l'affichage des statistiques, l'export CSV
 * et la synchronisation Brevo des abonnés à la newsletter vitrine.
 */
export default function NewsletterSubscribersBlock({ groupId, locale, t }) {
  const {
    subscriberCount,
    syncedBrevoCount,
    exportingNewsletter,
    syncingBrevo,
    newsletterStatusMsg,
    handleSyncBrevo,
    handleExportNewsletterCSV
  } = useNewsletterSubscribers({ groupId, locale, t });

  const isFullySynced = subscriberCount > 0 && syncedBrevoCount === subscriberCount;
  const statusToneClass = newsletterStatusMsg.includes('❌')
    ? 'text-[var(--color-cordel-rouge)]'
    : newsletterStatusMsg.includes('⚠️')
      ? 'text-[var(--color-cordel-ocre)]'
      : 'text-[var(--color-cordel-vert)]';

  return (
    <>
      <CordelCard variant="default" useExtremeBorder={true} className="p-5 bg-cordel-bg">
        <div className="flex items-center gap-2.5 mb-2">
          <XiloMegaphone size={20} className="text-cordel-wood" />
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-cordel-wood">
            {t('studio.communication.communicationDiffusionNewsletter')}
          </h3>
        </div>
        <p className="text-xs text-encre-noire opacity-80 leading-relaxed">
          {t('studio.communication.gerezLExportationDesAdresses')}
        </p>
      </CordelCard>

      <CordelCard
        variant="default"
        className="p-5 flex flex-col gap-4 bg-cordel-bg-light border-2 border-[var(--color-cordel-vert)]/40 shadow-xs"
      >
        <h4 className="text-xs font-black uppercase tracking-widest text-[var(--color-cordel-vert)] border-b border-dashed border-cordel-master-dark/20 pb-2 flex flex-wrap items-center justify-between gap-2">
          <span>{t('studio.communication.adherentsEtVisiteursInscritsA')}</span>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-encre-noire font-bold font-mono bg-[var(--color-cordel-vert)]/10 px-2 py-0.5 rounded border border-[var(--color-cordel-vert)]/40">
              {subscriberCount !== null
                ? t('studio.newsletter.badgeSubscribersCountShort', { count: subscriberCount })
                : t('studio.communication.chargement')}
            </span>
            {syncedBrevoCount !== null && (
              <span
                className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded border ${
                  isFullySynced
                    ? 'bg-[var(--color-cordel-vert)]/10 text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]/40'
                    : 'bg-[var(--color-cordel-ocre)]/10 text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)]/40'
                }`}
              >
                ⚡ {syncedBrevoCount}/{subscriberCount || 0} {t('studio.communication.dansBrevo')}
              </span>
            )}
          </div>
        </h4>

        <p className="text-xs text-cordel-master-dark leading-relaxed">
          {t('studio.communication.lesAdressesEMailsSaisies')}
        </p>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportNewsletterCSV}
              disabled={exportingNewsletter}
              className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-[var(--color-cordel-vert)] rounded-lg hover:brightness-110 active:scale-95 transition-all shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-2"
            >
              <span>📥</span>
              <span>{exportingNewsletter ? t('studio.communication.generationDuCsv') : t('studio.communication.exporterCsv')}</span>
            </button>

            <button
              type="button"
              onClick={handleSyncBrevo}
              disabled={syncingBrevo || subscriberCount === 0}
              className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-encre-noire bg-cordel-bg hover:brightness-95 border border-cordel-master-dark/35 rounded-lg active:scale-95 transition-all shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-2"
              title={t('studio.communication.synchroniserImmediatementTousLesContacts')}
            >
              <span className={syncingBrevo ? 'animate-spin' : ''}>🔄</span>
              <span>{syncingBrevo ? t('studio.communication.synchronisationBrevo') : t('studio.communication.synchroniserAvecBrevo')}</span>
            </button>
          </div>

          {newsletterStatusMsg && (
            <span className={`text-xs font-bold ${statusToneClass}`}>{newsletterStatusMsg}</span>
          )}
        </div>
      </CordelCard>
    </>
  );
}
