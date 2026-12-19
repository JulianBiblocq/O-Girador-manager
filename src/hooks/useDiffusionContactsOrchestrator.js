/**
 * Hook orchestrateur des états d'interface et actions composites du carnet CRM Diffusion :
 * modales actives, présélection de vague « Relances prêtes », surcharge locale des réglages
 * d'automatisation et export CSV.
 */

import { useState, useMemo, useCallback } from 'react';
import { exportDiffusionContactsCsv } from '../utils/diffusionCsvUtils';
import { getFollowUpDueContacts } from '../utils/diffusionFollowUpUtils';
import { resolveCurrencyCode } from '../utils/treasuryMathUtils';

export function useDiffusionContactsOrchestrator({
  groupId,
  associationSettings = {},
  contacts = [],
  filteredContacts = [],
  gigs = [],
  readOnly = false,
  selection,
  contactsData,
  scheduleActions,
  showFeedback,
  t
}) {
  const [activeModal, setActiveModal] = useState(null);
  const [wavePreset, setWavePreset] = useState(null);
  const [localSettingsPatch, setLocalSettingsPatch] = useState({});
  const [campaignOverride, setCampaignOverride] = useState(null);
  const [editingContact, setEditingContact] = useState(null);
  const [relanceContact, setRelanceContact] = useState(null);

  const effectiveSettings = useMemo(
    () => ({ ...(associationSettings || {}), ...localSettingsPatch }),
    [associationSettings, localSettingsPatch]
  );

  const followUpDueContacts = useMemo(
    () => getFollowUpDueContacts(contacts, gigs),
    [contacts, gigs]
  );

  const openForm = useCallback((contact = null) => {
    if (readOnly) return;
    setEditingContact(contact);
    setActiveModal('form');
  }, [readOnly]);

  const openMboxImport = useCallback(() => {
    if (readOnly) return;
    setActiveModal('mboxImport');
  }, [readOnly]);

  const handleSubmitForm = useCallback(async (form) => {
    const currency = resolveCurrencyCode(effectiveSettings || 'EUR');
    if (await contactsData.saveContact(form, editingContact, currency)) setActiveModal(null);
  }, [contactsData, editingContact, effectiveSettings]);

  const handleExportCsv = useCallback(() => {
    if (filteredContacts.length === 0) return;
    exportDiffusionContactsCsv(filteredContacts, effectiveSettings.nom || groupId, t);
    showFeedback(t('diffusion.crm.exportCsvSuccess', { count: filteredContacts.length }), 'success');
  }, [effectiveSettings.nom, filteredContacts, groupId, showFeedback, t]);

  const handleBulkAction = useCallback(async (actionKey) => {
    const ok = await scheduleActions.applyBulkAction(Array.from(selection.selectedIds), actionKey);
    if (ok) selection.clearSelection();
    return ok;
  }, [scheduleActions, selection]);

  const handleWavePlanCompleted = useCallback((res) => {
    selection.clearSelection();
    setWavePreset(null);
    const toastKey = res?.mode === 'schedule' ? 'waveScheduleSuccessToast' : 'waveDraftsSuccessToast';
    showFeedback(t(`diffusion.crm.${toastKey}`, { lots: res?.lotsCount || 0, total: res?.totalContacts || 0 }), 'success');
  }, [selection, showFeedback, t]);

  const handleOpenFollowUpDueWave = useCallback(() => {
    if (followUpDueContacts.length === 0) return;
    selection.selectIds(followUpDueContacts.map((c) => c.id));
    const contactTpl = followUpDueContacts.find((c) => String(c.relance_template_id || '').trim())?.relance_template_id || '';
    const defaultTpl = String(effectiveSettings.diffusionFollowUpTemplateId || '').trim();
    setWavePreset({ modelKey: 'relance_2', scope: 'selected', templateId: String(contactTpl || defaultTpl) });
    setActiveModal('wave');
  }, [effectiveSettings.diffusionFollowUpTemplateId, followUpDueContacts, selection]);

  const handleAutomationSettingsSaved = useCallback((savedSettings) => {
    setLocalSettingsPatch((prev) => ({ ...prev, ...(savedSettings || {}) }));
    showFeedback(t('diffusion.crm.automationSettingsSavedToast'), 'success');
  }, [showFeedback, t]);

  return {
    activeModal,
    setActiveModal,
    wavePreset,
    setWavePreset,
    campaignOverride,
    setCampaignOverride,
    editingContact,
    relanceContact,
    setRelanceContact,
    effectiveSettings,
    followUpDueContacts,
    openForm,
    openMboxImport,
    handleSubmitForm,
    handleExportCsv,
    handleBulkAction,
    handleWavePlanCompleted,
    handleOpenFollowUpDueWave,
    handleAutomationSettingsSaved
  };
}
