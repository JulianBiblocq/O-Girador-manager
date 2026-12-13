import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { translateLutherieStatus } from './lutherieDisplayUtils';
import ProjectCreateFormCard from './ProjectCreateFormCard';

/**
 * Vue liste et formulaire de création rapide des chantiers d'assemblage (Lutherie).
 * Extrait d'`InventoryProjectsView.jsx` pour respecter la loi anti-monolithe.
 */
export default function ProjectListCards({
  projects = [],
  models = [],
  membersList = [],
  isAuthorized = false,
  isAdding = false,
  setIsAdding,
  newProjectData,
  setNewProjectData,
  onCreateProject,
  onOpenProject,
  onDeleteProject
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-between items-center border-b border-dashed border-cordel-master-dark/30 pb-2">
        <div className="flex flex-col">
          <h3 className="text-sm font-extrabold tracking-widest text-cordel-wood uppercase flex items-center gap-2">
            {t('lutherie.workshopProjectsTitle')}
          </h3>
          <p className="text-[10px] text-stone-500 mt-1">{t('lutherie.workshopProjectsDesc')}</p>
        </div>
        {isAuthorized && (
          <CordelButton
            data-tour="lutherie-new-project-btn"
            variant="vert"
            onClick={() => setIsAdding(true)}
            className="text-xs shadow-md"
          >
            {t('lutherie.btnStartProject')}
          </CordelButton>
        )}
      </div>

      {isAdding && (
        <ProjectCreateFormCard
          models={models}
          membersList={membersList}
          newProjectData={newProjectData}
          setNewProjectData={setNewProjectData}
          onCreateProject={onCreateProject}
          onCancel={() => setIsAdding(false)}
        />
      )}

      {projects.length === 0 && !isAdding ? (
        <div className="text-center py-10 bg-white/40 border border-dashed border-cordel-master-dark/30 rounded">
          <span className="text-xs text-stone-500 font-bold">{t('lutherie.noProjectsInWorkshop')}</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((proj) => {
            const model = models.find((m) => m.id === proj.modelId);
            const totalParts = model?.parts?.length || 0;
            const assignedParts = proj.piecesAssignees?.length || 0;
            const progress = totalParts > 0 ? Math.round((assignedParts / totalParts) * 100) : 0;

            return (
              <CordelCard key={proj.id} variant="default" useExtremeBorder={true} className="p-4 flex flex-col gap-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="text-sm font-bold text-encre-noire">{proj.nom}</h4>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="text-[9px] text-cordel-wood uppercase font-bold tracking-wider">
                        {t('lutherie.modelSummary', { nom: model?.nom || t('lutherieUi.unknownLabel') })}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded font-semibold bg-stone-100 border border-stone-200 text-stone-700">
                        {proj.artisanNom ? `👤 ${proj.artisanNom}` : `🏛️ ${t('lutherieUi.collectiveProjectBadge')}`}
                      </span>
                    </div>
                  </div>
                  <span className="text-[9px] bg-cordel-master-dark/10 px-2 py-0.5 rounded text-encre-noire uppercase font-bold">
                    {translateLutherieStatus(proj.statut, t)}
                  </span>
                </div>

                <div className="flex flex-col gap-1 mt-2">
                  <div className="flex justify-between text-[10px] font-bold">
                    <span>{t('lutherie.assemblyProgress')}</span>
                    <span>{t('lutherie.piecesCountRatio', { assigned: assignedParts, total: totalParts })}</span>
                  </div>
                  <div className="w-full bg-stone-200 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${progress === 100 ? 'bg-cordel-vert' : 'bg-cordel-ocre'} transition-all`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 mt-2 pt-2 border-t border-dashed border-cordel-master-dark/20">
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj)}
                    className="text-[10px] font-bold text-cordel-wood hover:underline cursor-pointer"
                  >
                    {t('lutherie.btnOpenWorkbench')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id, proj.nom)}
                    className="text-[10px] font-bold text-red-500 hover:underline cursor-pointer"
                  >
                    {t('lutherie.btnCancel')}
                  </button>
                </div>
              </CordelCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
