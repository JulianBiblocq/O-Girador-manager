/**
 * Hook React des mutations groupées et du suivi de programmation Brevo sur `contacts_diffusion` :
 * - Écriture en batch des champs `envoi_programme_*` (sans toucher `statut_prospection` ni `date_dernier_contact`) ;
 * - Annulation / réinitialisation de programmation (ligne ou sélection) ;
 * - Actions groupées sur la sélection (`contact_1`, `relance_2`, `interesse_n1`, `clear_schedule`) ;
 * - Rafraîchissement des statuts Brevo (`get_campaign_statuses`) et promotion sur `status === 'sent'`.
 */

import { useState, useCallback } from 'react';
import { doc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import {
  DEFAULT_SCHEDULE_FIELDS,
  normalizeProspectStatus,
  normalizeScheduledSendStatus,
  normalizeScheduledSendModel,
  isContactScheduled
} from '../utils/diffusionProspectUtils';
import { resolveContactUpdateOnCampaignSent } from '../utils/diffusionWaveScheduleUtils';
import { getDiffusionBrevoCampaignStatuses } from '../services/diffusionBrevoService';

const MAX_FIRESTORE_BATCH = 400;
const MAX_BREVO_STATUS_BATCH = 30;

async function commitUpdatesInChunks(groupId, entries) {
  for (let i = 0; i < entries.length; i += MAX_FIRESTORE_BATCH) {
    const batch = writeBatch(db);
    entries.slice(i, i + MAX_FIRESTORE_BATCH).forEach(({ id, patch }) => {
      batch.update(doc(db, 'associations', groupId, 'contacts_diffusion', id), {
        ...patch,
        updatedAt: serverTimestamp()
      });
    });
    await batch.commit();
  }
}

/** Expose les opérations batch de programmation, actions groupées et rafraîchissement Brevo. */
export function useDiffusionScheduleActions({ groupId, readOnly = false, showFeedback, t }) {
  const [refreshingCampaigns, setRefreshingCampaigns] = useState(false);

  const markContactsScheduled = useCallback(async (contactIds = [], scheduleMeta = {}) => {
    if (readOnly || !groupId || !Array.isArray(contactIds) || contactIds.length === 0) return false;
    const patch = {
      envoi_programme_date: String(scheduleMeta.scheduledDateIso || '').trim(),
      envoi_programme_statut: normalizeScheduledSendStatus(scheduleMeta.status),
      envoi_programme_campagne_id: String(scheduleMeta.campaignId || '').trim(),
      envoi_programme_modele: normalizeScheduledSendModel(scheduleMeta.model),
      envoi_programme_lot: String(scheduleMeta.lotKey || '').trim()
    };
    const entries = contactIds.filter(Boolean).map((id) => ({ id, patch }));
    await commitUpdatesInChunks(groupId, entries);
    return true;
  }, [groupId, readOnly]);

  const clearContactSchedule = useCallback(async (contactIds = []) => {
    if (readOnly || !groupId) return false;
    const ids = (Array.isArray(contactIds) ? contactIds : [contactIds]).filter(Boolean);
    if (ids.length === 0) return false;
    try {
      await commitUpdatesInChunks(groupId, ids.map((id) => ({ id, patch: { ...DEFAULT_SCHEDULE_FIELDS } })));
      showFeedback(t('diffusion.crm.scheduleClearedToast', { count: ids.length }), 'success');
      return true;
    } catch (err) {
      console.error('useDiffusionScheduleActions - Erreur annulation programmation :', err);
      showFeedback(t('diffusion.crm.errorSave', { message: err?.message || String(err) }), 'error');
      return false;
    }
  }, [groupId, readOnly, showFeedback, t]);

  const applyBulkAction = useCallback(async (contactIds = [], actionKey = '') => {
    if (readOnly || !groupId || !actionKey) return false;
    const ids = Array.isArray(contactIds) ? contactIds.filter(Boolean) : [];
    if (ids.length === 0) return false;
    if (actionKey === 'clear_schedule') return clearContactSchedule(ids);
    const status = normalizeProspectStatus(actionKey, { allowEmpty: true });
    if (!status) return false;
    try {
      await commitUpdatesInChunks(groupId, ids.map((id) => ({ id, patch: { statut_prospection: status } })));
      showFeedback(t('diffusion.crm.bulkActionSuccess', { count: ids.length }), 'success');
      return true;
    } catch (err) {
      console.error('useDiffusionScheduleActions - Erreur action groupée :', err);
      showFeedback(t('diffusion.crm.errorSave', { message: err?.message || String(err) }), 'error');
      return false;
    }
  }, [clearContactSchedule, groupId, readOnly, showFeedback, t]);

  const refreshCampaignStatuses = useCallback(async (contacts = []) => {
    if (readOnly || !groupId) return 0;
    const pending = (contacts || []).filter((c) => isContactScheduled(c) && String(c?.envoi_programme_campagne_id || '').trim());
    if (pending.length === 0) {
      showFeedback(t('diffusion.crm.refreshCampaignsNonePending'), 'info');
      return 0;
    }
    setRefreshingCampaigns(true);
    try {
      const uniqueIds = Array.from(new Set(pending.map((c) => String(c.envoi_programme_campagne_id).trim())));
      const allStatuses = {};
      for (let i = 0; i < uniqueIds.length; i += MAX_BREVO_STATUS_BATCH) {
        const res = await getDiffusionBrevoCampaignStatuses({
          groupId,
          campaignIds: uniqueIds.slice(i, i + MAX_BREVO_STATUS_BATCH)
        });
        Object.assign(allStatuses, res?.statuses || {});
      }
      const updates = [];
      for (const contact of pending) {
        const info = allStatuses[String(contact.envoi_programme_campagne_id).trim()];
        if (info?.status === 'sent') {
          updates.push({ id: contact.id, patch: resolveContactUpdateOnCampaignSent(contact, info.sentDate) });
        }
      }
      if (updates.length > 0) {
        await commitUpdatesInChunks(groupId, updates);
        showFeedback(t('diffusion.crm.refreshCampaignsUpdated', { count: updates.length }), 'success');
      } else {
        showFeedback(t('diffusion.crm.refreshCampaignsNoSent'), 'info');
      }
      return updates.length;
    } catch (err) {
      console.error('useDiffusionScheduleActions - Erreur actualisation Brevo :', err);
      showFeedback(err?.message || t('diffusion.crm.refreshCampaignsError'), 'error');
      return 0;
    } finally {
      setRefreshingCampaigns(false);
    }
  }, [groupId, readOnly, showFeedback, t]);

  return {
    refreshingCampaigns,
    markContactsScheduled,
    clearContactSchedule,
    applyBulkAction,
    refreshCampaignStatuses
  };
}
