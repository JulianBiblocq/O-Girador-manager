import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../LanguageContext';

/**
 * Modale Plein Écran / Zoom pour la consultation mobile du plan de scène.
 * Permet d'afficher la scène sans contrainte d'encart ni de hauteur,
 * avec option de zoom agrandi à la demande.
 *
 * @param {object} props
 * @param {boolean} props.isOpen Indique si la modale est affichée
 * @param {Function} props.onClose Fonction de fermeture
 * @param {string} props.eventTitle Titre de l'événement
 * @param {React.ReactNode} props.children Contenu complet de la scène à afficher
 */
export default function StageLayoutFullscreenModal({
  isOpen,
  onClose,
  eventTitle,
  children
}) {
  const { t } = useTranslation();
  const [zoomLevel, setZoomLevel] = useState(1);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      setZoomLevel(1);
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const toggleZoom = () => {
    setZoomLevel((prev) => (prev === 1 ? 1.35 : 1));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col justify-between p-2 sm:p-4 animate-fadeIn select-none"
    >
      {/* Barre supérieure d'actions */}
      <div className="w-full max-w-2xl mx-auto flex items-start justify-between gap-3 bg-cordel-bg-light dark:bg-neutral-900 border-2 border-encre-noire rounded-lg p-3 shadow-[2px_2px_0px_0px_#181716] mb-2 shrink-0 mt-2 sm:mt-0">
        <div className="flex-1 min-w-0 pr-2 flex items-start gap-2">
          <span className="text-base sm:text-lg">🎭</span>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-black text-cordel-wood uppercase tracking-wider break-words">
              {eventTitle || t('mestre.stageLayout.thStageLayout')}
            </span>
            <span className="text-[9px] font-bold text-encre-noire/70">
              {t('mestre.stageLayout.fullscreenSubtitle')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleZoom}
            className="text-[10px] font-black uppercase px-2.5 py-1 rounded border border-encre-noire bg-cordel-ocre text-encre-noire shadow-[1px_1px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer hover:brightness-95 flex items-center gap-1"
            title={t('mestre.stageLayout.zoomToggleTitle')}
          >
            <span>
              {zoomLevel > 1 ? t('mestre.stageLayout.zoomNormal') : t('mestre.stageLayout.zoomIn')}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -mt-2 rounded-lg text-encre-noire hover:text-cordel-wood hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer shrink-0 select-none touch-manipulation dark:text-stone-200"
            title={t('mestre.stageLayout.closeFullscreenTitle')}
            aria-label={t('common.close')}
          >
            <span className="text-xl font-black leading-none pointer-events-none">✕</span>
          </button>
        </div>
      </div>

      {/* Conteneur défilable contenant la scène */}
      <div className="flex-1 w-full max-w-2xl mx-auto overflow-auto bg-cordel-bg-light/95 dark:bg-neutral-900/95 border-2 border-encre-noire rounded-lg p-3 sm:p-5 shadow-[3px_3px_0px_0px_#181716] flex flex-col items-center justify-start">
        <div
          className="w-full flex flex-col items-center transition-transform duration-200 origin-top"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {children}
        </div>
      </div>

      {/* Barre inférieure de confort pour smartphone */}
      <div className="w-full max-w-2xl mx-auto pt-2 flex justify-center shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] text-xs font-black uppercase tracking-wider px-6 py-2 rounded-full border border-encre-noire bg-white dark:bg-neutral-800 text-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer flex items-center justify-center gap-1.5 touch-manipulation"
        >
          <span>✕</span> {t('mestre.stageLayout.closeFullscreenBtn')}
        </button>
      </div>
    </div>
  );
}
