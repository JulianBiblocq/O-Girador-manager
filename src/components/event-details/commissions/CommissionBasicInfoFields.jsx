import React from 'react';
import { useTranslation } from '../../LanguageContext';

const ICON_SUGGESTIONS = ['📋', '👗', '🎸', '🍽️', '🎪', '🎺', '🛠️', '🚗', '🎨', '📸'];

/**
 * Sous-composant pour les informations de base d'une commission (Titre, Icône, Référents, Description).
 * Toutes les mutations sont fonctionnelles afin de ne jamais écraser une frappe en cours.
 */
export default function CommissionBasicInfoFields({
  formData,
  setFormData,
  allUsers = []
}) {
  const { t } = useTranslation();

  const handleToggleReferent = (userId) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.referentsIds) ? prev.referentsIds : [];
      if (current.includes(userId)) {
        return { ...prev, referentsIds: current.filter((id) => id !== userId) };
      }
      if (current.length < 2) {
        return { ...prev, referentsIds: [...current, userId] };
      }
      return prev;
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Titre & Icône */}
      <div className="flex gap-2">
        <div className="flex flex-col gap-1">
          <label className="font-bold text-stone-700">
            {t('eventCommissionsUi.fieldIconLabel')}
          </label>
          <input
            type="text"
            maxLength={2}
            value={formData.icone ?? ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, icone: e.target.value }))}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); } }}
            className="w-10 h-8 text-center text-base rounded border border-encre-noire/30 bg-white select-text"
          />
        </div>
        <div className="flex-1 flex flex-col gap-1">
          <label className="font-bold text-stone-700">
            {t('eventCommissionsUi.fieldTitleLabel')}
          </label>
          <input
            type="text"
            required
            placeholder={t('eventCommissionsUi.fieldTitlePlaceholder')}
            value={formData.titre ?? ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, titre: e.target.value }))}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); } }}
            className="h-8 px-2.5 rounded border border-encre-noire/30 bg-white font-bold select-text"
          />
        </div>
      </div>

      {/* Suggestions d'icônes */}
      <div className="flex items-center gap-1 flex-wrap">
        <span className="text-[10px] text-stone-500 mr-1">
          {t('eventCommissionsUi.fieldSuggestionsLabel')}
        </span>
        {ICON_SUGGESTIONS.map((ico) => (
          <button
            key={ico}
            type="button"
            onClick={() => setFormData((prev) => ({ ...prev, icone: ico }))}
            className={`w-6 h-6 rounded flex items-center justify-center border text-xs ${
              formData.icone === ico ? 'bg-amber-200 border-encre-noire' : 'bg-white border-stone-200'
            }`}
          >
            {ico}
          </button>
        ))}
      </div>

      {/* Binôme Référent (max 2) */}
      <div className="flex flex-col gap-1">
        <label className="font-bold text-stone-700">
          {t('eventCommissionsUi.fieldReferentPairLabel', { count: formData.referentsIds?.length || 0 })}
        </label>
        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 rounded border border-encre-noire/20 bg-white">
          {allUsers.map((u) => {
            const isSelected = (formData.referentsIds || []).includes(u.id);
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => handleToggleReferent(u.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold border transition-colors ${
                  isSelected
                    ? 'bg-[var(--color-cordel-vert)] text-white border-encre-noire'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {u.prenom || u.name || t('eventCommissionsUi.memberFallback')} {u.nom || ''} {isSelected && '✓'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Description générale 100 % contrôlée par l'état verrouillé */}
      <div className="flex flex-col gap-1">
        <label className="font-bold text-stone-700">
          {t('eventCommissionsUi.fieldSummaryLabel')}
        </label>
        <textarea
          rows={2}
          value={formData.description ?? ''}
          onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder={t('eventCommissionsUi.fieldSummaryPlaceholder')}
          className="p-2 rounded border border-encre-noire/30 bg-white text-xs select-text"
        />
      </div>

      <label className="flex items-center gap-2 text-xs font-bold cursor-pointer pt-1">
        <input
          type="checkbox"
          checked={Boolean(formData.isVolunteerCoordinator)}
          onChange={(e) => setFormData((prev) => ({ ...prev, isVolunteerCoordinator: e.target.checked }))}
          className="w-4 h-4 accent-[var(--color-cordel-vert)] rounded cursor-pointer"
        />
        <span>🤝 {t('eventCommissionsUi.fieldVolunteerCoordCheckbox')}</span>
      </label>
    </div>
  );
}
