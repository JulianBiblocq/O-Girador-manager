// En-tête épuré du Répertoire adhérent : titre, sous-titre et accès au Carnet de chants.
import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * En-tête de la vue Répertoire côté Adhérent.
 * La recherche est désormais hébergée directement en haut du panneau liste gauche.
 *
 * @param {Object} props
 * @param {Function|null} [props.onOpenSongbook=null] - Ouvre la modale d'impression du Carnet de chants
 */
export default function MemberRepertoireHeader({ onOpenSongbook = null }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b-2 border-dashed border-cordel-master-dark/30">
      <div>
        <h2 className="text-sm font-extrabold tracking-widest text-cordel-wood uppercase">
          {t('repertoire.catalogTitle') || t('pedagogy.modals.repertoireDeLaSaison')}
        </h2>
        <p className="text-[11px] font-bold text-encre-noire/70 mt-0.5">
          {t('repertoire.memberSubtitle')}
        </p>
      </div>

      {onOpenSongbook && (
        <button
          type="button"
          onClick={onOpenSongbook}
          className="text-xs font-black uppercase tracking-wider bg-cordel-bg-light text-encre-noire border-2 border-encre-noire px-3 py-1.5 rounded shadow-[2px_2px_0px_0px_var(--encre-noire)] hover:bg-cordel-hover shrink-0 transition-all cursor-pointer select-none flex items-center gap-1.5"
          title={t('toadaPrint.modalTitleSongbook')}
        >
          <span>🖨️</span>
          <span>{t('toadaPrint.btnOpenSongbook')}</span>
        </button>
      )}
    </div>
  );
}
