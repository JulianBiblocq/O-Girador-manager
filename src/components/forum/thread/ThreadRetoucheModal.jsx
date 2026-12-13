import React from 'react';
import CordelCard from '../../CordelCard';
import CordelButton from '../../CordelButton';

/**
 * Modale de saisie d'une demande de retouche pour une publication Studio Social (`ThreadValidationCard.jsx`).
 */
export default function ThreadRetoucheModal({
  isOpen,
  retoucheNote,
  setRetoucheNote,
  submittingAction = false,
  onClose,
  onSubmit,
  t
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-encre-noire/70 backdrop-blur-sm animate-fade-in select-none">
      <div className="relative w-full max-w-md">
        <CordelCard variant="default" useExtremeBorder={true} className="p-5 flex flex-col gap-4 text-left bg-cordel-bg">
          <div className="flex justify-between items-start border-b-2 border-dashed border-cordel-master-dark/25 pb-2">
            <h3 className="font-heading font-black text-base text-encre-noire tracking-wider uppercase flex items-center gap-1.5">
              {t('commsUi.retoucheModalTitle')}
            </h3>
            <button
              type="button"
              onClick={onClose}
              title={t('common.close')}
              className="text-base font-extrabold text-cordel-wood hover:text-red-600 cursor-pointer"
            >
              ✕
            </button>
          </div>

          <form onSubmit={onSubmit} className="flex flex-col gap-3">
            <p className="text-xs text-cordel-master-dark font-medium">
              {t('commsUi.retoucheModalDesc')}
            </p>

            <textarea
              value={retoucheNote}
              onChange={(e) => setRetoucheNote(e.target.value)}
              placeholder={t('commsUi.retoucheModalPlaceholder')}
              rows={4}
              required
              className="theme-input w-full text-xs p-2.5 font-medium border border-encre-noire bg-white rounded"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-dashed border-cordel-master-dark/20">
              <CordelButton
                type="button"
                variant="default"
                onClick={onClose}
                disabled={submittingAction}
                className="py-1.5 px-3 text-xs font-bold uppercase"
              >
                {t('common.cancel')}
              </CordelButton>
              <CordelButton
                type="submit"
                variant="ocre"
                useExtremeBorder={true}
                disabled={submittingAction || !retoucheNote.trim()}
                className="py-1.5 px-4 text-xs font-black uppercase tracking-wider"
              >
                {submittingAction ? t('forum.sendingMsg') : t('commsUi.sendRequestBtn')}
              </CordelButton>
            </div>
          </form>
        </CordelCard>
      </div>
    </div>
  );
}
