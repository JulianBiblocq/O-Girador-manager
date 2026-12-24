import React, { useState, useEffect } from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { stripPrestationOptionPrefix, formatPrestationModalDate } from '../../utils/agendaPrestationConfirmUtils';

/**
 * Modale Cordel légère de confirmation d'une prestation (option → confirmée)
 * avec levier facultatif pré-coché pour prévenir la troupe en un clic.
 */
export default function PrestationConfirmModal({
  isOpen,
  event,
  submitting = false,
  onClose,
  onConfirm,
  t: propT
}) {
  const { t: contextT, locale } = useTranslation();
  const t = typeof propT === 'function' ? propT : contextT;
  const alreadyNotified = Boolean(event?.troupeConfirmNotified);
  const [notifyTroupe, setNotifyTroupe] = useState(!alreadyNotified);

  useEffect(() => {
    if (isOpen) {
      setNotifyTroupe(!alreadyNotified);
    }
  }, [isOpen, event?.id, alreadyNotified]);

  useEffect(() => {
    if (!isOpen || submitting) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && typeof onClose === 'function') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen || !event) return null;

  const cleanTitle = stripPrestationOptionPrefix(event?.titre || event?.title || '');
  const dateLabel = formatPrestationModalDate(event, locale);

  const handleConfirmClick = () => {
    if (submitting || typeof onConfirm !== 'function') return;
    onConfirm({ notifyTroupe: !alreadyNotified && notifyTroupe });
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      onClick={() => !submitting && typeof onClose === 'function' && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="prestation-confirm-modal-title"
    >
      <div
        className="w-full max-w-md bg-cordel-bg-light text-encre-noire border-2 border-encre-noire rounded-[8px_12px_9px_11px] shadow-[5px_5px_0px_0px_#181716] p-5 flex flex-col gap-4 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-dashed border-cordel-master-dark/25 pb-3">
          <h3 id="prestation-confirm-modal-title" className="text-base font-black uppercase tracking-wider text-cordel-vert flex items-center gap-2">
            <span>✓</span>
            <span>{t('agendaUi.prestationConfirmModalTitle')}</span>
          </h3>
          <button
            type="button"
            onClick={() => !submitting && typeof onClose === 'function' && onClose()}
            disabled={submitting}
            aria-label={t('common.cancel')}
            className="text-xs font-black px-2 py-0.5 border border-encre-noire/30 rounded hover:bg-encre-noire/10 cursor-pointer disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col gap-1.5 bg-cordel-bg border border-encre-noire/20 rounded p-3">
          <span className="font-black text-sm text-encre-noire break-words">{cleanTitle}</span>
          {dateLabel && (
            <span className="text-xs font-bold text-cordel-wood">📅 {dateLabel}</span>
          )}
        </div>

        <p className="text-xs leading-relaxed text-encre-noire/85">
          {t('agendaUi.prestationConfirmModalDesc')}
        </p>

        {alreadyNotified ? (
          <div className="text-xs font-bold p-2.5 rounded border border-dashed border-cordel-vert/50 bg-emerald-50 text-cordel-vert">
            ✓ {t('agendaUi.prestationConfirmAlreadyNotified')}
          </div>
        ) : (
          <label className="flex items-start gap-2.5 p-3 rounded border border-encre-noire/25 bg-white/80 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={notifyTroupe}
              onChange={(e) => setNotifyTroupe(e.target.checked)}
              disabled={submitting}
              className="w-4 h-4 mt-0.5 accent-cordel-vert cursor-pointer shrink-0"
            />
            <span className="text-xs font-bold text-encre-noire leading-snug">
              {t('agendaUi.prestationConfirmNotifyCheckbox')}
            </span>
          </label>
        )}

        <div className="flex justify-end gap-2.5 pt-2 border-t border-dashed border-cordel-master-dark/20">
          <CordelButton type="button" variant="default" onClick={onClose} disabled={submitting} className="text-xs px-4 py-2">
            {t('common.cancel')}
          </CordelButton>
          <CordelButton type="button" variant="vert" useExtremeBorder={true} onClick={handleConfirmClick} disabled={submitting} className="text-xs px-4 py-2 font-black">
            {submitting ? t('common.saving') : t('agendaUi.prestationConfirmBtn')}
          </CordelButton>
        </div>
      </div>
    </div>
  );
}
