import React from 'react';

const LABEL_CLASS = 'text-[10px] font-extrabold uppercase text-stone-800';
const INPUT_CLASS = 'text-xs font-bold px-3 py-2 border border-stone-300 rounded bg-white';
const EVENT_TYPES = ['Festival', 'Carnaval', 'Concert', 'Prive', 'Atelier', 'Autre'];

/** Champ de formulaire public : libellé + saisie (classes sémantiques partagées). */
function BookingField({ label, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label className={LABEL_CLASS}>{label}</label>
      {children}
    </div>
  );
}

/**
 * Champs du formulaire public de demande de prestation (hors pied d'actions).
 * Les libellés sont résolus via `t('publicBooking.*')` pour rester bilingues FR / PT-BR.
 */
export default function PublicBookingFormFields({ form, setField, t }) {
  const bind = (key, extraClass = '') => ({
    value: form[key],
    onChange: (e) => setField(key, e.target.value),
    className: `${INPUT_CLASS} ${extraClass}`
  });

  return (
    <>
      {/* Champ honeypot anti-robot dissimulé */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="booking-website">{t('publicBooking.honeypotLabel')}</label>
        <input id="booking-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setField('website', e.target.value)} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <BookingField label={t('publicBooking.organizerLabel')}>
          <input type="text" required placeholder={t('publicBooking.organizerPlaceholder')} {...bind('organizer')} />
        </BookingField>
        <BookingField label={t('publicBooking.eventNameLabel')}>
          <input type="text" placeholder={t('publicBooking.eventNamePlaceholder')} {...bind('eventName')} />
        </BookingField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <BookingField label={t('publicBooking.emailLabel')}>
          <input type="email" required placeholder={t('publicBooking.emailPlaceholder')} {...bind('contactEmail', 'font-mono')} />
        </BookingField>
        <BookingField label={t('publicBooking.phoneLabel')}>
          <input type="tel" placeholder={t('publicBooking.phonePlaceholder')} {...bind('contactPhone', 'font-mono')} />
        </BookingField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <BookingField label={t('publicBooking.dateLabel')}>
          <input type="date" required {...bind('date')} />
        </BookingField>
        <BookingField label={t('publicBooking.locationLabel')}>
          <input type="text" required placeholder={t('publicBooking.locationPlaceholder')} {...bind('location')} />
        </BookingField>
      </div>

      <BookingField label={t('publicBooking.eventTypeLabel')}>
        <select {...bind('eventType', 'w-full')}>
          {EVENT_TYPES.map((type) => (
            <option key={type} value={type}>{t(`publicBooking.eventTypes.${type}`)}</option>
          ))}
        </select>
      </BookingField>

      <BookingField label={t('publicBooking.messageLabel')}>
        <textarea rows={3} placeholder={t('publicBooking.messagePlaceholder')} {...bind('message', 'p-3 font-sans resize-none font-normal')} />
      </BookingField>
    </>
  );
}
