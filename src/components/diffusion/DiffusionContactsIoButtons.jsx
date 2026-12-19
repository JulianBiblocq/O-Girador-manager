import React from 'react';
import { useTranslation } from '../LanguageContext';

const IO_BTN_CLASS =
  'px-2.5 py-1.5 text-[11px] font-extrabold uppercase rounded border border-stone-300 bg-cordel-card-bg text-[var(--encre-noire)] hover:border-encre-noire cursor-pointer disabled:opacity-50 flex items-center gap-1';

/**
 * Boutons d'import/export du carnet CRM Diffusion :
 * CSV, archives mail locales (`.mbox` / `.json`) et annuaires publics.
 */
export default function DiffusionContactsIoButtons({
  filteredCount = 0,
  onExportCsv,
  onOpenImport,
  onOpenMboxImport,
  onOpenOpenData
}) {
  const { t } = useTranslation();

  return (
    <div data-tour="contacts-io-actions" className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onExportCsv}
        disabled={filteredCount === 0}
        className={IO_BTN_CLASS}
        title={t('diffusion.crm.exportCsvHint')}
      >
        <span>📥</span>
        <span>{t('diffusion.crm.btnExportCsv')}</span>
      </button>
      <button
        type="button"
        onClick={onOpenImport}
        className={IO_BTN_CLASS}
        title={t('diffusion.crm.importCsvHint')}
      >
        <span>📤</span>
        <span>{t('diffusion.crm.btnImportCsv')}</span>
      </button>
      {onOpenMboxImport && (
        <button
          type="button"
          onClick={onOpenMboxImport}
          className={IO_BTN_CLASS}
          title={t('diffusion.crm.mboxImportHint')}
        >
          <span>📬</span>
          <span>{t('diffusion.crm.btnMboxImport')}</span>
        </button>
      )}
      <button
        type="button"
        onClick={onOpenOpenData}
        className={IO_BTN_CLASS}
        title={t('diffusion.crm.openDataHint')}
      >
        <span>🏛️</span>
        <span>{t('diffusion.crm.btnOpenData')}</span>
      </button>
    </div>
  );
}
