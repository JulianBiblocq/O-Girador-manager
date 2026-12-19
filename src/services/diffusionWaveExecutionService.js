/**
 * Service client d'exécution d'un plan de tranches Diffusion dans Brevo :
 * - Mode `'draft'` : crée sous-liste (`persistListId: false`) + campagne brouillon (sans `scheduledAt`),
 *   puis écrit `envoi_programme_statut: 'brouillon_brevo'` sur chaque fiche ;
 * - Mode `'schedule'` : crée sous-liste + campagne programmée (`action: "create_scheduled"`,
 *   `confirmSchedule: true`), puis écrit `envoi_programme_statut: 'programme_brevo'` uniquement en cas de succès.
 * - Ne modifie jamais `statut_prospection` ni `date_dernier_contact`.
 */

import { buildDiffusionCampaignPrefill } from '../utils/diffusionCampaignPrefillUtils';
import {
  createDiffusionBrevoWaveList,
  syncDiffusionContactsToBrevo,
  createDiffusionBrevoCampaignDraft,
  createDiffusionBrevoScheduledCampaign
} from './diffusionBrevoService';

function buildLotCampaignPayload({ groupId, associationSettings, lot, listId, modelKey, templateId, selectedTemplate, t }) {
  const preset = modelKey === 'relance_2' ? 'relance' : 'discovery';
  const lotLabel = `${lot.lotKey} (${lot.label})`;
  const prefill = buildDiffusionCampaignPrefill({
    groupId,
    associationSettings,
    t,
    override: { listId: String(listId), waveLabel: lotLabel, templatePreset: preset }
  });
  const base = {
    groupId,
    listId: String(listId),
    name: prefill.name,
    subject: (selectedTemplate?.subject || '').trim() || prefill.subject,
    previewText: prefill.previewText,
    senderName: prefill.senderName,
    senderEmail: prefill.senderEmail,
    replyToEmail: prefill.replyToEmail,
    phone: prefill.phone
  };
  if (templateId) {
    return { ...base, templateId: Number(templateId) };
  }
  return {
    ...base,
    bodyText: prefill.bodyText,
    vitrineUrl: prefill.vitrineUrl,
    videoUrl: prefill.videoUrl,
    brochureUrl: prefill.brochureUrl,
    primaryCtaLabel: prefill.primaryCtaLabel,
    brochureCtaLabel: prefill.brochureCtaLabel
  };
}

/** Exécute séquentiellement les tranches d'un plan dans Brevo et enregistre les métadonnées locales. */
export async function executeDiffusionWavePlan({
  groupId,
  associationSettings = {},
  lots = [],
  mode = 'draft',
  modelKey = 'contact_1',
  templateId = '',
  selectedTemplate = null,
  followUpConfig = null,
  markContactsScheduled,
  t
}) {
  const assocName = associationSettings?.nom || associationSettings?.associationName || groupId;
  const isSchedule = mode === 'schedule';
  const results = [];
  let totalProcessed = 0;

  for (const lot of lots) {
    if (!lot?.contactIds?.length) continue;
    const waveLabel = `${lot.lotKey} (${lot.contacts.length})`;
    const listRes = await createDiffusionBrevoWaveList({
      groupId,
      associationName: assocName,
      waveLabel
    });
    if (!listRes?.listId) {
      throw new Error(t('diffusion.crm.brevoCreateListError'));
    }

    await syncDiffusionContactsToBrevo({
      groupId,
      listId: String(listRes.listId),
      persistListId: false,
      contactIds: lot.contactIds,
      demoValidCount: lot.contacts.length
    });

    const payload = buildLotCampaignPayload({
      groupId,
      associationSettings,
      lot,
      listId: listRes.listId,
      modelKey,
      templateId,
      selectedTemplate,
      t
    });

    const campaignRes = isSchedule
      ? await createDiffusionBrevoScheduledCampaign({
          ...payload,
          scheduledAt: lot.scheduledAtIso,
          confirmSchedule: true
        })
      : await createDiffusionBrevoCampaignDraft(payload);

    if (!campaignRes?.ok || !campaignRes?.campaignId) {
      throw new Error(t('diffusion.crm.waveModalSyncError'));
    }

    if (typeof markContactsScheduled === 'function') {
      const followUpPatch = modelKey === 'contact_1' && followUpConfig
        ? {
            followUpDelayDays: followUpConfig.enabled ? followUpConfig.delayDays : 0,
            followUpDayMode: followUpConfig.enabled ? followUpConfig.dayMode : '',
            followUpTemplateId: followUpConfig.enabled ? followUpConfig.templateId : ''
          }
        : {};
      await markContactsScheduled(lot.contactIds, {
        scheduledDateIso: lot.scheduledDateIso,
        status: isSchedule ? 'programme_brevo' : 'brouillon_brevo',
        campaignId: String(campaignRes.campaignId),
        model: templateId ? (modelKey || 'custom') : (modelKey || 'contact_1'),
        lotKey: lot.lotKey,
        ...followUpPatch
      });
    }

    totalProcessed += lot.contacts.length;
    results.push({
      lotKey: lot.lotKey,
      campaignId: campaignRes.campaignId,
      listId: listRes.listId,
      count: lot.contacts.length,
      scheduledDateIso: lot.scheduledDateIso,
      demo: Boolean(campaignRes.demo)
    });
  }

  return {
    ok: true,
    mode,
    lotsCount: results.length,
    totalContacts: totalProcessed,
    results
  };
}
