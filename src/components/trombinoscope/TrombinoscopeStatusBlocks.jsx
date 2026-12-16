import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import ImageLightboxModal from '../ImageLightboxModal';
import { XiloPeople } from '../XiloIcons';

const CordelImageEditor = React.lazy(() => import('../CordelImageEditor'));

/**
 * En-tête Cordel et badge de groupe du Trombinoscope.
 */
export function TrombinoscopeHeader({ currentGroupId, onBack, t }) {
  return (
    <>
      <div className={`text-center py-2 border-b-2 border-dashed border-cordel-master-dark/30 flex items-center ${onBack ? 'justify-between' : 'justify-center'}`}>
        {onBack && (
          <CordelButton variant="default" onClick={onBack} className="px-3 py-1 text-xs select-none">
            ← {t('common.back')}
          </CordelButton>
        )}
        <span className="panel-title text-xl font-extrabold tracking-wider text-cordel-wood flex items-center gap-1.5 select-none">
          <XiloPeople size={18} /> {t('trombinoscope.title')}
        </span>
        {onBack && <div className="w-16" />}
      </div>
      <div className="text-center -mt-2 select-none">
        <span className="text-[10px] uppercase font-bold tracking-widest text-cordel-master-dark opacity-65">
          {t('trombinoscope.group')}{currentGroupId || t('trombinoscope.noGroup')}
        </span>
      </div>
    </>
  );
}

/**
 * Squelette de chargement du Trombinoscope.
 */
export function TrombinoscopeLoadingSkeleton() {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8 gap-2 sm:gap-3 min-h-[300px] animate-pulse select-none">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((n) => (
        <div
          key={n}
          className="rounded-md border-2 border-dashed border-cordel-master-dark/20 bg-cordel-master-dark/5 overflow-hidden flex flex-col"
        >
          <div className="aspect-square w-full bg-cordel-master-dark/15" />
          <div className="p-1.5 flex flex-col items-center gap-1">
            <div className="h-2.5 bg-cordel-master-dark/20 rounded w-3/4" />
            <div className="h-2 bg-cordel-master-dark/10 rounded w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Bannière incitative affichée à l'adhérent effectif lorsqu'il n'a pas encore de portrait
 * (masquée s'il a activé le verrou « Rester sans photo »).
 */
export function TrombinoscopeMissingPhotoBanner({ isCompressing, noTrombiPhoto = false, onPickPhoto, t }) {
  if (noTrombiPhoto) return null;
  return (
    <div className="bg-amber-100 dark:bg-amber-950/40 border-2 border-dashed border-amber-600 text-amber-900 dark:text-amber-200 p-3 rounded-[var(--theme-border-radius)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-left shadow-sm select-none">
      <div className="flex items-center gap-2.5">
        <span className="text-2xl shrink-0">📸</span>
        <div>
          <span className="font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 text-[10px] block">
            {t('trombinoscope.bannerMissingTitle')}
          </span>
          <span className="font-bold text-[11px] leading-tight">
            {t('trombinoscope.bannerMissingDesc')}
          </span>
        </div>
      </div>
      <CordelButton
        type="button"
        variant="vert"
        useExtremeBorder={true}
        onClick={onPickPhoto}
        className="text-[10px] py-1.5 px-3 uppercase font-black shrink-0 flex items-center justify-center gap-1"
      >
        📸 {isCompressing ? t('common.loading') : t('trombinoscope.addMyPhoto')}
      </CordelButton>
    </div>
  );
}

/**
 * États d'erreur ou d'absence de résultat du Trombinoscope.
 */
export function TrombinoscopeStateBanner({ variant, message, onBack, t }) {
  if (variant === 'error') {
    return (
      <CordelCard variant="default" useExtremeBorder={true} className="text-center py-8">
        <p className="text-sm font-bold text-cordel-wood mb-4">{message}</p>
        <CordelButton variant="ocre" onClick={onBack}>{t('common.back')}</CordelButton>
      </CordelCard>
    );
  }
  if (variant === 'no-group') {
    return (
      <CordelCard variant="ocre" useExtremeBorder={false} className="p-3 text-left">
        <p className="text-xs leading-relaxed font-semibold">⚠️ {message}</p>
      </CordelCard>
    );
  }
  return (
    <CordelCard variant="default" useExtremeBorder={false} className="p-8 text-center bg-cordel-bg">
      <p className="text-xs font-bold opacity-75">{message}</p>
    </CordelCard>
  );
}

/**
 * Modale lazy d'édition / recadrage Xylogravure Cordel pour les portraits du Trombinoscope.
 */
export function TrombinoscopeEditorModal({ showEditor, selectedImage, locale, onComplete, onCancel, t }) {
  if (!showEditor) return null;

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full max-h-[95vh] overflow-y-auto">
        <React.Suspense
          fallback={
            <CordelCard variant="default" useExtremeBorder={true} className="p-8 flex flex-col items-center justify-center bg-cordel-bg">
              <div className="animate-spin text-4xl mb-4 select-none">⏳</div>
              <span className="font-bold text-xs uppercase tracking-widest text-cordel-master-dark opacity-75">
                {t('profileUi.loadingEditor')}
              </span>
            </CordelCard>
          }
        >
          <CordelImageEditor
            imageSrc={selectedImage}
            lang={locale || 'fr'}
            onComplete={onComplete}
            onCancel={onCancel}
          />
        </React.Suspense>
      </div>
    </div>
  );
}

/**
 * Modales auxiliaires (éditeur Cordel, input fichier masqué, lightbox portrait).
 */
export function TrombinoscopeAuxModals({
  photoActions,
  locale,
  onComplete,
  lightboxPhoto,
  onCloseLightbox,
  t
}) {
  return (
    <>
      <TrombinoscopeEditorModal
        showEditor={photoActions.showEditor}
        selectedImage={photoActions.selectedImage}
        locale={locale}
        onComplete={onComplete}
        onCancel={photoActions.closeEditor}
        t={t}
      />
      <input
        type="file"
        ref={photoActions.fileInputRef}
        accept="image/*,.heic,.heif"
        onChange={photoActions.handleFileSelected}
        className="hidden"
      />
      <input
        type="file"
        ref={photoActions.cameraInputRef}
        accept="image/*"
        capture="environment"
        onChange={photoActions.handleFileSelected}
        className="hidden"
      />
      <ImageLightboxModal
        isOpen={!!lightboxPhoto}
        photoURL={lightboxPhoto?.url}
        name={lightboxPhoto?.name}
        onClose={onCloseLightbox}
      />
    </>
  );
}
