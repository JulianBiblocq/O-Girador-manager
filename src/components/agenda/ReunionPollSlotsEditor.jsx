/**
 * Sous-composant d'édition des créneaux proposés et de la restriction de vote
 * pour un sondage de réunion dans ReunionManager.jsx.
 */

import React from 'react';
import { useTranslation } from '../LanguageContext';

export default function ReunionPollSlotsEditor({
  pollSlots = [],
  onAddSlot,
  onRemoveSlot,
  onSlotChange,
  pollRestrictionType = 'aucun',
  setPollRestrictionType,
  pollTarget = '',
  setPollTarget,
  availableSections = []
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3 border-t border-dashed border-[var(--theme-border-color)]/15 pt-2">
      <label className="text-[9px] uppercase font-bold tracking-wider text-[var(--color-cordel-rouge)] flex items-center justify-between">
        <span>{t('lot2.reunionModal.pollSlotsLabel')}</span>
      </label>

      <div className="flex flex-col gap-2 max-h-52 overflow-y-auto pr-1">
        {pollSlots.map((slot, idx) => (
          <div key={idx} className="p-2 bg-[var(--cordel-paper)]/80 rounded border border-[var(--theme-border-color)]/20 flex flex-col gap-1.5 relative">
            <div className="flex justify-between items-center">
              <span className="text-[9px] font-extrabold text-[var(--color-cordel-rouge)] uppercase">
                {t('lot2.reunionModal.pollOptionLabel', { num: idx + 1 })}
              </span>
              {idx >= 2 && (
                <button
                  type="button"
                  onClick={() => onRemoveSlot(idx)}
                  className="text-[var(--color-cordel-rouge)] text-[10px] font-bold px-1 cursor-pointer"
                >
                  ✖
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <input
                type="date"
                value={slot.date}
                onChange={(e) => onSlotChange(idx, 'date', e.target.value)}
                required
                className="theme-input text-[11px] py-1 bg-white"
              />
              <input
                type="time"
                value={slot.timeStart}
                onChange={(e) => onSlotChange(idx, 'timeStart', e.target.value)}
                required
                className="theme-input text-[11px] py-1 bg-white"
              />
              <input
                type="time"
                value={slot.timeEnd}
                onChange={(e) => onSlotChange(idx, 'timeEnd', e.target.value)}
                className="theme-input text-[11px] py-1 bg-white"
              />
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onAddSlot}
        className="text-[9px] font-black uppercase text-[var(--color-cordel-rouge)] hover:underline text-left mt-0.5 cursor-pointer"
      >
        {t('lot2.reunionModal.pollAddSlot')}
      </button>

      <div className="flex flex-col gap-1 mt-1 pt-2 border-t border-dashed border-[var(--theme-border-color)]/15">
        <label className="text-[9px] uppercase font-bold tracking-wider">
          {t('lot2.reunionModal.pollRestrictionLabel')}
        </label>
        <select
          value={pollRestrictionType}
          onChange={(e) => {
            setPollRestrictionType(e.target.value);
            setPollTarget('');
          }}
          className="theme-input text-xs font-bold py-1 bg-white"
        >
          <option value="aucun">👥 {t('lot2.reunionModal.pollAllMembers')}</option>
          <option value="tag">🏷️ {t('lot2.reunionModal.pollByTag')}</option>
          <option value="instrument">🧭 {t('lot2.reunionModal.pollBySection')}</option>
        </select>
      </div>

      {pollRestrictionType === 'tag' && (
        <div className="flex flex-col gap-1">
          <label className="text-[9px] uppercase font-bold tracking-wider">{t('lot2.reunionModal.pollTagLabel')}</label>
          <input
            type="text"
            value={pollTarget}
            onChange={(e) => setPollTarget(e.target.value)}
            placeholder={t('lot2.reunionModal.pollTagPlaceholder')}
            className="theme-input text-xs font-bold py-1 bg-white"
          />
        </div>
      )}

      {pollRestrictionType === 'instrument' && (
        <div className="flex flex-col gap-1">
          <label className="text-[9px] uppercase font-bold tracking-wider">{t('lot2.reunionModal.pollSectionLabel')}</label>
          {availableSections.length > 0 ? (
            <select
              value={pollTarget}
              onChange={(e) => setPollTarget(e.target.value)}
              className="theme-input text-xs font-bold py-1 bg-white"
            >
              <option value="">{t('lot2.reunionModal.pollSectionChoose')}</option>
              {availableSections.map((sec) => (
                <option key={sec} value={sec}>{sec}</option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={pollTarget}
              onChange={(e) => setPollTarget(e.target.value)}
              placeholder={t('lot2.reunionModal.pollSectionFreePlaceholder')}
              className="theme-input text-xs font-bold py-1 bg-white"
            />
          )}
        </div>
      )}
    </div>
  );
}
