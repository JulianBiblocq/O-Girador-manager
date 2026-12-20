import React from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { useModalEscape } from '../../hooks/useModalEscape';
import { useFeaturedVideoEditor } from '../../hooks/useFeaturedVideoEditor';
import FeaturedVideoEditorFields from './FeaturedVideoEditorFields';
import FeaturedVideoItemsStrip from './FeaturedVideoItemsStrip';

/**
 * Coquille modale Cordel légère pour configurer le ruban « Vidéo à la une » depuis l'Accueil.
 * Délègue toute la logique métier et la sauvegarde RBAC (`saveStudioSettings`) à `useFeaturedVideoEditor`.
 */
export default function ModalVideoALaUne({ isOpen, onClose, videoALaUne, groupId }) {
  const { t } = useTranslation();

  const editor = useFeaturedVideoEditor({
    videoALaUne,
    groupId,
    isOpen,
    initialActiveWhenEmpty: true,
    onSaved: onClose,
    t
  });

  useModalEscape(onClose, isOpen && !editor.saving);

  if (!isOpen) return null;

  const hasExistingContent = Boolean(
    videoALaUne?.url ||
      videoALaUne?.playlistId ||
      (Array.isArray(videoALaUne?.items) && videoALaUne.items.length > 0)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('lot9Ui.featuredVideoHomeTitle')}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in select-none"
    >
      <div className="max-w-2xl w-full bg-cordel-bg text-left relative rounded-[8px_12px_10px_9px] border-2 border-encre-noire shadow-[4px_4px_0px_0px_var(--color-encre-noire)] overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-4 border-b-2 border-dashed border-cordel-master-dark/25 flex items-center justify-between bg-cordel-bg">
          <div className="flex items-center gap-2">
            <span className="text-xl">🎬</span>
            <div>
              <h3 className="font-heading font-black text-sm uppercase tracking-wide text-cordel-wood">
                {t('lot9Ui.featuredVideoHomeTitle')}
              </h3>
              <p className="text-[10px] text-cordel-master-dark/75 font-semibold">
                {t('lot9Ui.modalVideoSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={editor.saving}
            className="w-7 h-7 rounded border border-encre-noire/30 bg-cordel-bg-light hover:brightness-95 flex items-center justify-center font-bold text-xs text-encre-noire cursor-pointer disabled:opacity-50"
            title={t('common.close')}
          >
            ✕
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex flex-col gap-4">
          <FeaturedVideoEditorFields editor={editor} t={t} />

          <FeaturedVideoItemsStrip
            items={editor.draft.items}
            onMoveItem={editor.handleMoveItem}
            onPinItem={editor.handlePinItem}
            onRemoveItem={editor.handleRemoveItem}
            statusMsg={editor.statusMsg}
            errorMsg={editor.errorMsg}
            disabled={editor.saving}
            t={t}
          />
        </div>

        <div className="p-3 border-t-2 border-dashed border-cordel-master-dark/20 bg-cordel-bg flex items-center justify-between gap-2 flex-wrap">
          {hasExistingContent ? (
            <CordelButton
              type="button"
              variant="rouge"
              useExtremeBorder={true}
              onClick={() => editor.handleSave(false)}
              disabled={editor.saving}
              className="text-[10px] font-black uppercase tracking-wider px-3 py-1.5"
            >
              {t('lot9Ui.modalVideoRemoveBtn')}
            </CordelButton>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 ml-auto">
            <CordelButton
              type="button"
              variant="default"
              onClick={onClose}
              disabled={editor.saving}
              className="text-[10px] font-black uppercase tracking-wider px-3 py-1.5"
            >
              {t('common.cancel')}
            </CordelButton>
            <CordelButton
              type="button"
              variant="vert"
              useExtremeBorder={true}
              onClick={() => editor.handleSave()}
              disabled={editor.saving || editor.loadingPlaylist}
              className="text-[10px] font-black uppercase tracking-wider px-4 py-1.5 shadow-[2px_2px_0px_0px_var(--color-encre-noire)]"
            >
              {editor.saving ? t('lot9Ui.modalVideoSaving') : t('lot9Ui.modalVideoSaveBtn')}
            </CordelButton>
          </div>
        </div>
      </div>
    </div>
  );
}
