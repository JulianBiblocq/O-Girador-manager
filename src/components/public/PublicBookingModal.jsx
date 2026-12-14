import React, { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { useTranslation } from '../LanguageContext';
import PublicBookingFormFields from './PublicBookingFormFields';

/**
 * Modale Publique de Demande de Prestation / Booking pour la Vitrine SaaS.
 * Transmet la demande via la callable sécurisée `submitPublicBookingRequest` (Admin SDK ➔ `/gigs_pipeline`).
 */
const INITIAL_BOOKING_FORM = {
  organizer: '',
  contactEmail: '',
  contactPhone: '',
  eventName: '',
  date: '',
  location: '',
  eventType: 'Festival',
  message: '',
  website: ''
};

export default function PublicBookingModal({
  isOpen,
  onClose,
  groupId,
  associationName: associationNameProp = ''
}) {
  const { t, locale } = useTranslation();
  const associationName = associationNameProp || t('publicBooking.defaultAssociation');
  const [form, setForm] = useState(INITIAL_BOOKING_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!form.organizer.trim() || !form.contactEmail.trim() || !form.date || !form.location.trim()) {
      setErrorMessage(t('publicBooking.errorRequired'));
      return;
    }

    setSubmitting(true);
    setErrorMessage('');
    try {
      if (isDemoMode()) {
        setSubmitted(true);
        return;
      }

      const submitBookingFn = httpsCallable(functions, 'submitPublicBookingRequest');
      await submitBookingFn({
        groupId,
        organizer: form.organizer.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        eventName: form.eventName.trim() || t('publicBooking.defaultEventName', { type: form.eventType }),
        date: form.date,
        location: form.location.trim(),
        eventType: form.eventType,
        message: form.message.trim(),
        website: form.website.trim(),
        locale
      });

      setSubmitted(true);
    } catch (err) {
      console.error("PublicBookingModal - Erreur d'enregistrement :", err);
      setErrorMessage(
        err?.code === 'functions/resource-exhausted'
          ? t('publicBooking.errorRateLimit')
          : t('publicBooking.errorGeneric')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setErrorMessage('');
    setForm(INITIAL_BOOKING_FORM);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 select-none overflow-y-auto">
      <div className="w-full max-w-xl bg-[var(--public-bg,#F4ECD8)] text-[var(--public-text,#181716)] rounded-xl shadow-2xl p-5 sm:p-7 border border-amber-900/20 max-h-[92vh] overflow-y-auto text-left relative">
        
        {/* Bouton de fermeture */}
        <button
          type="button"
          onClick={handleResetAndClose}
          disabled={submitting}
          className="absolute top-4 right-4 text-stone-400 hover:text-stone-800 text-xl font-bold cursor-pointer"
        >
          ✕
        </button>

        {submitted ? (
          /* Message de succès chaleureux */
          <div className="py-8 text-center flex flex-col items-center gap-4">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center text-3xl shadow-inner animate-bounce">
              🎉
            </div>
            <h3 className="text-xl font-extrabold uppercase tracking-wide text-emerald-950">
              {t('publicBooking.successTitle')}
            </h3>
            <p className="text-sm font-medium leading-relaxed text-stone-700 max-w-md">
              {t('publicBooking.successBody', { organizer: form.organizer, association: associationName })}
            </p>
            <div className="p-3 bg-white border border-emerald-300 rounded text-xs font-semibold text-emerald-900 w-full max-w-md">
              {isDemoMode() ? (
                <span>🥁 {t('publicBooking.demoNotice')}</span>
              ) : (
                <span>📧 {t('publicBooking.emailNotice', { email: form.contactEmail })}</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleResetAndClose}
              className="mt-4 px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded-lg bg-[var(--public-btn-bg,#8B2A1A)] text-[var(--public-btn-text,#FFFFFF)] shadow-md hover:opacity-90 transition-all cursor-pointer"
            >
              {t('publicBooking.closeWindow')}
            </button>
          </div>
        ) : (
          /* Formulaire de booking */
          <div className="flex flex-col gap-4">
            <div className="border-b border-stone-300 pb-3">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-800">
                {t('publicBooking.eyebrow')}
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold uppercase text-cordel-wood">
                {t('publicBooking.title')}
              </h2>
              <p className="text-xs text-stone-600 font-medium">
                {t('publicBooking.subtitle', { association: associationName })}
              </p>
            </div>

            {errorMessage && (
              <div className="p-3 bg-red-100 border border-red-400 text-red-900 text-xs font-bold rounded">
                ⚠️ {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              <PublicBookingFormFields form={form} setField={setField} t={t} />

              {/* Bouton de Validation */}
              <div className="flex items-center justify-between pt-2 border-t border-dashed border-stone-300">
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  disabled={submitting}
                  className="text-xs font-bold text-stone-600 hover:text-stone-900 cursor-pointer"
                >
                  {t('publicBooking.cancel')}
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider rounded-lg bg-[var(--public-btn-bg,#8B2A1A)] text-[var(--public-btn-text,#FFFFFF)] shadow-md hover:opacity-95 transition-all cursor-pointer disabled:opacity-50"
                >
                  {submitting ? t('publicBooking.submitting') : t('publicBooking.submit')}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
