/**
 * En-tête et boutons d'action de ToadaScoreSheetModal
 * (titre, fermeture, impression A4 Portrait et export MuseScore `.musicxml`) aux variables Cordel.
 */
import React from 'react';
import { useTranslation } from '../LanguageContext';

export function ToadaScoreSheetHeader({ titlePrefix, title, onClose }) {
  const { t } = useTranslation();

  return (
    <div className="px-4 py-2 bg-[var(--cordel-card-bg)] border-b-2 border-[var(--cordel-wood)] flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <svg viewBox="0 0 24 24" className="w-4 h-4 text-[var(--cordel-wood)] shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
        <h3 className="text-xs sm:text-sm font-black uppercase tracking-wide text-[var(--cordel-text)] truncate">
          {titlePrefix} {title}
        </h3>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="w-7 h-7 rounded-full bg-[var(--cordel-text)] text-[var(--cordel-bg)] font-black text-xs flex items-center justify-center border border-[var(--cordel-wood)]/50 hover:bg-[var(--color-cordel-rouge)] hover:text-white cursor-pointer shrink-0 transition-colors"
        title={t('repertoire.closeModal')}
      >
        ✕
      </button>
    </div>
  );
}

export default function ToadaScoreSheetActions({
  disabled = false,
  printDisabled = undefined,
  exportDisabled = undefined,
  onPrint,
  onExportMusicXml,
}) {
  const { t } = useTranslation();
  const isPrintDisabled = printDisabled ?? disabled;
  const isExportDisabled = exportDisabled ?? disabled;

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <button
        type="button"
        disabled={isPrintDisabled}
        onClick={onPrint}
        className="px-2.5 py-1 rounded font-black text-xs bg-[var(--cordel-wood)] hover:opacity-90 text-white disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer transition-opacity"
      >
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <rect x="6" y="14" width="12" height="8" />
        </svg>
        <span>{t('repertoire.scoreBtnPrintPortrait')}</span>
      </button>
      <button
        type="button"
        disabled={isExportDisabled}
        onClick={onExportMusicXml}
        className="px-2.5 py-1 rounded font-black text-xs bg-[var(--color-cordel-vert)] hover:opacity-90 text-white disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer transition-opacity"
      >
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
        </svg>
        <span>{t('repertoire.scoreBtnExportMusicXml')}</span>
      </button>
    </div>
  );
}
