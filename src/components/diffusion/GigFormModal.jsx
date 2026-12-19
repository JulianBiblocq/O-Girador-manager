import React, { useState, useEffect, useRef } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import EmailStatusBanner from './EmailStatusBanner';
import GigHistoricalFieldsSection from './GigHistoricalFieldsSection';
import GigOrganizerAutocompleteField from './GigOrganizerAutocompleteField';
import { GIG_STATUSES } from '../../config/gigStatuses';

export { GIG_STATUSES } from '../../config/gigStatuses';
import { toIsoDateString } from '../../utils/treasuryMathUtils';
import { getTodayIsoDate, isPastIsoDate, resolveDefaultPaymentDate } from '../../utils/gigPaymentDateUtils';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

const EMPTY_GIG_FORM = {
  eventName: '', organizer: '', contactId: null, contactEmail: '', contactPhone: '', date: '', location: '',
  amount: '', heureArrivee: '', heureBalances: '', heurePassage: '', nextRelanceDate: '', status: '1_demande',
  notes: '', contractNumber: '', invoiceNumber: '', paidAt: '', skipTreasuryTransaction: false, autoPromoteContact: true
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
  const skipTouchedRef = useRef(false);
  const paidAtTouchedRef = useRef(false);
  const isEditing = Boolean(initialData?.id);
  const setField = (key, value) => setFormData((prev) => {
    const next = { ...prev, [key]: value };
    if (key === 'date') {
      const todayIso = getTodayIsoDate();
      if (!paidAtTouchedRef.current) next.paidAt = resolveDefaultPaymentDate(value, todayIso);
      if (!skipTouchedRef.current && !initialData?.paidTransactionId) {
        next.skipTreasuryTransaction = isPastIsoDate(value, todayIso);
      }
    }
    return next;
  });
  const bind = (key) => ({ value: formData[key] ?? '', onChange: (e) => setField(key, e.target.value), className: DIFFUSION_INPUT_CLASS });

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
    const todayIso = getTodayIsoDate();
    const initialDate = toIsoDateString(initialData?.date);
    const hasTx = Boolean(initialData?.paidTransactionId);
    const defaultSkip = initialData?.accountingMode === 'external_historical'
      ? true
      : (!hasTx && isPastIsoDate(initialDate, todayIso));
    skipTouchedRef.current = Boolean(initialData?.accountingMode === 'external_historical');
    paidAtTouchedRef.current = Boolean(initialData?.paidAt);
    setFormData({
      ...Object.fromEntries(Object.entries(EMPTY_GIG_FORM).map(([key, fallback]) => [key, initialData?.[key] ?? fallback])),
      date: initialDate,
      nextRelanceDate: toIsoDateString(initialData?.nextRelanceDate),
      paidAt: toIsoDateString(initialData?.paidAt) || resolveDefaultPaymentDate(initialDate, todayIso),
      skipTreasuryTransaction: defaultSkip,
      autoPromoteContact: true,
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
      contactPhone: contact.telephone || prev.contactPhone,
      location: prev.location || contact.ville || ''
    }));
    setShowSuggestions(false);
  };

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

        <GigOrganizerAutocompleteField
          organizer={formData.organizer}
          contactId={formData.contactId}
          contacts={contacts}
          showSuggestions={showSuggestions}
          setShowSuggestions={setShowSuggestions}
          onOrganizerChange={(val) => setFormData((prev) => ({ ...prev, organizer: val, contactId: null }))}
          onDetachContact={() => setField('contactId', null)}
          onSelectContact={handleSelectContact}
        />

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

      <GigHistoricalFieldsSection
        formData={formData}
        isEditing={isEditing}
        hasExistingTreasuryTx={Boolean(initialData?.paidTransactionId)}
        onFieldChange={setField}
        onToggleSkipTreasury={(checked) => {
          skipTouchedRef.current = true;
          setField('skipTreasuryTransaction', checked);
        }}
        onPaidAtChange={(val) => {
          paidAtTouchedRef.current = true;
          setField('paidAt', val);
        }}
      />

      <Field label={t('diffusion.form.notes')}>
        <textarea rows={3} placeholder={t('diffusion.form.notesPlaceholder')} {...bind('notes')} className={`${DIFFUSION_INPUT_CLASS} resize-none`} />
      </Field>
    </DiffusionModalShell>
  );
}
