import React, { useState, useRef } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import DiffusionMboxGuideAccordion from './DiffusionMboxGuideAccordion';
import DiffusionMboxPreviewList from './DiffusionMboxPreviewList';
import { useTranslation } from '../LanguageContext';
import { isDemoMode } from '../../demo/demoManager.js';
import { useDiffusionMboxImport } from '../../hooks/useDiffusionMboxImport';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

/**
 * Modale Cordel d'import local d'archives mail (`.mbox` multi-fichiers ou `.json` enrichi) :
 * analyse 100 % dans le navigateur, guide pas-à-pas intégré, aperçu sélectionnable et fusion.
 */
export default function DiffusionMboxImportModal({
  isOpen,
  onClose,
  groupId,
  associationSettings = {},
  existingContacts = [],
  onImported
}) {
  const { t, locale } = useTranslation();
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const mbox = useDiffusionMboxImport({
    isOpen,
    onClose,
    groupId,
    associationSettings,
    existingContacts,
    onImported,
    locale,
    t
  });

  if (!isOpen) return null;

  return (
    <DiffusionModalShell
      icon="📬"
      title={t('diffusion.crm.mboxModalTitle')}
      subtitle={t('diffusion.crm.mboxModalSubtitle')}
      maxWidth="max-w-3xl"
      onClose={onClose}
      closeDisabled={mbox.committing}
      onSubmit={mbox.handleSubmit}
      footerStart={isDemoMode() ? (
        <button
          type="button"
          onClick={mbox.handleLoadDemoSample}
          disabled={mbox.scanning || mbox.committing}
          className="text-[11px] font-extrabold text-[var(--color-cordel-ocre)] hover:underline cursor-pointer disabled:opacity-50"
        >
          🧪 {t('diffusion.crm.mboxLoadDemoBtn')}
        </button>
      ) : null}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={mbox.committing} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton
            type="submit"
            variant="vert"
            disabled={mbox.scanning || mbox.committing || mbox.selectedKeys.size === 0}
            className="text-xs font-extrabold"
          >
            {mbox.committing ? t('diffusion.crm.importing') : t('diffusion.crm.mboxConfirmMergeBtn', { count: mbox.selectedKeys.size })}
          </CordelButton>
        </>
      )}
    >
      <DiffusionMboxGuideAccordion />

      <div className="space-y-1">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.mboxInternalEmailsLabel')}</label>
        <input
          type="text"
          value={mbox.internalEmails}
          onChange={(e) => mbox.setInternalEmails(e.target.value)}
          placeholder="contact@mon-asso.org, bureau@mon-asso.org"
          className={DIFFUSION_INPUT_CLASS}
        />
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); mbox.handleFiles(e.dataTransfer?.files); }}
        onClick={() => !mbox.scanning && fileInputRef.current?.click()}
        className={`p-5 rounded-lg border-2 border-dashed text-center cursor-pointer transition-colors ${isDragging ? 'border-[var(--color-cordel-vert)] bg-emerald-50/60' : 'border-stone-300 bg-cordel-card-bg hover:border-stone-500'}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".mbox,.mbx,.json,application/json,text/plain"
          onChange={(e) => mbox.handleFiles(e.target.files)}
          className="hidden"
        />
        <p className="text-xs font-extrabold text-[var(--encre-noire)]">{t('diffusion.crm.mboxDropLabel')}</p>
        <p className="text-[10px] text-stone-500 mt-1">{t('diffusion.crm.mboxDropHint')}</p>
      </div>

      {mbox.scanning && (
        <div className="p-3 rounded border border-stone-300 bg-stone-50 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span>{t('diffusion.crm.mboxProgressLabel', { pct: mbox.pct, scanned: mbox.progress.messagesScanned })}</span>
            <button type="button" onClick={mbox.handleCancelScan} className="text-[var(--color-cordel-rouge)] font-extrabold cursor-pointer">
              {t('diffusion.crm.mboxCancelScanBtn')}
            </button>
          </div>
          <div className="w-full h-2 rounded bg-stone-200 overflow-hidden">
            <div className="h-full bg-[var(--color-cordel-vert)] transition-all" style={{ width: `${mbox.pct}%` }} />
          </div>
        </div>
      )}

      {mbox.sourceSummary && (
        <p className="text-[11px] font-bold text-[var(--color-cordel-vert)] bg-emerald-50/70 border border-emerald-200 rounded px-2.5 py-1.5">
          {mbox.sourceSummary}
        </p>
      )}
      {mbox.noticeMsg && (
        <p className="text-[11px] font-bold text-[var(--color-cordel-ocre)] bg-amber-50/70 border border-amber-200 rounded px-2.5 py-1.5">
          {mbox.noticeMsg}
        </p>
      )}
      {mbox.errorMsg && (
        <div className="p-2.5 rounded border border-red-300 bg-red-50 text-[var(--color-cordel-rouge)] text-xs font-bold">
          {mbox.errorMsg}
        </div>
      )}

      {mbox.candidates.length > 0 && (
        <DiffusionMboxPreviewList
          candidates={mbox.candidates}
          selectedKeys={mbox.selectedKeys}
          existingContacts={existingContacts}
          groupMeta={{ groupId, name: associationSettings?.nom || groupId, currency: mbox.currency }}
          onToggleKey={mbox.handleToggleKey}
          onToggleAll={mbox.handleToggleAll}
          onNotice={(msg) => mbox.setNoticeMsg(msg)}
        />
      )}
    </DiffusionModalShell>
  );
}
