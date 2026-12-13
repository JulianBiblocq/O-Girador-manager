import React from 'react';
import { useTranslation } from '../../LanguageContext';

/**
 * Formulaire inline d'ajout ou d'édition d'une mention (@) du Studio.
 * Extrait de `MentionsSection.jsx` pour garantir un maintien large sous le plafond de 220 lignes utiles.
 */
export default function MentionFormInline({
  editingId,
  formLabel,
  setFormLabel,
  formHandle,
  setFormHandle,
  errorMessage,
  onSubmit,
  onCancel
}) {
  const { t } = useTranslation();

  return (
    <form
      onSubmit={onSubmit}
      className="my-3 p-3 bg-amber-50/60 dark:bg-neutral-800/60 border border-amber-300 dark:border-amber-700/50 rounded-md"
    >
      <div className="text-xs font-black uppercase text-cordel-wood mb-2">
        {editingId ? t('studio.lexique.modifierLaMention') : t('studio.lexique.ajouterUneMentionAuCarnet')}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-cordel-master-dark mb-1">
            {t('studio.lexique.libelleDuBoutonExO')}
          </label>
          <input
            type="text"
            value={formLabel}
            onChange={(e) => setFormLabel(e.target.value)}
            placeholder={t('studio.lexique.nomDuComptePartenaire')}
            className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-neutral-900 border border-encre-noire/30 rounded focus:outline-none focus:ring-1 focus:ring-[var(--color-cordel-vert)]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-cordel-master-dark mb-1">
            {t('studio.lexique.tagExactHandle')}
          </label>
          <input
            type="text"
            value={formHandle}
            onChange={(e) => setFormHandle(e.target.value)}
            placeholder={t('studio.lexique.nom_du_compte')}
            className="w-full text-xs px-2.5 py-1.5 bg-white dark:bg-neutral-900 border border-encre-noire/30 rounded focus:outline-none focus:ring-1 focus:ring-[var(--color-cordel-vert)]"
            required
          />
        </div>
      </div>

      {errorMessage && (
        <p className="text-[11px] font-bold text-[var(--color-cordel-rouge)] mt-2">
          ⚠️ {errorMessage}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 mt-3 pt-2 border-t border-dashed border-encre-noire/20">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1 rounded text-xs font-semibold bg-neutral-200 hover:bg-neutral-300 text-neutral-800 transition-all cursor-pointer"
        >
          {t('studio.lexique.annuler')}
        </button>
        <button
          type="submit"
          className="px-3 py-1 rounded text-xs font-bold text-white bg-[var(--color-cordel-vert)] hover:opacity-90 active:scale-95 transition-all shadow-xs cursor-pointer"
        >
          {t('studio.lexique.enregistrer')}
        </button>
      </div>
    </form>
  );
}
