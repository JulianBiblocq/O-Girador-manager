import React from 'react';
import CordelButton from '../CordelButton';

/**
 * Modale d'édition d'un badge existant (intitulés masculin/féminin et héritage `inheritsFrom`).
 * Extraite de `TagManager.jsx` (protocole anti-monolithe — Lot 9.1).
 */
export default function TagEditModal({
  editingTag,
  editNomM,
  setEditNomM,
  editNomF,
  setEditNomF,
  editInheritsFrom,
  setEditInheritsFrom,
  tagsList = [],
  saving = false,
  onClose,
  onSubmit,
  t
}) {
  if (!editingTag) return null;

  return (
    <div
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && !saving && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-encre-noire/70 backdrop-blur-xs select-none outline-none animate-fade-in"
    >
      <div className="relative w-full max-w-md max-h-[90vh] flex flex-col rounded-lg bg-cordel-bg border-2 border-cordel-master-dark/40 shadow-2xl overflow-hidden text-left">
        <div className="flex-shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/25 flex justify-between items-start bg-cordel-bg">
          <h3 className="font-heading font-black text-base text-encre-noire tracking-wider uppercase">
            ✏️ {t('tagManager.editModalTitle')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-base font-extrabold text-cordel-wood hover:text-red-600 cursor-pointer"
            title={t('profileUi.closeEscTitle')}
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                👨 {t('tagManager.nomM')} *
              </label>
              <input
                type="text"
                value={editNomM}
                onChange={(e) => setEditNomM(e.target.value)}
                required
                maxLength={30}
                className="theme-input text-xs py-2 font-bold w-full"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                👩 {t('tagManager.nomF')} *
              </label>
              <input
                type="text"
                value={editNomF}
                onChange={(e) => setEditNomF(e.target.value)}
                required
                maxLength={30}
                className="theme-input text-xs py-2 font-bold w-full"
              />
            </div>

            <div className="flex flex-col gap-1.5 pt-3 border-t border-dashed border-cordel-master-dark/15">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1">
                🔗 {t('tagManager.inheritsFromLabel')}
              </label>
              <p className="text-[9.5px] text-cordel-master-dark/75 font-medium leading-tight">
                {t('tagManager.inheritsFromHelp')}
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 border border-cordel-master-dark/20 rounded bg-white/50 dark:bg-black/20 mt-1">
                {tagsList
                  .filter((tItem) => tItem.id.toLowerCase() !== editingTag.id.toLowerCase())
                  .map((parentTag) => {
                    const isChecked = editInheritsFrom.includes(parentTag.id);
                    return (
                      <label
                        key={`edit-inherit-${parentTag.id}`}
                        className={`flex items-center gap-1.5 text-xs font-bold px-2 py-1 rounded border cursor-pointer select-none transition-all ${
                          isChecked
                            ? 'bg-amber-100 dark:bg-amber-950/80 border-amber-500 text-amber-900 dark:text-amber-200'
                            : 'bg-cordel-bg-light border-cordel-master-dark/20 text-cordel-master-dark/70 hover:bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setEditInheritsFrom((prev) => [...prev, parentTag.id]);
                            } else {
                              setEditInheritsFrom((prev) => prev.filter((id) => id !== parentTag.id));
                            }
                          }}
                          className="rounded accent-cordel-wood cursor-pointer"
                        />
                        <span>{parentTag.nomM}</span>
                      </label>
                    );
                  })}
              </div>
            </div>
          </div>

          <div className="flex-shrink-0 p-4 border-t border-dashed border-cordel-master-dark/20 flex justify-end gap-2 bg-cordel-bg">
            <CordelButton
              type="button"
              variant="default"
              onClick={onClose}
              disabled={saving}
              className="py-2 px-4 text-xs font-bold uppercase"
            >
              {t('common.cancel')}
            </CordelButton>
            <CordelButton
              type="submit"
              variant="ocre"
              useExtremeBorder={true}
              disabled={saving || !editNomM.trim() || !editNomF.trim()}
              className="py-2 px-4 text-xs font-black uppercase tracking-wider"
            >
              {saving ? t('onboarding.saving') : t('common.save')}
            </CordelButton>
          </div>
        </form>
      </div>
    </div>
  );
}
