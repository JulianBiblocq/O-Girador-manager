import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Bloc de sélection des disciplines Percussion / Danse affiché à l'inscription
 * uniquement lorsque la section Danse de l'association est active.
 */
export default function OnboardingDisciplinePicker({
  formData,
  setFormData,
  submitting,
  isDisciplineMissing
}) {
  const { t } = useTranslation();
  return (
    <div
      id="field-discipline"
      className={`p-3 rounded transition-all flex flex-col gap-2.5 text-left ${
        isDisciplineMissing
          ? 'bg-red-50/90 border-2 border-dashed border-red-500 shadow-md ring-2 ring-red-400/40'
          : 'bg-white/60 dark:bg-black/20 border border-cordel-master-dark/15'
      }`}
    >
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-black uppercase text-cordel-wood tracking-wider flex items-center gap-1.5">
          🎭 {t('onboardingUi.disciplinePickerTitle')} <span className="text-red-500 font-bold">*</span>
        </label>
        {isDisciplineMissing && (
          <span className="text-[10px] font-black text-red-600 bg-red-100 px-2 py-0.5 rounded border border-red-300">
            ⚠️ {t('onboardingUi.selectionRequired')}
          </span>
        )}
      </div>

      {isDisciplineMissing && (
        <div className="p-2 rounded bg-red-100 border border-red-400 text-red-900 text-xs font-bold leading-snug">
          👉 {t('onboardingUi.disciplineRequiredHint')}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div
          onClick={() => !submitting && setFormData(prev => ({ ...prev, pratiquePercussion: !prev.pratiquePercussion }))}
          className={`p-3 rounded border cursor-pointer transition-all flex items-start gap-2.5 ${
            formData.pratiquePercussion
              ? 'bg-amber-100/90 border-amber-500 shadow-xs'
              : (isDisciplineMissing ? 'bg-white border-red-300 hover:border-red-500' : 'bg-white/40 dark:bg-black/10 border-cordel-master-dark/15 opacity-80')
          }`}
        >
          <input
            type="checkbox"
            id="pratiquePercussion"
            name="pratiquePercussion"
            checked={Boolean(formData.pratiquePercussion)}
            onChange={(e) => setFormData(prev => ({ ...prev, pratiquePercussion: e.target.checked }))}
            disabled={submitting}
            className="w-4 h-4 accent-cordel-wood cursor-pointer shrink-0 mt-0.5"
          />
          <div className="flex flex-col gap-0.5">
            <span className="font-heading font-bold text-xs uppercase text-cordel-wood flex items-center gap-1">
              🥁 {t('onboardingUi.disciplinePercussion')}
            </span>
            <span className="text-[10px] text-cordel-master-dark/80 font-medium">
              {t('onboardingUi.disciplinePercussionDesc')}
            </span>
          </div>
        </div>

        <div
          onClick={() => !submitting && setFormData(prev => ({ ...prev, pratiqueDanse: !prev.pratiqueDanse }))}
          className={`p-3 rounded border cursor-pointer transition-all flex items-start gap-2.5 ${
            formData.pratiqueDanse
              ? 'bg-amber-100/90 border-amber-500 shadow-xs'
              : (isDisciplineMissing ? 'bg-white border-red-300 hover:border-red-500' : 'bg-white/40 dark:bg-black/10 border-cordel-master-dark/15 opacity-80')
          }`}
        >
          <input
            type="checkbox"
            id="pratiqueDanse"
            name="pratiqueDanse"
            checked={Boolean(formData.pratiqueDanse)}
            onChange={(e) => setFormData(prev => ({ ...prev, pratiqueDanse: e.target.checked }))}
            disabled={submitting}
            className="w-4 h-4 accent-cordel-wood cursor-pointer shrink-0 mt-0.5"
          />
          <div className="flex flex-col gap-0.5">
            <span className="font-heading font-bold text-xs uppercase text-cordel-wood flex items-center gap-1">
              💃 {t('onboardingUi.disciplineDance')}
            </span>
            <span className="text-[10px] text-cordel-master-dark/80 font-medium">
              {t('onboardingUi.disciplineDanceDesc')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
