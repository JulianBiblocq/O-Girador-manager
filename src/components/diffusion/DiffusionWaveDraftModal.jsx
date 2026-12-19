import React, { useState } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import DiffusionWaveStatsStrip from './DiffusionWaveStatsStrip';
import DiffusionMonthMismatchBanner from './DiffusionMonthMismatchBanner';
import DiffusionWavePlanControls from './DiffusionWavePlanControls';
import DiffusionWaveFollowUpSection from './DiffusionWaveFollowUpSection';
import DiffusionWavePlanPreview from './DiffusionWavePlanPreview';
import { useTranslation } from '../LanguageContext';
import { useDiffusionWavePlanState } from '../../hooks/useDiffusionWavePlanState';
import { DEFAULT_BATCH_SIZE } from '../../utils/diffusionWaveScheduleUtils';
import { exportDiffusionContactsCsv } from '../../utils/diffusionCsvUtils';
import { executeDiffusionWavePlan } from '../../services/diffusionWaveExecutionService';

/**
 * Modale de planification par tranches (défaut 20/jour) avec alerte `mois_cible`,
 * export CSV par lot, création en brouillons datés ou programmation Brevo confirmée.
 */
export default function DiffusionWaveDraftModal({
  onClose,
  groupId,
  associationSettings = {},
  initialPreset = null,
  contacts = [],
  selectedContacts = [],
  allContacts = [],
  gigs = [],
  onMarkContactsScheduled,
  onPlanCompleted,
  onWaveExported
}) {
  const { t } = useTranslation();
  const [confirmScheduleOpen, setConfirmScheduleOpen] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const planState = useDiffusionWavePlanState({
    groupId,
    associationSettings,
    initialPreset,
    contacts,
    selectedContacts,
    allContacts,
    gigs
  });

  const assocName = associationSettings?.nom || associationSettings?.associationName || groupId;
  const hasLots = planState.wavePlan.lots.length > 0;

  const handleExportLotCsv = (lot) => {
    if (!lot?.contacts?.length) return;
    exportDiffusionContactsCsv(lot.contacts, assocName, t, lot.lotKey);
    if (onWaveExported) onWaveExported(lot.contacts.length, lot.label);
  };

  const handleExecute = async (mode) => {
    if (!hasLots || executing) return;
    setExecuting(true);
    setErrorMsg('');
    try {
      const res = await executeDiffusionWavePlan({
        groupId,
        associationSettings,
        lots: planState.wavePlan.lots,
        mode,
        modelKey: planState.modelKey,
        templateId: planState.templateId,
        selectedTemplate: planState.selectedTemplate,
        followUpConfig: planState.followUpConfig,
        markContactsScheduled: onMarkContactsScheduled,
        t
      });
      setConfirmScheduleOpen(false);
      if (onPlanCompleted) onPlanCompleted(res);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.waveModalSyncError'));
    } finally {
      setExecuting(false);
    }
  };

  return (
    <DiffusionModalShell
      icon="📦"
      title={t('diffusion.crm.waveModalTitle')}
      subtitle={t('diffusion.crm.waveModalSubtitle', { size: planState.batchSize || DEFAULT_BATCH_SIZE })}
      maxWidth="max-w-2xl"
      onClose={onClose}
      closeDisabled={executing}
      footerStart={(
        <button
          type="button"
          onClick={() => hasLots && handleExportLotCsv(planState.wavePlan.lots[0])}
          disabled={!hasLots || executing}
          className="text-[11px] font-bold text-[var(--color-cordel-vert)] hover:underline cursor-pointer disabled:opacity-50"
        >
          📥 {t('diffusion.crm.waveModalExportCsvBtn')}
        </button>
      )}
      footerEnd={!confirmScheduleOpen && (
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={executing} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton
            type="button"
            variant="default"
            disabled={!hasLots || executing}
            onClick={() => handleExecute('draft')}
            className="text-xs font-extrabold"
          >
            {executing ? t('diffusion.crm.waveModalPreparing') : t('diffusion.crm.waveCreateDatedDraftsBtn')}
          </CordelButton>
          <CordelButton
            type="button"
            variant="vert"
            disabled={!hasLots || executing}
            onClick={() => setConfirmScheduleOpen(true)}
            className="text-xs font-extrabold"
          >
            🕒 {t('diffusion.crm.waveScheduleBrevoBtn')}
          </CordelButton>
        </>
      )}
    >
      <DiffusionWavePlanControls
        planState={planState}
        selectedCount={selectedContacts.length}
        filteredCount={contacts.length}
        disabled={executing}
      />
      <DiffusionWaveFollowUpSection planState={planState} disabled={executing} />
      <DiffusionWaveStatsStrip waveData={planState.preSplit} />
      <DiffusionMonthMismatchBanner
        mismatchedByMonth={planState.partition.mismatchedByMonth}
        mismatchedCount={planState.partition.mismatchedCount}
        mismatchPolicy={planState.mismatchPolicy}
        onChangePolicy={planState.setMismatchPolicy}
        disabled={executing}
      />
      <DiffusionWavePlanPreview
        wavePlan={planState.wavePlan}
        confirmScheduleOpen={confirmScheduleOpen}
        modelLabel={t(`diffusion.crm.scheduledModel.${planState.modelKey}`)}
        templateName={planState.selectedTemplate?.name || ''}
        executing={executing}
        onExportLotCsv={handleExportLotCsv}
        onCancelConfirm={() => setConfirmScheduleOpen(false)}
        onConfirmSchedule={() => handleExecute('schedule')}
      />
      {errorMsg && (
        <div className="p-2.5 rounded border border-red-300 bg-red-50 text-[var(--color-cordel-rouge)] text-xs font-bold">
          ❌ {errorMsg}
        </div>
      )}
    </DiffusionModalShell>
  );
}
