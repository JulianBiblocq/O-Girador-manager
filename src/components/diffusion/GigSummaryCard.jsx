import React from 'react';
import { formatGigDate } from '../../utils/diffusionUtils';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';
import { useTranslation } from '../LanguageContext';

const CHIP_CLASS = 'px-2 py-0.5 rounded bg-cordel-card-bg border border-stone-200 font-mono font-bold text-[11px]';

/**
 * Fiche récapitulative d'un dossier Diffusion (bandeaux d'origine et de relance, organisateur, date, lieu, budget,
 * horaires logistiques et lien Agenda) extraite de `GigDetailsModal.jsx`.
 */
export default function GigSummaryCard({
  gig,
  associationSettings,
  readOnly = false,
  promotingContact = false,
  onPromoteToContacts = null
}) {
  const { t, locale } = useTranslation();
  const money = useDiffusionMoney(associationSettings);
  const dateLabel = formatGigDate(gig.date, locale) || t('diffusion.details.dateTbd');
  const isShowcase = gig.source === 'vitrine_publique' || gig.source === 'public_showcase';

  return (
    <>
      {isShowcase && (
        <div className="p-2 bg-blue-50 border border-blue-300 rounded text-xs font-bold text-blue-900 flex items-center gap-2">
          <span>🌐</span>
          <span>{t('diffusion.details.showcaseOrigin')}</span>
        </div>
      )}
      {gig.nextRelanceDate && (
        <div className="p-2 bg-amber-50 border border-amber-300 rounded text-xs font-bold text-amber-900 flex items-center gap-2">
          <span>⏰</span>
          <span>{t('diffusion.details.nextFollowUp', { date: formatGigDate(gig.nextRelanceDate, locale) })}</span>
        </div>
      )}

      <div className="p-3 bg-stone-50 border border-stone-200 rounded-lg flex flex-col gap-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-extrabold uppercase text-stone-500">{t('diffusion.details.organizer')}</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-[var(--encre-noire)]">{gig.organizer || t('diffusion.details.notProvided')}</span>
              {gig.contactId ? (
                <span className="px-1.5 py-0.5 text-[9px] font-black uppercase rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                  {t('diffusion.details.crmLinked')}
                </span>
              ) : (!readOnly && onPromoteToContacts && (gig.organizer || gig.contactEmail) && (
                <button
                  type="button"
                  disabled={promotingContact}
                  onClick={onPromoteToContacts}
                  className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-400 cursor-pointer disabled:opacity-50"
                >
                  {promotingContact ? t('diffusion.details.promotingToCrm') : t('diffusion.details.addToCrmBtn')}
                </button>
              ))}
            </div>
            {(gig.contactEmail || gig.contactPhone) && (
              <span className="text-[11px] text-stone-600 font-mono">
                {gig.contactEmail && <span>✉️ {gig.contactEmail} </span>}
                {gig.contactPhone && <span>📞 {gig.contactPhone}</span>}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-extrabold uppercase text-stone-500">{t('diffusion.details.dateAndPlace')}</span>
            <span className="font-bold text-[var(--encre-noire)]">
              📅 {dateLabel} {gig.location ? `— 📍 ${gig.location}` : ''}
            </span>
            <span className="text-xs font-mono font-black text-cordel-wood">
              {t('diffusion.details.budget', { amount: money.format(gig.amount) })}
            </span>
          </div>
        </div>

        {(gig.heureArrivee || gig.heureBalances || gig.heurePassage) && (
          <div className="pt-2 border-t border-stone-200/80 flex items-center gap-2 text-xs flex-wrap">
            <span className="text-[10px] font-extrabold uppercase text-stone-500">{t('diffusion.details.schedules')}</span>
            {gig.heureArrivee && <span className={CHIP_CLASS}>{t('diffusion.details.arrival', { time: gig.heureArrivee })}</span>}
            {gig.heureBalances && <span className={CHIP_CLASS}>{t('diffusion.details.soundcheck', { time: gig.heureBalances })}</span>}
            {gig.heurePassage && <span className={`${CHIP_CLASS} text-amber-900`}>{t('diffusion.details.showTime', { time: gig.heurePassage })}</span>}
          </div>
        )}

        {gig.eventId && (
          <div className="pt-1.5 border-t border-stone-200/80 text-xs">
            <span className="px-2 py-1 rounded bg-emerald-50 border border-emerald-300 text-emerald-900 font-extrabold text-[10px] uppercase flex items-center gap-1.5 w-fit">
              <span>📅</span>
              <span>{t('diffusion.details.agendaLinked', { id: gig.eventId })}</span>
            </span>
          </div>
        )}
        {gig.contractNumber && (
          <div className="text-[10px] font-mono font-bold text-purple-900">{t('diffusion.details.contractNumber', { num: gig.contractNumber })}</div>
        )}
        {gig.accountingMode === 'external_historical' && (
          <div className="pt-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-[var(--color-cordel-ocre)]/40 text-[var(--color-cordel-ocre)] font-extrabold text-[10px] uppercase">
              🗂️ {t('diffusion.details.externalHistoricalBadge')}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
