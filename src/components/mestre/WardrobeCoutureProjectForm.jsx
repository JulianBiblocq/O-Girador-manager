import React from 'react';

/**
 * Formulaire de création ou d'édition d'un projet de confection couture.
 * Utilise le symbole monétaire dynamique de l'association (`EUR | BRL`).
 */
export default function WardrobeCoutureProjectForm({
  editingProject = null,
  projectForm,
  setProjectForm,
  saving = false,
  onSubmit,
  currencySymbol,
  t
}) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3.5 bg-white/40 dark:bg-black/20 p-4 rounded border border-dashed border-encre-noire/15 text-xs text-left">
      <span className="font-extrabold text-cordel-wood uppercase tracking-wider text-[10px] border-b border-dashed border-encre-noire/10 pb-1">
        {editingProject ? t('wardrobeUi.editProjectTitle') : t('wardrobeUi.launchProjectTitle')}
      </span>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="text-[9px] uppercase font-bold text-cordel-master-dark">
            {t('costumerie.nomDuProjet')}
          </label>
          <input
            type="text"
            required
            disabled={saving}
            value={projectForm.name}
            onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
            placeholder={t('costumerie.exNouvellesJupesBlanches')}
            className="theme-input font-bold py-1.5 px-2 bg-cordel-bg-light"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[9px] uppercase font-bold text-cordel-master-dark">
            {t('wardrobeUi.costEstimatedWithCurrency', { symbol: currencySymbol })}
          </label>
          <input
            type="number"
            step="0.01"
            disabled={saving}
            value={projectForm.cost}
            onChange={(e) => setProjectForm({ ...projectForm, cost: parseFloat(e.target.value) || 0 })}
            placeholder={t('costumerie.ex15000')}
            className="theme-input font-bold py-1.5 px-2 bg-cordel-bg-light"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[9px] uppercase font-bold text-cordel-master-dark">
            {t('costumerie.statut')}
          </label>
          <select
            disabled={saving}
            value={projectForm.status}
            onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value })}
            className="theme-input font-bold py-1.5 px-2 bg-cordel-bg-light"
          >
            <option value="a_commencer">{t('costumerie.aCommencer')}</option>
            <option value="en_cours">{t('costumerie.statusInProgress')}</option>
            <option value="termine">{t('costumerie.termine')}</option>
          </select>
        </div>

        <div className="flex flex-col gap-1 col-span-1 sm:col-span-4">
          <label className="text-[9px] uppercase font-bold text-cordel-master-dark">
            {t('costumerie.besoinsAccessoiresMetrageDeTissu')}
          </label>
          <textarea
            disabled={saving}
            value={projectForm.needs}
            onChange={(e) => setProjectForm({ ...projectForm, needs: e.target.value })}
            placeholder={t('costumerie.ex20mDeTissuCoton')}
            className="theme-input font-bold py-1.5 px-2 bg-cordel-bg-light h-16 resize-none"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-1">
        <button
          type="submit"
          disabled={saving}
          className="text-[10px] font-black uppercase bg-cordel-ocre text-encre-noire border border-encre-noire px-3 py-1.5 rounded shadow-[1.5px_1.5px_0px_0px_#181716] cursor-pointer"
        >
          {saving ? t('common.saving') : t('costumerie.btnCreateProjectAction')}
        </button>
      </div>
    </form>
  );
}
