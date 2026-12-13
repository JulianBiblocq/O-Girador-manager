import React from 'react';
import CordelCard from '../CordelCard';
import { useTranslation } from '../LanguageContext';

/**
 * Formulaire de démarrage d'un nouveau chantier d'assemblage en lutherie.
 * Extrait de `ProjectListCards.jsx` pour respecter la limite stricte des sous-modules.
 */
export default function ProjectCreateFormCard({
  models = [],
  membersList = [],
  newProjectData,
  setNewProjectData,
  onCreateProject,
  onCancel
}) {
  const { t } = useTranslation();

  return (
    <CordelCard variant="default" className="p-4 bg-cordel-vert/5 border-cordel-vert/30 mb-4">
      <h4 className="text-xs font-bold text-encre-noire uppercase mb-3">
        {t('lutherie.newAssemblyProjectTitle')}
      </h4>
      <form onSubmit={onCreateProject} className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <input
          type="text"
          placeholder={t('lutherieUi.projectNamePlaceholderGeneric')}
          value={newProjectData.nom}
          onChange={(e) => setNewProjectData((prev) => ({ ...prev, nom: e.target.value }))}
          required
          className="theme-input text-xs py-1.5 flex-1 min-w-[200px]"
        />
        <select
          value={newProjectData.modelId}
          onChange={(e) => setNewProjectData((prev) => ({ ...prev, modelId: e.target.value }))}
          required
          className="theme-input text-xs py-1.5 flex-1 min-w-[180px] bg-white"
        >
          <option value="">{t('lutherie.chooseVaralModelOpt')}</option>
          {models.map((m) => (
            <option key={m.id} value={m.id}>{m.nom} ({m.type})</option>
          ))}
        </select>
        <select
          value={newProjectData.artisanId || ''}
          onChange={(e) => setNewProjectData((prev) => ({ ...prev, artisanId: e.target.value }))}
          className="theme-input text-xs py-1.5 flex-1 min-w-[180px] bg-white"
        >
          <option value="">{t('lutherie.artisanCollectiveProjectOpt')}</option>
          {membersList.map((m) => (
            <option key={m.id} value={m.id}>
              👤 {m.prenom} {m.nom} {m.instrument ? `(${m.instrument})` : ''}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="text-[10px] font-bold px-3 border rounded hover:bg-stone-100 cursor-pointer"
          >
            {t('lutherie.btnCancel')}
          </button>
          <button
            type="submit"
            className="text-[10px] font-bold px-3 bg-cordel-vert text-white rounded cursor-pointer"
          >
            {t('lutherie.btnCreate')}
          </button>
        </div>
      </form>
    </CordelCard>
  );
}
