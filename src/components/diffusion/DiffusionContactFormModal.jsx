import React, { useState, useEffect } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import { toIsoDateString } from '../../utils/treasuryMathUtils';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS, DIFFUSION_CONTACT_TYPES } from './diffusionUiTokens';

const EMPTY_CONTACT = {
  nom_structure: '', nom_contact: '', email: '', telephone: '', ville: '',
  type: 'Festival', notes: '', date_dernier_contact: '', date_prochaine_relance: ''
};

function Field({ label, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label className={DIFFUSION_LABEL_CLASS}>{label}</label>
      {children}
    </div>
  );
}

/**
 * Modale de création / édition d'une fiche contact du carnet CRM Diffusion.
 * `contact` null = création (dernier contact pré-rempli à aujourd'hui).
 */
export default function DiffusionContactFormModal({ contact = null, saving = false, onClose, onSubmit }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY_CONTACT);
  const bind = (key) => ({ value: form[key] ?? '', onChange: (e) => setForm((prev) => ({ ...prev, [key]: e.target.value })), className: DIFFUSION_INPUT_CLASS });

  useEffect(() => {
    if (contact) {
      setForm(Object.fromEntries(Object.entries(EMPTY_CONTACT).map(([key, fallback]) => [
        key,
        key.startsWith('date_') ? toIsoDateString(contact[key]) : (contact[key] ?? fallback)
      ])));
    } else {
      setForm({ ...EMPTY_CONTACT, date_dernier_contact: new Date().toISOString().split('T')[0] });
    }
  }, [contact]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <DiffusionModalShell
      title={contact ? t('diffusion.crm.formTitleEdit') : t('diffusion.crm.formTitleNew')}
      maxWidth="max-w-lg"
      onClose={onClose}
      closeDisabled={saving}
      onSubmit={handleSubmit}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} className="text-xs">{t('diffusion.common.cancel')}</CordelButton>
          <CordelButton type="submit" variant="vert" disabled={saving} className="text-xs font-extrabold">
            {saving ? t('diffusion.crm.saving') : t('diffusion.crm.validate')}
          </CordelButton>
        </>
      )}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label={t('diffusion.crm.fieldStructure')}><input type="text" required placeholder={t('diffusion.crm.fieldStructurePlaceholder')} {...bind('nom_structure')} /></Field>
        <Field label={t('diffusion.crm.fieldContact')}><input type="text" placeholder={t('diffusion.crm.fieldContactPlaceholder')} {...bind('nom_contact')} /></Field>
        <Field label={t('diffusion.crm.fieldEmail')}><input type="email" placeholder={t('diffusion.crm.fieldEmailPlaceholder')} {...bind('email')} /></Field>
        <Field label={t('diffusion.crm.fieldPhone')}><input type="tel" placeholder={t('diffusion.crm.fieldPhonePlaceholder')} {...bind('telephone')} /></Field>
        <Field label={t('diffusion.crm.fieldCity')}><input type="text" placeholder={t('diffusion.crm.fieldCityPlaceholder')} {...bind('ville')} /></Field>
        <Field label={t('diffusion.crm.fieldType')}>
          <select {...bind('type')}>
            {DIFFUSION_CONTACT_TYPES.map((type) => <option key={type} value={type}>{t(`diffusion.crm.types.${type}`)}</option>)}
          </select>
        </Field>
        <Field label={t('diffusion.crm.fieldLastContact')}><input type="date" {...bind('date_dernier_contact')} /></Field>
        <Field label={t('diffusion.crm.fieldNextFollowUp')}><input type="date" {...bind('date_prochaine_relance')} /></Field>
      </div>
      <Field label={t('diffusion.crm.fieldNotes')}>
        <textarea rows={3} placeholder={t('diffusion.crm.fieldNotesPlaceholder')} {...bind('notes')} className={`${DIFFUSION_INPUT_CLASS} resize-none`} />
      </Field>
    </DiffusionModalShell>
  );
}
