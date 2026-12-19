import React, { useState, useEffect } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import DiffusionContactHistoryFields from './DiffusionContactHistoryFields';
import { toIsoDateString } from '../../utils/treasuryMathUtils';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';
import { useTranslation } from '../LanguageContext';
import {
  DIFFUSION_INPUT_CLASS,
  DIFFUSION_LABEL_CLASS,
  DIFFUSION_CONTACT_TYPES,
  DIFFUSION_MONTH_CODES
} from './diffusionUiTokens';
import {
  PROSPECT_STATUSES,
  DEFAULT_HISTORY_FIELDS,
  normalizeProspectStatus,
  normalizeTargetMonth,
  normalizeContactHistoryFields
} from '../../utils/diffusionProspectUtils';

const EMPTY_CONTACT = {
  nom_structure: '', nom_contact: '', email: '', telephone: '', ville: '',
  type: 'Festival', notes: '', date_dernier_contact: '', date_prochaine_relance: '',
  relation_directe: false, statut_prospection: 'non_contacte', mois_cible: '', ne_pas_relancer: false,
  ...DEFAULT_HISTORY_FIELDS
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
export default function DiffusionContactFormModal({ contact = null, associationSettings = {}, saving = false, onClose, onSubmit }) {
  const { t } = useTranslation();
  const money = useDiffusionMoney(associationSettings);
  const [form, setForm] = useState(EMPTY_CONTACT);
  const bind = (key) => ({ value: form[key] ?? '', onChange: (e) => setForm((prev) => ({ ...prev, [key]: e.target.value })), className: DIFFUSION_INPUT_CLASS });

  useEffect(() => {
    if (contact) {
      setForm({
        ...EMPTY_CONTACT,
        ...Object.fromEntries(Object.entries(EMPTY_CONTACT).map(([key, fallback]) => [
          key,
          key.startsWith('date_') ? toIsoDateString(contact[key]) : (contact[key] ?? fallback)
        ])),
        relation_directe: contact.relation_directe === true,
        statut_prospection: normalizeProspectStatus(contact.statut_prospection),
        mois_cible: normalizeTargetMonth(contact.mois_cible),
        ne_pas_relancer: contact.ne_pas_relancer === true,
        ...normalizeContactHistoryFields(contact, money.currency)
      });
    } else {
      setForm({ ...EMPTY_CONTACT, date_dernier_contact: new Date().toISOString().split('T')[0] });
    }
  }, [contact, money.currency]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <DiffusionModalShell
      title={contact ? t('diffusion.crm.formTitleEdit') : t('diffusion.crm.formTitleNew')}
      maxWidth="max-w-2xl"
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
        <Field label={t('diffusion.crm.fieldProspectStatus')}>
          <select {...bind('statut_prospection')}>
            {PROSPECT_STATUSES.map((st) => <option key={st} value={st}>{t(`diffusion.crm.prospectStatus.${st}`)}</option>)}
          </select>
        </Field>
        <Field label={t('diffusion.crm.fieldTargetMonth')}>
          <select {...bind('mois_cible')}>
            <option value="">{t('diffusion.crm.noTargetMonth')}</option>
            {DIFFUSION_MONTH_CODES.map((m) => <option key={m} value={m}>{t(`diffusion.crm.months.${m}`)}</option>)}
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <label className="flex items-center gap-2 text-xs font-bold text-[var(--encre-noire)] cursor-pointer p-2 rounded border border-stone-200 bg-cordel-card-bg">
          <input
            type="checkbox"
            checked={Boolean(form.relation_directe)}
            onChange={(e) => setForm((prev) => ({ ...prev, relation_directe: e.target.checked }))}
          />
          <span>{t('diffusion.crm.fieldDirectRelation')}</span>
        </label>
        <label className="flex items-center gap-2 text-xs font-bold text-[var(--color-cordel-rouge)] cursor-pointer p-2 rounded border border-red-200 bg-red-50/60">
          <input
            type="checkbox"
            checked={Boolean(form.ne_pas_relancer)}
            onChange={(e) => setForm((prev) => ({ ...prev, ne_pas_relancer: e.target.checked }))}
          />
          <span>{t('diffusion.crm.fieldDoNotFollowUp')}</span>
        </label>
      </div>
      <DiffusionContactHistoryFields
        form={form}
        setForm={setForm}
        currency={money.currency}
        currencySymbol={money.symbol}
      />
      <Field label={t('diffusion.crm.fieldNotes')}>
        <textarea rows={3} placeholder={t('diffusion.crm.fieldNotesPlaceholder')} {...bind('notes')} className={`${DIFFUSION_INPUT_CLASS} resize-none`} />
      </Field>
    </DiffusionModalShell>
  );
}
