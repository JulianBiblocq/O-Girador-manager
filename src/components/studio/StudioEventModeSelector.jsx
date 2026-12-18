import React from 'react';
import { useTranslation } from '../LanguageContext';
import { parseStudioEventDate } from '../../utils/studioSocialEventsUtils';

/**
 * Sélecteur à 3 modes du Studio Social :
 * - `📅 À venir` (chronologique ASC)
 * - `📸 Passés` (antéchronologique DESC + filtre par saison associative)
 * - `✍️ Publication libre` (sans événement lié, édition complète déverrouillée)
 */
export default function StudioEventModeSelector({
  studioMode = 'upcoming',
  onModeChange,
  upcomingCount = 0,
  pastCount = 0,
  selectedSeason = '',
  currentSeason = '',
  previousSeason = '',
  seasonOptions = [],
  onSeasonChange,
  filteredEvents = [],
  selectedEvent = null,
  onSelectEventId,
  onRegenerateText,
  intlLocale = 'fr-FR'
}) {
  const { t } = useTranslation();

  const modeTabs = [
    { id: 'upcoming', label: `📅 ${t('studioSocial.modeUpcoming')} (${upcomingCount})` },
    { id: 'past', label: `📸 ${t('studioSocial.modePast')} (${pastCount})` },
    { id: 'free', label: `✍️ ${t('studioSocial.modeFree')}` }
  ];

  const statusBadgeClass =
    selectedEvent?.statutPublication === 'approuve'
      ? 'theme-stamp-badge-vert'
      : selectedEvent?.statutPublication === 'en_attente'
      ? 'theme-stamp-badge-ocre'
      : 'theme-stamp-badge-dark';

  const statusBadgeLabel =
    selectedEvent?.statutPublication === 'approuve'
      ? t('studio.communication.approuve')
      : selectedEvent?.statutPublication === 'en_attente'
      ? t('studioVaralUi.statusPendingValidation')
      : t('studioVaralUi.statusDraft');

  return (
    <div data-tour="studio-social-mode-selector" className="flex flex-col gap-3">
      {/* Onglets de mode : À venir | Passés | Publication libre */}
      <div className="grid grid-cols-3 gap-1.5 bg-cordel-bg p-1 rounded border border-encre-noire/30 text-[10px] font-black uppercase tracking-wider">
        {modeTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onModeChange(tab.id)}
            className={`px-2 py-1.5 rounded transition-colors cursor-pointer ${
              studioMode === tab.id ? 'bg-cordel-wood text-white shadow-xs' : 'text-cordel-master-dark hover:bg-white/70'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Mode Passés : sélecteur de saison associative */}
      {studioMode === 'past' && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
              🗓️ {t('studioSocial.seasonLabel')}
            </label>
            <select
              value={selectedSeason}
              onChange={(e) => onSeasonChange(e.target.value)}
              className="theme-input text-xs font-bold py-1 px-2 bg-cordel-bg-light min-w-[170px]"
            >
              {seasonOptions.map((season) => (
                <option key={season} value={season}>
                  {t('studioSocial.seasonLabel')} {season}
                </option>
              ))}
              <option value="all">{t('studioSocial.allSeasons')}</option>
            </select>
          </div>

          {selectedSeason === currentSeason && filteredEvents.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-amber-50 border border-dashed border-[var(--color-cordel-ocre)] rounded text-xs">
              <span className="font-semibold text-amber-950">
                {t('studioSocial.noPastEventsInSeason', { season: currentSeason })}
              </span>
              {previousSeason && (
                <button
                  type="button"
                  onClick={() => onSeasonChange(previousSeason)}
                  className="px-2.5 py-1 text-[10px] font-black uppercase bg-[var(--color-cordel-ocre)] text-white rounded border border-encre-noire cursor-pointer hover:brightness-95"
                >
                  {t('studioSocial.switchToPreviousSeason', { season: previousSeason })}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mode Publication libre ou sélecteur d'événement filtré */}
      {studioMode === 'free' ? (
        <div className="p-2.5 bg-emerald-50/70 border border-dashed border-[var(--color-cordel-vert)] rounded text-xs font-semibold text-encre-noire">
          ✍️ {t('studioSocial.freeModeBanner')}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between items-center gap-2 flex-wrap">
            <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {t('studio.communication.selectionnerUnEvenement')}
            </label>
            {selectedEvent && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={onRegenerateText}
                  className="px-2 py-0.5 text-[9.5px] font-bold bg-white border border-encre-noire/60 rounded hover:bg-neutral-100 cursor-pointer text-encre-noire"
                >
                  🔄 {t('studioSocial.regenerateDefaultText')}
                </button>
                <span className={`theme-stamp-badge text-[8px] rotate-0 font-bold ${statusBadgeClass}`}>
                  {statusBadgeLabel}
                </span>
              </div>
            )}
          </div>

          <select
            onChange={(e) => onSelectEventId(e.target.value)}
            value={selectedEvent?.id || ''}
            className="theme-input w-full font-bold bg-cordel-bg-light"
          >
            <option value="" disabled>
              {filteredEvents.length > 0
                ? t('studio.communication.choisissezUnEvenement')
                : studioMode === 'past'
                ? t('studioSocial.noPastEventsInSeason', { season: selectedSeason })
                : t('studioSocial.noUpcomingEventsInMode')}
            </option>
            {filteredEvents.map((ev) => {
              const evDate = parseStudioEventDate(ev);
              const formattedDate = evDate
                ? evDate.toLocaleDateString(intlLocale, { day: '2-digit', month: '2-digit', year: 'numeric' })
                : '';
              const prefix = studioMode === 'past' ? '📸' : '📅';
              return (
                <option key={ev.id} value={ev.id}>
                  {prefix} {ev.titre} {formattedDate ? `- ${formattedDate}` : ''}
                </option>
              );
            })}
          </select>
        </div>
      )}
    </div>
  );
}
