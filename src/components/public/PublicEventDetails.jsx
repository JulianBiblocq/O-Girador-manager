import React from 'react';
import { useTranslation } from '../LanguageContext';
import { buildGoogleCalendarUrl } from '../../utils/calendarUtils';
import { isDemoMode } from '../../demo/demoManager';
import { isCustomDomainHost } from '../../utils/tenantUtils';
import { buildPublicVolunteerRelativeHref } from '../../utils/publicVolunteerUtils';
import { resolveLocalizedField, resolvePublicEventTypeLabel } from '../../utils/publicLocalizedTextHelper';

/**
 * Modale publique des détails d'un événement sur la Vitrine `Mostrador` (zéro fuite logistique interne).
 */
export default function PublicEventDetails({ event, onClose }) {
  const { t, locale } = useTranslation();

  if (!event) return null;

  const dateLocale = String(locale || 'fr').toLowerCase().startsWith('pt') ? 'pt-BR' : 'fr-FR';
  const dateObj = new Date(event.date);
  const formattedDate = !isNaN(dateObj.getTime())
    ? dateObj.toLocaleDateString(dateLocale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : t('vitrine.public.eventDateUpcoming');

  const formattedTime = !isNaN(dateObj.getTime())
    ? dateObj.toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' })
    : '';

  const imageUrl = event.imageUrl || event.coverImageUrl || event.socialThumbnailUrl || '';
  const eventTypeLabel = resolvePublicEventTypeLabel(event.type, t);
  const eventTitle = resolveLocalizedField(event, 'titre', locale) || eventTypeLabel;
  const eventDescription = resolveLocalizedField(event, 'description', locale);
  const eventLocation = resolveLocalizedField(event, 'lieu', locale);

  const generateGoogleCalendarUrl = () => {
    if (isNaN(dateObj.getTime())) return '#';
    return buildGoogleCalendarUrl(event);
  };

  const mapsSearchUrl = event.latitude && event.longitude
    ? `https://www.google.com/maps/search/?api=1&query=${event.latitude},${event.longitude}`
    : eventLocation
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(eventLocation)}`
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto flex flex-col relative text-left mt-2 sm:mt-0">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-10 min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-white/90 backdrop-blur-md border border-stone-300 text-stone-700 hover:bg-stone-100 flex items-center justify-center font-bold text-sm shadow-md cursor-pointer transition-all select-none touch-manipulation"
          title={t('common.close')}
          aria-label={t('common.close')}
        >
          <span className="text-xl font-black leading-none pointer-events-none">✕</span>
        </button>

        {imageUrl && (
          <div className="w-full h-64 sm:h-80 overflow-hidden bg-stone-100 relative">
            <img src={imageUrl} alt={eventTitle} className="w-full h-full object-cover" />
            <span
              className="absolute bottom-4 left-4 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded text-white shadow-md backdrop-blur-md"
              style={{ backgroundColor: 'var(--public-secondary, #15803D)' }}
            >
              {eventTypeLabel}
            </span>
          </div>
        )}

        <div className="p-6 sm:p-8 flex flex-col gap-6">
          {!imageUrl && (
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded text-white"
                style={{ backgroundColor: 'var(--public-secondary, #15803D)' }}
              >
                {eventTypeLabel}
              </span>
            </div>
          )}

          <h2
            className="text-2xl sm:text-3xl font-extrabold text-stone-900 leading-tight"
            style={{
              fontFamily: 'var(--public-font-heading, sans-serif)',
              color: 'var(--public-primary, #8B2A1A)'
            }}
          >
            {eventTitle}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-stone-50 rounded-xl border border-stone-200/80">
            <div className="flex items-start gap-3">
              <span className="text-xl">📅</span>
              <div className="flex flex-col">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  {t('vitrine.public.eventDateTimeLabel')}
                </span>
                <span className="text-sm font-semibold text-stone-800 capitalize">{formattedDate}</span>
                {formattedTime && (
                  <span className="text-xs text-stone-600 font-medium">
                    {t('vitrine.public.eventStartingFrom', { time: formattedTime })}
                  </span>
                )}
              </div>
            </div>

            {eventLocation && (
              <div className="flex items-start gap-3">
                <span className="text-xl">📍</span>
                <div className="flex flex-col">
                  <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    {t('vitrine.public.eventLocationLabel')}
                  </span>
                  <span className="text-sm font-semibold text-stone-800">{eventLocation}</span>
                  {mapsSearchUrl && (
                    <a
                      href={mapsSearchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-[var(--public-primary,#8B2A1A)] hover:underline mt-0.5 inline-flex items-center gap-1"
                    >
                      <span>{t('vitrine.public.viewOnGoogleMaps')} ↗</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {eventDescription && (
            <div className="flex flex-col gap-2">
              <h3
                className="text-xs font-bold uppercase tracking-wider text-stone-500"
                style={{ fontFamily: 'var(--public-font-heading, sans-serif)' }}
              >
                {t('vitrine.public.aboutThisEvent')}
              </h3>
              <p
                className="text-sm sm:text-base text-stone-700 whitespace-pre-line leading-relaxed"
                style={{ fontFamily: 'var(--public-font-body, sans-serif)' }}
              >
                {eventDescription}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-6">
            {event.lienSocial && (
              <a
                href={event.lienSocial}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider rounded-lg border border-stone-300 bg-stone-100 text-stone-800 hover:bg-stone-200 transition-all flex items-center gap-2"
              >
                <span>🔗 {t('vitrine.public.externalSocialLink')} ↗</span>
              </a>
            )}

            {event.publicVolunteerConfig?.enabled && event.id && (
              <a
                href={buildPublicVolunteerRelativeHref(event, {
                  isCustomDomain: typeof window !== 'undefined' && isCustomDomainHost(window.location.hostname),
                  isDemo: isDemoMode()
                })}
                className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider rounded-lg text-white shadow-md hover:brightness-110 transition-all flex items-center gap-2 bg-[var(--public-secondary,#2D6A4F)] [font-family:var(--public-font-heading,sans-serif)]"
              >
                <span>🙌 {t('vitrine.public.volunteerCtaBtn')}</span>
              </a>
            )}

            <a
              href={generateGoogleCalendarUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider rounded-lg text-white shadow-md hover:brightness-110 active:scale-95 transition-all ml-auto flex items-center gap-2 bg-[var(--public-btn-bg,var(--public-primary,#8B2A1A))] text-[var(--public-btn-text,#FFFFFF)] [font-family:var(--public-font-heading,sans-serif)]"
            >
              <span>📅 {t('vitrine.public.addToCalendarBtn')}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
