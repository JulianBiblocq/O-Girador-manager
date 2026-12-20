import React from 'react';

/**
 * En-tête d'introduction et d'action de l'onglet Suivi des prestations (Pôle Diffusion).
 * Affiche le bouton « + Nouveau dossier » (pleine largeur sur mobile) ou le badge CA en lecture seule.
 */
export default function GigsPipelineTabsBar({ isReadOnly, onCreate, t }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full border border-dashed border-cordel-master-dark/30 p-3.5 rounded-[6px_4px_8px_5px] bg-cordel-card-bg">
      <p className="text-xs text-encre-noire dark:text-cordel-bg-light opacity-85 leading-relaxed min-w-0 flex-1 m-0">
        🤝 {t('diffusion.bannerDesc')}
      </p>

      {!isReadOnly ? (
        <button
          type="button"
          data-tour="gigs-add-button"
          onClick={onCreate}
          className="w-full sm:w-auto justify-center text-xs font-black uppercase bg-cordel-vert text-white border border-encre-noire px-4 py-2 min-h-[40px] rounded shadow-[1.5px_1.5px_0px_0px_var(--color-encre-noire)] hover:brightness-105 cursor-pointer flex items-center gap-1.5 shrink-0"
        >
          <span>{t('diffusion.btnNewDossier')}</span>
        </button>
      ) : (
        <span className="self-start sm:self-center text-[10px] font-black uppercase px-2.5 py-1 rounded border border-amber-700/40 bg-amber-100 text-amber-900 shrink-0">
          {t('diffusion.readOnlyBadge')}
        </span>
      )}
    </div>
  );
}
