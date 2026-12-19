import React, { useRef, useEffect } from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

/**
 * Champ organisateur avec autocomplétion temps réel depuis le Carnet de prospection
 * et badge de liaison/détachement de fiche contact (extrait de `GigFormModal.jsx`).
 */
export default function GigOrganizerAutocompleteField({
  organizer,
  contactId,
  contacts = [],
  showSuggestions,
  setShowSuggestions,
  onOrganizerChange,
  onDetachContact,
  onSelectContact
}) {
  const { t } = useTranslation();
  const blurTimerRef = useRef(null);

  useEffect(() => () => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
  }, []);

  const term = String(organizer || '').trim().toLowerCase();
  const matchingContacts = term
    ? contacts
      .filter((c) => [c.nom_structure, c.nom_contact, c.email].some((v) => v && v.toLowerCase().includes(term)))
      .slice(0, 5)
    : [];

  return (
    <div className="flex flex-col gap-1 relative">
      <div className="flex justify-between items-center">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.form.organizer')}</label>
        {contactId && (
          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 flex items-center gap-1">
            <span>{t('diffusion.form.crmLinked')}</span>
            <button
              type="button"
              onClick={onDetachContact}
              className="hover:text-[var(--color-cordel-rouge)] font-bold cursor-pointer"
              title={t('diffusion.form.crmDetach')}
            >
              ✕
            </button>
          </span>
        )}
      </div>
      <input
        type="text"
        placeholder={t('diffusion.form.organizerPlaceholder')}
        autoComplete="off"
        value={organizer ?? ''}
        className={DIFFUSION_INPUT_CLASS}
        onChange={(e) => {
          onOrganizerChange(e.target.value);
          setShowSuggestions(e.target.value.trim().length > 0);
        }}
        onFocus={() => organizer && setShowSuggestions(true)}
        onBlur={() => {
          if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
          blurTimerRef.current = setTimeout(() => setShowSuggestions(false), 250);
        }}
      />
      {showSuggestions && matchingContacts.length > 0 && (
        <div className="absolute top-full left-0 right-0 z-50 bg-[var(--theme-bg)] border-2 border-cordel-master-dark/30 rounded-md shadow-xl mt-1 max-h-48 overflow-y-auto">
          <div className="p-1 text-[9px] font-black uppercase text-cordel-wood bg-stone-100 border-b border-stone-200">
            {t('diffusion.form.crmSuggestions')}
          </div>
          {matchingContacts.map((contact) => (
            <button
              key={contact.id}
              type="button"
              onMouseDown={() => onSelectContact(contact)}
              className="w-full text-left p-2 hover:bg-amber-50/20 flex flex-col gap-0.5 border-b border-stone-100 last:border-b-0 cursor-pointer"
            >
              <span className="font-extrabold text-xs">{contact.nom_structure || contact.nom_contact}</span>
              <div className="flex items-center gap-2 text-[10px] text-stone-500 font-mono">
                {contact.nom_contact && contact.nom_structure && <span>👤 {contact.nom_contact}</span>}
                {contact.email && <span>✉️ {contact.email}</span>}
                {contact.telephone && <span>📞 {contact.telephone}</span>}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
