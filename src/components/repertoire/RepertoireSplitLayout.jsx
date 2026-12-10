// Coquille responsive 2 panneaux (Liste 1/3 + Pupitre 2/3) avec bascule mobile et deep-linking.
import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Mise en page partagée du Répertoire (Adhérent & Mestria).
 * Sur PC (>= md) : grille 2 colonnes (1/3 liste à gauche, 2/3 pupitre à droite).
 * Sur mobile (< md) : bascule fluide liste ➔ pupitre avec bouton retour.
 *
 * @param {Object} props
 * @param {Array} props.pieces - Liste filtrée des morceaux à afficher
 * @param {Array} [props.allPieces=[]] - Liste complète des morceaux (pour résoudre les deep-links)
 * @param {string|null} props.selectedPieceId - Identifiant du morceau sélectionné
 * @param {Function} props.onSelectPiece - Callback de sélection d'un morceau
 * @param {React.ReactNode} [props.topBannerSlot=null] - Emplacement bandeau supérieur (ex. presets non liés)
 * @param {boolean} [props.loading=false] - Indicateur de chargement
 * @param {boolean} [props.hasActiveFilter=false] - Indique si une recherche ou un filtre est actif
 * @param {React.ReactNode} [props.emptySlot=null] - Contenu affiché si le répertoire est totalement vide
 * @param {Function} props.renderListPanel - Render prop recevant ({ onSelectPiece }) pour le panneau gauche
 * @param {Function} props.renderPupitrePanel - Render prop pour le panneau droit
 */
export default function RepertoireSplitLayout({
  pieces = [],
  allPieces = [],
  selectedPieceId = null,
  onSelectPiece,
  topBannerSlot = null,
  loading = false,
  hasActiveFilter = false,
  emptySlot = null,
  renderListPanel,
  renderPupitrePanel
}) {
  const { t } = useTranslation();
  const [isMobilePupitreOpen, setIsMobilePupitreOpen] = useState(false);

  // Sélection automatique du 1er morceau filtré sur PC lorsque la sélection courante est absente du catalogue
  useEffect(() => {
    if (pieces.length === 0) return;
    const isCurrentVisible = pieces.some((piece) => piece.id === selectedPieceId);
    const existsInAll = allPieces.some((piece) => piece.id === selectedPieceId);
    if (!selectedPieceId || (!isCurrentVisible && !existsInAll)) {
      onSelectPiece(pieces[0].id);
    }
  }, [pieces, allPieces, selectedPieceId, onSelectPiece]);

  // Ouverture directe par deep-link (?pieceId=...) ou événement global open-repertoire-piece
  useEffect(() => {
    const focusTargetPiece = (targetId) => {
      if (!targetId) return false;
      const pool = allPieces.length > 0 ? allPieces : pieces;
      const exists = pool.some((piece) => piece.id === targetId);
      if (!exists && pool.length > 0) return false;
      onSelectPiece(targetId);
      setIsMobilePupitreOpen(true);
      return pool.length > 0 && exists;
    };

    try {
      const searchParams = new URLSearchParams(window.location.search);
      const urlPieceId = searchParams.get('pieceId');
      if (urlPieceId && focusTargetPiece(urlPieceId)) {
        // Nettoyer le paramètre une fois la cible résolue pour ne pas écraser une sélection ultérieure
        searchParams.delete('pieceId');
        const nextQuery = searchParams.toString();
        const nextUrl = window.location.pathname + (nextQuery ? `?${nextQuery}` : '');
        window.history.replaceState({ ...(window.history.state || {}), pieceId: null }, '', nextUrl);
      }
    } catch {
      // Ignorer si l'API URLSearchParams est indisponible
    }

    const handleCustomOpen = (event) => {
      focusTargetPiece(event.detail?.pieceId);
    };

    window.addEventListener('open-repertoire-piece', handleCustomOpen);
    return () => window.removeEventListener('open-repertoire-piece', handleCustomOpen);
  }, [allPieces, pieces, onSelectPiece]);

  // Sélection manuelle par clic dans la liste : bascule automatiquement vers le pupitre sur mobile
  const handleSelectFromList = useCallback(
    (pieceId) => {
      onSelectPiece(pieceId);
      setIsMobilePupitreOpen(true);
    },
    [onSelectPiece]
  );

  const isCatalogTotallyEmpty = !loading && allPieces.length === 0 && pieces.length === 0 && !hasActiveFilter;

  return (
    <div className="flex flex-col gap-4 w-full text-left">
      {topBannerSlot}

      {loading ? (
        <div className="p-8 text-center text-xs font-bold text-cordel-master-dark/70 animate-pulse">
          {t('pedagogy.modals.chargementDuRepertoire')}
        </div>
      ) : isCatalogTotallyEmpty ? (
        emptySlot || (
          <div className="p-8 text-center bg-cordel-bg-light border-2 border-dashed border-cordel-master-dark/30 rounded-lg text-xs font-bold text-cordel-master-dark/80">
            {t('pedagogy.modals.aucunMorceauNEst')}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start w-full">
          {/* Panneau gauche (1/3 sur PC, pleine largeur sur mobile quand le pupitre est fermé) */}
          <div className={`${isMobilePupitreOpen ? 'hidden md:block' : 'block'} md:col-span-4 min-w-0`}>
            {renderListPanel({ onSelectPiece: handleSelectFromList })}
          </div>

          {/* Panneau droit (2/3 sur PC, pleine largeur sur mobile avec retour liste) */}
          <div className={`${isMobilePupitreOpen ? 'block' : 'hidden md:block'} md:col-span-8 min-w-0 flex flex-col gap-2.5`}>
            <div className="md:hidden flex items-center">
              <button
                type="button"
                onClick={() => setIsMobilePupitreOpen(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border-2 border-encre-noire bg-cordel-bg-light text-encre-noire hover:bg-cordel-hover text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_var(--encre-noire)] cursor-pointer select-none"
              >
                <span>←</span>
                <span>{t('repertoire.backToList')}</span>
              </button>
            </div>

            {renderPupitrePanel()}
          </div>
        </div>
      )}
    </div>
  );
}
