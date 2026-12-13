import React, { useState, useEffect } from 'react';
import CordelButton from '../CordelButton';
import { formatGigDate } from '../../utils/diffusionUtils';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS } from './diffusionUiTokens';

/**
 * Historique des échanges et bloc de notes libres éditables d'un dossier Diffusion
 * (extrait de `GigDetailsModal.jsx`). L'édition est bloquée en lecture seule.
 */
export default function GigNotesPanel({ gig, readOnly = false, saving = false, onSaveNotes, onRelance, onEditingChange, onNotify }) {
  const { t, locale } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [localNotes, setLocalNotes] = useState(gig?.notes || '');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setLocalNotes(gig?.notes || '');
    setIsEditing(false);
  }, [gig?.id, gig?.notes]);

  useEffect(() => {
    if (onEditingChange) onEditingChange(isEditing);
  }, [isEditing]);

  const cancelEditing = () => {
    setIsEditing(false);
    setLocalNotes(gig?.notes || '');
  };

  const handleSave = async () => {
    if (!onSaveNotes) return;
    setIsSaving(true);
    try {
      await onSaveNotes((localNotes || '').trim());
      setIsEditing(false);
      onNotify(t('diffusion.details.notesSaved'), 'success');
    } catch (err) {
      console.error('GigNotesPanel - Erreur sauvegarde notes :', err);
      onNotify(err.message || t('diffusion.details.notesError'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const history = Array.isArray(gig?.exchangeHistory) ? gig.exchangeHistory : [];
  const panelClass = 'flex flex-col gap-2 p-3.5 bg-stone-50 border border-stone-200 rounded-lg';
  const titleClass = 'text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5';

  return (
    <>
      <div className={panelClass}>
        <div className="flex items-center justify-between">
          <span className={`${titleClass} text-cordel-wood`}>📜 {t('diffusion.details.historyTitle')}</span>
          {!readOnly && (
            <button type="button" onClick={onRelance} className="px-2.5 py-1 text-[10px] font-extrabold uppercase rounded bg-[var(--color-cordel-ocre)] hover:opacity-90 text-white flex items-center gap-1 cursor-pointer" title={t('diffusion.details.relanceHint')}>
              <span>🔔</span>
              <span>{t('diffusion.details.relanceButton')}</span>
            </button>
          )}
        </div>
        {history.length > 0 ? (
          <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto pr-1">
            {history.map((item, idx) => (
              <div key={`${item.date}-${idx}`} className="p-2 bg-cordel-card-bg rounded border border-stone-200 text-xs flex justify-between items-center gap-2">
                <span className="font-semibold">{item.description}</span>
                <span className="text-[9px] font-mono text-stone-400 shrink-0">{formatGigDate(item.date, locale)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-stone-600 italic">{t('diffusion.details.historyEmpty')}</p>
        )}
      </div>

      <div className={panelClass}>
        <div className="flex items-center justify-between">
          <span className={`${titleClass} text-stone-600`}>📝 {t('diffusion.details.notesTitle')}</span>
          {!readOnly && !isEditing && (
            <button type="button" onClick={() => setIsEditing(true)} className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-cordel-card-bg border border-stone-300 cursor-pointer" title={t('diffusion.details.notesEditHint')}>
              ✏️ {t('diffusion.details.notesEdit')}
            </button>
          )}
        </div>

        {!readOnly && isEditing ? (
          <div className="flex flex-col gap-2 pt-1">
            <textarea
              autoFocus
              rows={4}
              value={localNotes}
              onChange={(e) => setLocalNotes(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  cancelEditing();
                }
              }}
              placeholder={t('diffusion.details.notesPlaceholder')}
              className={`${DIFFUSION_INPUT_CLASS} shadow-inner resize-y font-normal`}
            />
            <div className="flex items-center justify-end gap-2">
              <CordelButton type="button" variant="default" disabled={isSaving || saving} onClick={cancelEditing} className="text-[10px] py-1 px-3">
                {t('diffusion.common.cancel')}
              </CordelButton>
              <CordelButton type="button" variant="vert" disabled={isSaving || saving} onClick={handleSave} className="text-[10px] font-extrabold uppercase py-1 px-3">
                {isSaving ? t('diffusion.details.notesSaving') : t('diffusion.details.notesSave')}
              </CordelButton>
            </div>
          </div>
        ) : (
          <div
            onClick={readOnly ? undefined : () => setIsEditing(true)}
            className={readOnly ? 'rounded p-1' : 'cursor-pointer rounded p-1 hover:bg-cordel-card-bg/80 transition-colors'}
            title={readOnly ? undefined : t('diffusion.details.notesClickHint')}
          >
            <p className="text-xs whitespace-pre-wrap leading-relaxed">
              {gig.notes || <span className="italic text-stone-400">{t('diffusion.details.notesEmpty')}</span>}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
