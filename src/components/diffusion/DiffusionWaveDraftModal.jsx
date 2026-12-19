import React, { useState, useMemo, useEffect } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import DiffusionWaveStatsStrip from './DiffusionWaveStatsStrip';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS, DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';
import {
  DEFAULT_WAVE_SIZE,
  buildContactPipelineIndex,
  getCurrentMonthCode,
  matchesQuickProspectFilter,
  splitEligibleContactsIntoWaves
} from '../../utils/diffusionProspectUtils';
import { exportDiffusionContactsCsv } from '../../utils/diffusionCsvUtils';
import { createDiffusionBrevoWaveList, syncDiffusionContactsToBrevo } from '../../services/diffusionBrevoService';

/**
 * Modale de préparation par vagues (lots de 60) :
 * export CSV du lot sélectionné ou création d'une sous-liste Brevo dédiée (`persistListId: false`)
 * suivie de l'ouverture du brouillon de campagne (Template 1 Découverte ou Template 2 Relance).
 */
export default function DiffusionWaveDraftModal({
  onClose,
  groupId,
  associationSettings = {},
  contacts = [],
  allContacts = [],
  gigs = [],
  onOpenCampaignDraft,
  onWaveExported
}) {
  const { t } = useTranslation();
  const [scope, setScope] = useState('current');
  const [selectedWaveIdx, setSelectedWaveIdx] = useState(0);
  const [templatePreset, setTemplatePreset] = useState('discovery');
  const [preparing, setPreparing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const assocName = associationSettings?.nom || associationSettings?.associationName || groupId;
  const pipelineIndex = useMemo(() => buildContactPipelineIndex(gigs), [gigs]);
  const currentMonth = useMemo(() => getCurrentMonthCode(), []);
  const sourceContacts = useMemo(() => (
    scope === 'due_this_month'
      ? allContacts.filter((c) => matchesQuickProspectFilter(c, 'due_this_month', { pipelineIndex, currentMonth, gigs }))
      : contacts
  ), [scope, allContacts, contacts, pipelineIndex, currentMonth, gigs]);
  const waveData = useMemo(
    () => splitEligibleContactsIntoWaves(sourceContacts, { waveSize: DEFAULT_WAVE_SIZE, pipelineIndex }),
    [sourceContacts, pipelineIndex]
  );

  useEffect(() => {
    setSelectedWaveIdx(0);
  }, [scope, waveData.waves.length]);

  const selectedWave = waveData.waves[selectedWaveIdx] || null;
  const waveLabel = selectedWave
    ? t('diffusion.crm.waveModalLotLabel', { index: selectedWave.index, start: selectedWave.startIndex, end: selectedWave.endIndex })
    : '';
  const inactiveBtn = 'border-stone-300 bg-cordel-card-bg text-[var(--encre-noire)]';
  const activeVertBtn = 'border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)]';
  const activeOcreBtn = 'border-[var(--color-cordel-ocre)] bg-amber-50 text-amber-950';

  const handleExportWave = () => {
    if (!selectedWave) return;
    exportDiffusionContactsCsv(selectedWave.contacts, assocName, t, `Vague_${selectedWave.index}`);
    if (onWaveExported) onWaveExported(selectedWave.count, waveLabel);
  };

  const handlePrepareBrevoWave = async (e) => {
    e.preventDefault();
    if (!selectedWave || !onOpenCampaignDraft) return;
    setPreparing(true);
    setErrorMsg('');
    try {
      const listRes = await createDiffusionBrevoWaveList({
        groupId,
        associationName: assocName,
        waveLabel: `Vague ${selectedWave.index} (${selectedWave.startIndex}-${selectedWave.endIndex})`
      });
      if (!listRes?.listId) throw new Error(t('diffusion.crm.brevoCreateListError'));
      await syncDiffusionContactsToBrevo({
        groupId,
        listId: String(listRes.listId),
        persistListId: false,
        contactIds: selectedWave.contactIds,
        demoValidCount: selectedWave.count
      });
      onOpenCampaignDraft({ listId: String(listRes.listId), waveLabel, templatePreset, waveCount: selectedWave.count });
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.waveModalSyncError'));
    } finally {
      setPreparing(false);
    }
  };

  return (
    <DiffusionModalShell
      icon="📦"
      title={t('diffusion.crm.waveModalTitle')}
      subtitle={t('diffusion.crm.waveModalSubtitle', { size: DEFAULT_WAVE_SIZE })}
      maxWidth="max-w-xl"
      onClose={onClose}
      closeDisabled={preparing}
      onSubmit={handlePrepareBrevoWave}
      footerStart={(
        <button type="button" onClick={handleExportWave} disabled={!selectedWave || preparing} className="text-[11px] font-bold text-[var(--color-cordel-vert)] hover:underline cursor-pointer disabled:opacity-50">
          📥 {t('diffusion.crm.waveModalExportCsvBtn')}
        </button>
      )}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={preparing} className="text-xs">{t('diffusion.common.cancel')}</CordelButton>
          <CordelButton type="submit" variant="vert" disabled={!selectedWave || preparing} className="text-xs font-extrabold">
            {preparing ? t('diffusion.crm.waveModalPreparing') : t('diffusion.crm.waveModalBrevoDraftBtn')}
          </CordelButton>
        </>
      )}
    >
      <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-2`}>
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveModalScopeLabel')}</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button type="button" disabled={preparing} onClick={() => setScope('current')} className={`p-2 rounded border text-xs font-extrabold cursor-pointer ${scope === 'current' ? activeVertBtn : inactiveBtn}`}>
            {t('diffusion.crm.waveModalScopeCurrent', { count: contacts.length })}
          </button>
          <button type="button" disabled={preparing} onClick={() => setScope('due_this_month')} className={`p-2 rounded border text-xs font-extrabold cursor-pointer ${scope === 'due_this_month' ? activeVertBtn : inactiveBtn}`}>
            {t('diffusion.crm.waveModalScopeDueMonth')}
          </button>
        </div>
      </div>

      <DiffusionWaveStatsStrip waveData={waveData} />

      {waveData.waves.length > 0 ? (
        <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-2.5`}>
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveModalSelectLabel')}</label>
          <select value={selectedWaveIdx} onChange={(e) => setSelectedWaveIdx(Number(e.target.value))} disabled={preparing} className={DIFFUSION_INPUT_CLASS}>
            {waveData.waves.map((wave, idx) => (
              <option key={wave.index} value={idx}>
                {t('diffusion.crm.waveModalLotOption', { index: wave.index, start: wave.startIndex, end: wave.endIndex, direct: wave.directCount })}
              </option>
            ))}
          </select>
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.waveModalTemplateLabel')}</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button type="button" disabled={preparing} onClick={() => setTemplatePreset('discovery')} className={`p-2 rounded border text-xs font-extrabold cursor-pointer ${templatePreset === 'discovery' ? activeOcreBtn : inactiveBtn}`}>
              {t('diffusion.crm.waveModalTemplateDiscovery')}
            </button>
            <button type="button" disabled={preparing} onClick={() => setTemplatePreset('relance')} className={`p-2 rounded border text-xs font-extrabold cursor-pointer ${templatePreset === 'relance' ? activeOcreBtn : inactiveBtn}`}>
              {t('diffusion.crm.waveModalTemplateRelance')}
            </button>
          </div>
          <p className="text-[10px] text-stone-600">{t('diffusion.crm.waveModalSublistSafetyHint')}</p>
        </div>
      ) : (
        <div className="p-3 rounded border border-dashed border-stone-300 text-center text-xs font-bold text-stone-600">{t('diffusion.crm.waveModalEmpty')}</div>
      )}

      {errorMsg && <div className="p-2.5 rounded border border-red-300 bg-red-50 text-[var(--color-cordel-rouge)] text-xs font-bold">❌ {errorMsg}</div>}
    </DiffusionModalShell>
  );
}
