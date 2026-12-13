import React from 'react';
import { useTranslation } from '../LanguageContext';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import {
  CAUTION_STATUS_OPTIONS,
  CAUTION_TYPES,
  getCautionStatusLabel,
  getCautionTypeLabel
} from './inventoryConstants';

/**
 * Sous-composant pour les champs détaillés d'une caution (montant, statut, type, référence).
 */
export default function InstrumentCautionFields({ groupId, caution, onChange, saving = false, t: propT }) {
  const { t: hookT } = useTranslation();
  const t = propT || hookT;
  const { symbol } = useAssociationCurrency(groupId);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-dashed border-cordel-master-dark/15 animate-fadeIn">
      {/* Montant de la caution */}
      <div className="flex flex-col gap-0.5">
        <label className="text-[8px] uppercase font-bold text-cordel-master-dark">
          {t('logisticsUi.cautionAmountLabel', { symbol })}
        </label>
        <input
          type="number"
          min="0"
          step="5"
          value={caution.montant !== undefined ? caution.montant : 150}
          onChange={(e) => onChange('montant', parseFloat(e.target.value) || 0)}
          disabled={saving}
          className="theme-input text-xs font-bold py-1 px-2 bg-white dark:bg-stone-800"
          placeholder="150"
        />
      </div>

      {/* Statut de la caution */}
      <div className="flex flex-col gap-0.5">
        <label className="text-[8px] uppercase font-bold text-cordel-master-dark">
          {t('inventory.cautionStatutLabel')}
        </label>
        <select
          value={caution.statut && caution.statut !== 'non_requise' ? caution.statut : 'en_attente'}
          onChange={(e) => onChange('statut', e.target.value)}
          disabled={saving}
          className={`theme-input text-xs font-black py-1 px-2 ${
            caution.statut === 'recue'
              ? 'bg-green-50 text-[var(--color-cordel-vert)] border-[#2d6a4f]/40'
              : caution.statut === 'restituee'
                ? 'bg-stone-100 text-stone-600 border-stone-300'
                : 'bg-amber-50 text-[var(--color-cordel-ocre)] border-[#c05621]/40'
          }`}
        >
          {CAUTION_STATUS_OPTIONS.filter((s) => s.id !== 'non_requise').map((sOpt) => (
            <option key={sOpt.id} value={sOpt.id}>
              {getCautionStatusLabel(sOpt.id, t)}
            </option>
          ))}
        </select>
      </div>

      {/* Type de garantie */}
      <div className="flex flex-col gap-0.5">
        <label className="text-[8px] uppercase font-bold text-cordel-master-dark">
          {t('inventory.cautionTypeLabel')}
        </label>
        <select
          value={caution.type || caution.typeGarantie || 'cheque'}
          onChange={(e) => onChange('type', e.target.value)}
          disabled={saving}
          className="theme-input text-xs font-bold py-1 px-2 bg-white dark:bg-stone-800"
        >
          {CAUTION_TYPES.map((tOpt) => (
            <option key={tOpt.id} value={tOpt.id}>
              {getCautionTypeLabel(tOpt.id, t)}
            </option>
          ))}
        </select>
      </div>

      {/* Référence / N° de chèque */}
      <div className="flex flex-col gap-0.5">
        <label className="text-[8px] uppercase font-bold text-cordel-master-dark">
          {t('inventory.cautionRefLabel')}
        </label>
        <input
          type="text"
          value={caution.referencePiece || caution.reference || ''}
          onChange={(e) => {
            onChange('referencePiece', e.target.value);
            onChange('reference', e.target.value);
          }}
          disabled={saving}
          placeholder={t('logistics.cautionRefPlaceholder')}
          className="theme-input text-xs font-bold py-1 px-2 bg-white dark:bg-stone-800"
        />
      </div>
    </div>
  );
}
