import React, { useState } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import DiffusionOpenDataSummary from './DiffusionOpenDataSummary';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS, DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';
import { fetchOpenDataContacts } from '../../utils/diffusionOpenDataFetcher';
import { deduplicateDiffusionContacts } from '../../utils/diffusionCsvUtils';
import { commitDiffusionContactsImport } from '../../services/diffusionImportService';

/**
 * Modale d'import direct depuis les annuaires publics Open Data (Mairies & Festivals par département)
 * avec aperçu de dédoublonnage non-destructif contre le carnet CRM existant.
 */
export default function DiffusionOpenDataModal({
  onClose,
  groupId,
  existingContacts = [],
  onImported
}) {
  const { t } = useTranslation();
  const [source, setSource] = useState('mairies');
  const [department, setDepartment] = useState('');
  const [onlyMusicLive, setOnlyMusicLive] = useState(true);
  const [onlyWithEmail, setOnlyWithEmail] = useState(true);
  const [duplicateMode, setDuplicateMode] = useState('skip');
  const [fetching, setFetching] = useState(false);
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const busy = fetching || importing;
  const parsed = preview?.parsed || null;
  const mergeableCount = parsed ? parsed.duplicates.filter((d) => !d.intraFile && d.existingId).length : 0;
  const totalToWrite = parsed ? parsed.validNew.length + (duplicateMode === 'merge' ? mergeableCount : 0) : 0;

  const handleSelectSource = (nextSource) => {
    setSource(nextSource);
    setOnlyWithEmail(nextSource === 'mairies');
    setPreview(null);
    setErrorMsg('');
  };

  const handleFetch = async () => {
    setFetching(true);
    setErrorMsg('');
    setPreview(null);
    try {
      const meta = await fetchOpenDataContacts({ source, department, onlyMusicLive, onlyWithEmail });
      setPreview({ meta, parsed: deduplicateDiffusionContacts(meta.contacts, existingContacts) });
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.openDataFetchError'));
    } finally {
      setFetching(false);
    }
  };

  const handleCommit = async (e) => {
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
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.importWriteError'));
    } finally {
      setImporting(false);
    }
  };

  return (
    <DiffusionModalShell
      icon="🏛️"
      title={t('diffusion.crm.openDataModalTitle')}
      subtitle={t('diffusion.crm.openDataSubtitle')}
      maxWidth="max-w-xl"
      onClose={onClose}
      closeDisabled={busy}
      onSubmit={handleCommit}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={busy} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton type="submit" variant="vert" disabled={busy || totalToWrite === 0} className="text-xs font-extrabold">
            {importing ? t('diffusion.crm.importing') : t('diffusion.crm.importConfirmBtn', { count: totalToWrite })}
          </CordelButton>
        </>
      )}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {['mairies', 'festivals'].map((key) => (
          <button
            key={key}
            type="button"
            disabled={busy}
            onClick={() => handleSelectSource(key)}
            className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${source === key ? 'border-[var(--color-cordel-vert)] bg-emerald-50' : 'border-stone-300 bg-cordel-card-bg hover:border-stone-500'}`}
          >
            <div className="text-xs font-extrabold text-[var(--encre-noire)]">
              {key === 'mairies' ? `🏛️ ${t('diffusion.crm.openDataSourceMairies')}` : `🎪 ${t('diffusion.crm.openDataSourceFestivals')}`}
            </div>
            <div className="text-[10px] text-stone-600 mt-0.5">
              {key === 'mairies' ? t('diffusion.crm.openDataSourceMairiesHint') : t('diffusion.crm.openDataSourceFestivalsHint')}
            </div>
          </button>
        ))}
      </div>

      <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-3`}>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.openDataDeptLabel')}</label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              disabled={busy}
              placeholder={t('diffusion.crm.openDataDeptPlaceholder')}
              className={`${DIFFUSION_INPUT_CLASS} !w-36 font-mono font-bold uppercase`}
            />
          </div>
          <CordelButton type="button" variant="ocre" onClick={handleFetch} disabled={busy || !department.trim()} className="text-xs font-extrabold">
            {fetching ? t('diffusion.crm.openDataFetching') : `🔎 ${t('diffusion.crm.openDataSearchBtn')}`}
          </CordelButton>
        </div>

        <div className="flex flex-col gap-1.5 text-xs">
          {source === 'festivals' && (
            <label className="flex items-center gap-2 cursor-pointer font-semibold">
              <input type="checkbox" checked={onlyMusicLive} onChange={(e) => setOnlyMusicLive(e.target.checked)} disabled={busy} />
              <span>{t('diffusion.crm.openDataOnlyMusicLive')}</span>
            </label>
          )}
          <label className="flex items-center gap-2 cursor-pointer font-semibold">
            <input type="checkbox" checked={onlyWithEmail} onChange={(e) => setOnlyWithEmail(e.target.checked)} disabled={busy} />
            <span>{t('diffusion.crm.openDataOnlyWithEmail')}</span>
          </label>
        </div>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded border border-red-300 bg-red-50 text-[var(--color-cordel-rouge)] text-xs font-bold">❌ {errorMsg}</div>
      )}

      {parsed && (
        <DiffusionOpenDataSummary
          parsed={parsed}
          fetchMeta={preview?.meta}
          duplicateMode={duplicateMode}
          onDuplicateModeChange={setDuplicateMode}
          mergeableCount={mergeableCount}
        />
      )}
    </DiffusionModalShell>
  );
}
