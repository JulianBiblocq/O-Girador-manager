import React from 'react';
import { resolveEventTicketDateStub } from '../../utils/eventTicketDateUtils';

/**
 * Talon gauche du billet cranté d'événement (mono-jour, nocturne ou plage multi-jours).
 * Conserve un gabarit fixe w-16 sm:w-20 pour préserver l'alignement vertical des pointillés.
 */
export default function AgendaEventDateStub({ event, locale, t }) {
  const formatDuration = (count) => {
    const translated = typeof t === 'function' ? t('agenda.ticketMultiDayDuration', { count }) : null;
    if (translated && translated !== 'agenda.ticketMultiDayDuration') {
      return translated;
    }
    return `${count} ${String(locale || '').toLowerCase().startsWith('pt') ? 'dias' : 'jours'}`;
  };

  const { dayLabel, monthLabel, subLabel, isMultiDay, isCrossMonth } = resolveEventTicketDateStub(event, {
    locale,
    formatDuration
  });

  const paddingClass = isMultiDay ? 'pl-3 pr-1 sm:pl-3.5 sm:pr-1.5' : 'px-1 sm:px-2';
  const dayClass = isMultiDay
    ? 'text-sm sm:text-lg font-black tracking-tighter leading-none whitespace-nowrap'
    : 'text-xl sm:text-2xl font-black tracking-tighter leading-none';
  const monthClass = isCrossMonth
    ? 'text-[8px] sm:text-[9px] font-bold tracking-tight mt-0.5 whitespace-nowrap'
    : 'text-[9px] sm:text-[10px] font-bold tracking-widest mt-0.5 whitespace-nowrap';
  const subClass = isMultiDay
    ? 'text-[8px] sm:text-[9px] font-bold opacity-90 mt-0.5 sm:mt-1 whitespace-nowrap'
    : 'text-[8px] sm:text-[9px] font-semibold opacity-85 mt-0.5 sm:mt-1 whitespace-nowrap';

  return (
    <div
      className={`w-16 sm:w-20 shrink-0 flex flex-col justify-center items-center text-center border-r-2 border-dashed border-encre-noire/30 ${paddingClass} select-none`}
    >
      <span className={dayClass}>{dayLabel}</span>
      {monthLabel && <span className={monthClass}>{monthLabel}</span>}
      {subLabel && <span className={subClass}>{subLabel}</span>}
    </div>
  );
}
