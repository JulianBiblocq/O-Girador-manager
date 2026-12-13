import React, { useState, useEffect, useRef } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import EmailStatusBanner from './EmailStatusBanner';
import { GIG_STATUSES } from '../../config/gigStatuses';

export { GIG_STATUSES } from '../../config/gigStatuses';
import { toIsoDateString } from '../../utils/treasuryMathUtils';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

const EMPTY_GIG_FORM = {
  eventName: '', organizer: '', contactId: null, contactEmail: '', contactPhone: '', date: '', location: '',
  amount: '', heureArrivee: '', heureBalances: '', heurePassage: '', nextRelanceDate: '', status: '1_demande', notes: ''
};

function Field({ label, children, className = '' }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label className={DIFFUSION_LABEL_CLASS}>{label}</label>
      {children}
    </div>
  );
}

/**
 * Formulaire de création / édition d'un dossier de prestation du Pôle Diffusion.
 * `initialData` avec un `id` = édition ; sans `id` = création pré-remplie (ex. depuis une fiche contact CRM).
 */
export default function GigFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  saving = false,
  groupId,
  associationSettings = null
}) {
  const { t } = useTranslation();
  const money = useDiffusionMoney(associationSettings);
  const { feedback, showFeedback } = useFeedbackBanner(5000);
  const [formData, setFormData] = useState(EMPTY_GIG_FORM);
  const [contacts, setContacts] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const blurTimerRef = useRef(null);
  const isEditing = Boolean(initialData?.id);
  const setField = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));
  const bind = (key) => ({ value: formData[key] ?? '', onChange: (e) => setField(key, e.target.value), className: DIFFUSION_INPUT_CLASS });

  useEffect(() => () => { if (blurTimerRef.current) clearTimeout(blurTimerRef.current); }, []);

  // Écoute temps réel du carnet CRM pour l'autocomplétion de l'organisateur
  useEffect(() => {
    if (!isOpen || !groupId) return undefined;
    const unsub = onSnapshot(
      collection(db, 'associations', groupId, 'contacts_diffusion'),
      (snap) => setContacts(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => console.warn('GigFormModal - Erreur contacts CRM :', err)
    );
    return () => unsub();
  }, [isOpen, groupId]);

  useEffect(() => {
    if (!isOpen) return;
    setFormData({
      ...Object.fromEntries(Object.entries(EMPTY_GIG_FORM).map(([key, fallback]) => [key, initialData?.[key] ?? fallback])),
      date: toIsoDateString(initialData?.date),
      nextRelanceDate: toIsoDateString(initialData?.nextRelanceDate),
      contactId: initialData?.contactId || null,
      status: initialData?.status || '1_demande'
    });
    setShowSuggestions(false);
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSelectContact = (contact) => {
    setFormData((prev) => ({
      ...prev,
      organizer: contact.nom_structure || contact.nom_contact || '',
      contactId: contact.id,
      contactEmail: contact.email || prev.contactEmail,
      contactPhone: contact.telephone || prev.contactPhone
    }));
    setShowSuggestions(false);
  };

  const term = (formData.organizer || '').trim().toLowerCase();
  const matchingContacts = term
    ? contacts.filter((c) => [c.nom_structure, c.nom_contact, c.email].some((v) => v && v.toLowerCase().includes(term))).slice(0, 5)
    : [];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.eventName.trim()) return showFeedback(t('diffusion.form.errorNoName'), 'error');
    onSubmit(formData);
  };

  return (
    <DiffusionModalShell
      icon="🎷"
      title={isEditing ? t('diffusion.form.titleEdit') : t('diffusion.form.titleNew')}
      maxWidth="max-w-xl"
      onClose={onClose}
      closeDisabled={saving}
      onSubmit={handleSubmit}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={saving} className="text-xs">{t('diffusion.common.cancel')}</CordelButton>
          <CordelButton type="submit" variant="vert" disabled={saving} className="text-xs font-bold uppercase">
            {saving ? t('diffusion.form.saving') : (isEditing ? t('diffusion.form.saveEdit') : t('diffusion.form.create'))}
          </CordelButton>
        </>
      )}
    >
      <EmailStatusBanner feedback={feedback} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label={t('diffusion.form.eventName')}>
          <input type="text" required placeholder={t('diffusion.form.eventNamePlaceholder')} {...bind('eventName')} />
        </Field>

        <div className="flex flex-col gap-1 relative">
          <div className="flex justify-between items-center">
            <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.form.organizer')}</label>
            {formData.contactId && (
              <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 flex items-center gap-1">
                <span>{t('diffusion.form.crmLinked')}</span>
                <button type="button" onClick={() => setField('contactId', null)} className="hover:text-[var(--color-cordel-rouge)] font-bold cursor-pointer" title={t('diffusion.form.crmDetach')}>✕</button>
              </span>
            )}
          </div>
          <input
            type="text"
            placeholder={t('diffusion.form.organizerPlaceholder')}
            autoComplete="off"
            {...bind('organizer')}
            onChange={(e) => {
              setFormData((prev) => ({ ...prev, organizer: e.target.value, contactId: null }));
              setShowSuggestions(e.target.value.trim().length > 0);
            }}
            onFocus={() => formData.organizer && setShowSuggestions(true)}
            onBlur={() => {
              if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
              blurTimerRef.current = setTimeout(() => setShowSuggestions(false), 250);
            }}
          />
          {showSuggestions && matchingContacts.length > 0 && (
            <div className="absolute top-full left-0 right-0 z-50 bg-[var(--theme-bg)] border-2 border-cordel-master-dark/30 rounded-md shadow-xl mt-1 max-h-48 overflow-y-auto">
              <div className="p-1 text-[9px] font-black uppercase text-cordel-wood bg-stone-100 border-b border-stone-200">{t('diffusion.form.crmSuggestions')}</div>
              {matchingContacts.map((contact) => (
                <button key={contact.id} type="button" onMouseDown={() => handleSelectContact(contact)} className="w-full text-left p-2 hover:bg-amber-50/20 flex flex-col gap-0.5 border-b border-stone-100 last:border-b-0 cursor-pointer">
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

        <Field label={t('diffusion.form.contactEmail')}><input type="email" placeholder={t('diffusion.form.contactEmailPlaceholder')} {...bind('contactEmail')} /></Field>
        <Field label={t('diffusion.form.contactPhone')}><input type="tel" placeholder={t('diffusion.form.contactPhonePlaceholder')} {...bind('contactPhone')} /></Field>
        <Field label={t('diffusion.form.date')}><input type="date" {...bind('date')} /></Field>
        <Field label={t('diffusion.form.location')}><input type="text" placeholder={t('diffusion.form.locationPlaceholder')} {...bind('location')} /></Field>
      </div>

      <div className="flex flex-col gap-1.5 p-2.5 bg-stone-50 border border-stone-200 rounded">
        <span className="text-[10px] font-extrabold uppercase text-stone-600 tracking-wider">{t('diffusion.form.schedulesTitle')}</span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <Field label={t('diffusion.form.arrival')}><input type="time" {...bind('heureArrivee')} /></Field>
          <Field label={t('diffusion.form.soundcheck')}><input type="time" {...bind('heureBalances')} /></Field>
          <Field label={t('diffusion.form.showTime')}><input type="time" {...bind('heurePassage')} /></Field>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-stone-50 p-3 rounded border border-stone-200">
        <Field label={t('diffusion.form.amount', { symbol: money.symbol })}><input type="number" min="0" step="0.01" placeholder="800" {...bind('amount')} /></Field>
        <Field label={t('diffusion.form.status')}>
          <select {...bind('status')}>
            {GIG_STATUSES.map((st) => <option key={st.id} value={st.id}>{t(st.labelKey)}</option>)}
          </select>
        </Field>
        <Field label={t('diffusion.form.nextFollowUp')}><input type="date" {...bind('nextRelanceDate')} /></Field>
      </div>

      <Field label={t('diffusion.form.notes')}>
        <textarea rows={3} placeholder={t('diffusion.form.notesPlaceholder')} {...bind('notes')} className={`${DIFFUSION_INPUT_CLASS} resize-none`} />
      </Field>
    </DiffusionModalShell>
  );
}
