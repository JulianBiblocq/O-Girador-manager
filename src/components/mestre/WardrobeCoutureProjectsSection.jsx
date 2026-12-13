import React from 'react';
import CordelCard from '../CordelCard';
import WardrobeCoutureProjectForm from './WardrobeCoutureProjectForm';

/**
 * Section des projets couture du Pôle Costumerie (barre d'action, formulaire et tableau).
 * Extraite de `WardrobeManager.jsx` pour alléger le monolithe et appliquer la devise active.
 */
export default function WardrobeCoutureProjectsSection({
  projects = [],
  showProjectForm = false,
  setShowProjectForm,
  editingProject = null,
  setEditingProject,
  projectForm,
  setProjectForm,
  saving = false,
  handleProjectSubmit,
  handleEditProject,
  handleDeleteProject,
  formatAmount,
  currencySymbol,
  t
}) {
  const countKey = projects.length > 1
    ? 'wardrobeUi.coutureProjectsCountPlural'
    : 'wardrobeUi.coutureProjectsCountSingular';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between items-center bg-white/40 dark:bg-black/20 p-3 rounded border border-dashed border-encre-noire/15">
        <span className="text-xs font-bold text-cordel-master-dark">
          {t(countKey, { count: projects.length })}
        </span>
        <button
          data-tour="costumerie-new-project-btn"
          type="button"
          onClick={() => {
            setEditingProject(null);
            setProjectForm({ name: '', needs: '', cost: 0, status: 'a_commencer' });
            setShowProjectForm(!showProjectForm);
          }}
          className="text-[10px] font-black uppercase bg-cordel-vert hover:bg-cordel-vert/90 text-encre-noire border border-encre-noire px-3 py-1.5 rounded shadow-[1.5px_1.5px_0px_0px_#181716] cursor-pointer"
        >
          {showProjectForm ? t('costumerie.btnCloseForm') : `🧵 ${t('costumerie.btnCreateProject')}`}
        </button>
      </div>

      {showProjectForm && (
        <WardrobeCoutureProjectForm
          editingProject={editingProject}
          projectForm={projectForm}
          setProjectForm={setProjectForm}
          saving={saving}
          onSubmit={handleProjectSubmit}
          currencySymbol={currencySymbol}
          t={t}
        />
      )}

      <CordelCard data-tour="costumerie-projects-grid" variant="default" useExtremeBorder={true} className="p-0 overflow-hidden">
        <div className="w-full max-w-full overflow-x-auto">
          <table className="w-full text-left text-xs font-semibold border-collapse">
            <thead>
              <tr className="bg-cordel-bg border-b border-encre-noire text-[9px] uppercase font-black text-cordel-master-dark tracking-wider select-none">
                <th className="py-2 px-2 md:py-2.5 md:px-4">{t('costumerie.labelProject')}</th>
                <th className="py-2 px-2 md:py-2.5 md:px-4">{t('costumerie.besoinsRepertories')}</th>
                <th className="py-2 px-2 md:py-2.5 md:px-4 text-center">{t('costumerie.costEstimated')}</th>
                <th data-tour="costumerie-project-steps" className="py-2 px-2 md:py-2.5 md:px-4">{t('costumerie.statut')}</th>
                <th className="py-2 px-2 md:py-2.5 md:px-4 text-right">{t('costumerie.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-encre-noire/10">
              {projects.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center italic opacity-60">
                    {t('costumerie.aucunProjetCouturePourLe')}
                  </td>
                </tr>
              ) : (
                projects.map((proj) => (
                  <tr key={proj.id} className="hover:bg-white/20 transition-colors">
                    <td className="py-2 px-2 md:py-2.5 md:px-4 font-bold text-cordel-wood uppercase text-[10px]">
                      {proj.name}
                    </td>
                    <td className="py-2 px-2 md:py-2.5 md:px-4 max-w-xs truncate" title={proj.needs}>
                      {proj.needs || <span className="italic opacity-50">{t('costumerie.aucunBesoinSaisi')}</span>}
                    </td>
                    <td className="py-2 px-2 md:py-2.5 md:px-4 text-center font-black">
                      {formatAmount(Number(proj.cost) || 0)}
                    </td>
                    <td className="py-2 px-2 md:py-2.5 md:px-4 font-bold">
                      {proj.status === 'a_commencer' && `⏳ ${t('costumerie.statusToStart')}`}
                      {proj.status === 'en_cours' && `🧵 ${t('costumerie.statusInProgress')}`}
                      {proj.status === 'termine' && `✅ ${t('costumerie.termine')}`}
                    </td>
                    <td className="py-2 px-2 md:py-2.5 md:px-4 text-right">
                      <div className="flex gap-2.5 justify-end">
                        <button
                          type="button"
                          onClick={() => handleEditProject(proj)}
                          className="text-[10px] font-black uppercase text-cordel-wood hover:underline cursor-pointer"
                        >
                          {t('costumerie.btnEdit')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(proj.id)}
                          className="text-[10px] font-black uppercase text-red-600 hover:underline cursor-pointer"
                        >
                          {t('costumerie.supprimer')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CordelCard>
    </div>
  );
}
