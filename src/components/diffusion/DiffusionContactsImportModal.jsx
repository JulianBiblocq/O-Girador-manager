import React, { useState, useRef } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import { useTranslation } from '../LanguageContext';
import { downloadDiffusionCsvTemplate, parseDiffusionContactsCsv } from '../../utils/diffusionCsvUtils';
import { commitDiffusionContactsImport } from '../../services/diffusionImportService';

/**
 * Modale d'import CSV du carnet CRM Diffusion : sélection/dépôt, gabarit téléchargeable,
 * aperçu des doublons/erreurs et validation vers `commitDiffusionContactsImport`.
 */
export default function DiffusionContactsImportModal({
  isOpen,
  onClose,
  groupId,
  existingContacts = [],
  onImported
}) {
  const { t } = useTranslation();
  const fileInputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState(null);
  const [duplicateMode, setDuplicateMode] = useState('skip');
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const handleFile = async (file) => {
    if (!file) return;
    setErrorMsg('');
    setFileName(file.name);
    try {
      const text = await file.text();
      setParsed(parseDiffusionContactsCsv(text, existingContacts));
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.importReadError'));
      setParsed(null);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) handleFile(dropped);
  };

  const mergeableCount = parsed ? parsed.duplicates.filter((d) => !d.intraFile && d.existingId).length : 0;
  const totalToWrite = parsed ? parsed.validNew.length + (duplicateMode === 'merge' ? mergeableCount : 0) : 0;

  const handleCommitImport = async (e) => {
    e.preventDefault();
    if (!parsed || !groupId || totalToWrite === 0) {
      setErrorMsg(t('diffusion.crm.importNothingToWrite'));
      return;
    }
    setImporting(true);
    setErrorMsg('');
    try {
      const summary = await commitDiffusionContactsImport({ groupId, parsed, duplicateMode });
      if (onImported) onImported(summary);
      setParsed(null);
      setFileName('');
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.importWriteError'));
    } finally {
      setImporting(false);
    }
  };

  return (
    <DiffusionModalShell
      icon="📤"
      title={t('diffusion.crm.importModalTitle')}
      maxWidth="max-w-xl"
      onClose={onClose}
      closeDisabled={importing}
      onSubmit={handleCommitImport}
      footerStart={(
        <button type="button" onClick={() => downloadDiffusionCsvTemplate(t)} className="text-[11px] font-bold text-[var(--color-cordel-vert)] hover:underline cursor-pointer">
          📄 {t('diffusion.crm.importDownloadTemplate')}
        </button>
      )}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={importing} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton type="submit" variant="vert" disabled={importing || totalToWrite === 0} className="text-xs font-extrabold">
            {importing ? t('diffusion.crm.importing') : t('diffusion.crm.importConfirmBtn', { count: totalToWrite })}
          </CordelButton>
        </>
      )}
    >
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`p-5 rounded-lg border-2 border-dashed text-center cursor-pointer transition-colors ${isDragging ? 'border-[var(--color-cordel-vert)] bg-emerald-50/60' : 'border-stone-300 bg-cordel-card-bg hover:border-stone-500'}`}
      >
        <input ref={fileInputRef} type="file" accept=".csv,text/csv" onChange={(e) => handleFile(e.target.files?.[0])} className="hidden" />
        <p className="text-xs font-extrabold text-[var(--encre-noire)]">
          {fileName ? `📎 ${fileName}` : t('diffusion.crm.importDropLabel')}
        </p>
        <p className="text-[10px] text-stone-500 mt-1">{t('diffusion.crm.importDropHint')}</p>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded border border-red-300 bg-red-50 text-[var(--color-cordel-rouge)] text-xs font-bold">{errorMsg}</div>
      )}

      {parsed && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded border border-emerald-300 bg-emerald-50">
              <div className="text-lg font-black text-[var(--color-cordel-vert)]">{parsed.validNew.length}</div>
              <div className="text-[10px] font-bold uppercase text-stone-700">{t('diffusion.crm.importStatNew')}</div>
            </div>
            <div className="p-2.5 rounded border border-amber-300 bg-amber-50">
              <div className="text-lg font-black text-[var(--color-cordel-ocre)]">{parsed.duplicates.length}</div>
              <div className="text-[10px] font-bold uppercase text-stone-700">{t('diffusion.crm.importStatDuplicates')}</div>
            </div>
            <div className="p-2.5 rounded border border-red-200 bg-red-50">
              <div className="text-lg font-black text-[var(--color-cordel-rouge)]">{parsed.errors.length}</div>
              <div className="text-[10px] font-bold uppercase text-stone-700">{t('diffusion.crm.importStatErrors')}</div>
            </div>
          </div>

          {parsed.withoutEmailCount > 0 && (
            <p className="text-[11px] font-semibold text-[var(--color-cordel-ocre)] bg-amber-50/70 border border-amber-200 rounded p-2">
              ℹ️ {t('diffusion.crm.importWithoutEmailNotice', { count: parsed.withoutEmailCount })}
            </p>
          )}

          {parsed.duplicates.length > 0 && (
            <div className="p-3 rounded border border-stone-200 bg-cordel-card-bg flex flex-col gap-2 text-xs">
              <span className="text-[10px] font-extrabold uppercase text-stone-700">{t('diffusion.crm.importDuplicatePolicyLabel')}</span>
              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input type="radio" name="duplicateMode" value="skip" checked={duplicateMode === 'skip'} onChange={() => setDuplicateMode('skip')} />
                <span>{t('diffusion.crm.importDuplicateSkip')}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input type="radio" name="duplicateMode" value="merge" checked={duplicateMode === 'merge'} onChange={() => setDuplicateMode('merge')} />
                <span>{t('diffusion.crm.importDuplicateMerge', { count: mergeableCount })}</span>
              </label>
            </div>
          )}

          {parsed.errors.length > 0 && (
            <ul className="max-h-28 overflow-y-auto text-[11px] bg-red-50/60 border border-red-200 rounded p-2 space-y-1 text-[var(--color-cordel-rouge)]">
              {parsed.errors.slice(0, 8).map((err, idx) => (
                <li key={idx}>• {t('diffusion.crm.importErrorRow', { row: err.rowNumber, reason: t(`diffusion.crm.importErrorCode.${err.code}`) })}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </DiffusionModalShell>
  );
}
