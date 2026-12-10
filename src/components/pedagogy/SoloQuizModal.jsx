/**
 * Coque modale réutilisable pour tous les QCM Solo du plateau Défis (<= 90 lignes utiles).
 * Voile flouté, carte Cordel centrée, titre + progression (QUESTION X / Y + score) et bouton ✕ unique.
 */

import React, { useEffect } from 'react';
import { useTranslation } from '../LanguageContext';

export default function SoloQuizModal({
  isOpen,
  onClose,
  title = '',
  icon = '🎯',
  progress = null,
  children
}) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasProgress = Boolean(progress && progress.total > 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs select-none"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-cordel-bg rounded-lg shadow-2xl border-2 border-encre-noire overflow-hidden text-left">
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#fdfaf2] border-b-2 border-dashed border-cordel-master-dark/20 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base shrink-0" aria-hidden="true">{icon}</span>
            <h2 className="text-xs sm:text-sm font-black uppercase text-cordel-wood tracking-wider truncate">
              {title}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {hasProgress && (
              <div className="flex items-center gap-2.5 text-[11px] font-black uppercase tracking-wider">
                <span className="text-cordel-wood">
                  {t('pedagogy.questionProgress', { current: progress.current, total: progress.total })}
                </span>
                {typeof progress.score === 'number' && (
                  <span className="text-[var(--color-cordel-vert)]">⭐ {progress.score}</span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              title={t('pedagogy.reflex.fermerBouton')}
              aria-label={t('pedagogy.reflex.fermerBouton')}
              className="w-8 h-8 rounded-full bg-encre-noire text-white font-black text-sm flex items-center justify-center border-2 border-white hover:bg-[var(--color-cordel-rouge)] cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="p-4 md:p-5 overflow-y-auto flex-1">
          {children}
        </div>
      </div>
    </div>
  );
}
