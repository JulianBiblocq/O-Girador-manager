// Micro-slots Cordel pour Mestria > Répertoire : carte de création Culture et état catalogue vide.
import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { XiloBook } from '../XiloIcons';
import PupitreMiniCard from '../repertoire/PupitreMiniCard';
import RepertoireUnlinkedPresetsBanner from './RepertoireUnlinkedPresetsBanner';
import { useTranslation } from '../LanguageContext';

/**
 * Carte-miniature d'action « ➕ Créer une fiche Culture » injectée dans la grille du tiroir Supports
 * lorsque le morceau sélectionné n'a pas encore de fiche culturelle liée.
 */
export function MestreCreateCultureCard({ piece, onCreateCulture }) {
  const { t } = useTranslation();

  if (!piece || piece.hasCulture) return null;

  return (
    <PupitreMiniCard
      icon={<XiloBook size={15} />}
      title={t('mestre.repertoire.createCultureCardTitle')}
      accent="ocre"
      badge={
        <span className="text-[10px] font-black px-1.5 py-0.5 rounded border border-[var(--color-cordel-ocre)]/50 bg-cordel-bg text-cordel-wood">
          ➕
        </span>
      }
      mobileSubtitle={t('mestre.repertoire.createCultureCardEmptyHint')}
      actionLabel={t('mestre.repertoire.createCultureCardAction')}
      titleAttr={t('mestre.repertoire.createCultureFromContextTitle')}
      onClick={() => onCreateCulture && onCreateCulture(piece)}
    >
      <p className="text-[10.5px] text-encre-noire/80 leading-snug line-clamp-3">
        {piece.activeHistoire || t('mestre.repertoire.createCultureCardEmptyHint')}
      </p>
    </PupitreMiniCard>
  );
}

/**
 * État vide Cordel affiché lorsque le répertoire de l'association ne contient encore aucun morceau.
 */
export function MestreEmptyCatalogCard({ onAddFirstPiece }) {
  const { t } = useTranslation();

  return (
    <CordelCard
      variant="default"
      useExtremeBorder={true}
      className="p-10 text-center flex flex-col items-center gap-3"
    >
      <span className="text-4xl">📜</span>
      <p className="text-xs font-bold text-encre-noire/75">
        {t('pedagogy.modals.aucunMorceauNEst')}
      </p>
      <CordelButton
        type="button"
        variant="ocre"
        onClick={onAddFirstPiece}
        className="py-1 px-3 text-xs font-black uppercase tracking-wider"
      >
        {t('mestre.repertoire.addFirstPiece')}
      </CordelButton>
    </CordelCard>
  );
}

/**
 * Bandeau supérieur de Mestria > Répertoire : alerte d'erreur éventuelle + presets non liés.
 */
export function MestreTopBannerSlot({
  error = null,
  unlinkedPresets = [],
  onImportPreset,
  importingPresetId = null
}) {
  const { t } = useTranslation();

  return (
    <>
      {error && (
        <div className="p-3 bg-cordel-bg-light border-2 border-[var(--color-cordel-rouge)] text-[var(--color-cordel-rouge)] rounded font-bold text-xs flex items-center gap-2">
          <span>⚠️</span>
          <span>{t('mestre.repertoire.errLoadRepertoire')}</span>
        </div>
      )}
      <RepertoireUnlinkedPresetsBanner
        unlinkedPresets={unlinkedPresets}
        onImportPreset={onImportPreset}
        importingPresetId={importingPresetId}
      />
    </>
  );
}

/**
 * Notification toast flottante confirmant les actions Mestre (import, synchro, suppression).
 */
export function MestreToastBanner({ message = null }) {
  if (!message) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 p-3 bg-[var(--color-cordel-vert)] text-[var(--theme-bg)] text-xs font-black uppercase tracking-wider rounded shadow-[2px_2px_0px_0px_var(--encre-noire)] border-2 border-encre-noire">
      ✓ {message}
    </div>
  );
}
