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
  normalizeFollowUpDelayDays,
  normalizeFollowUpDayMode,
  isContactScheduled
} from '../utils/diffusionProspectUtils';
import {
  resolveContactPromotionOnSent,
  resolveContactResetOnCampaign404
} from '../utils/diffusionSentPromotionUtils';
import {
  getDiffusionBrevoCampaignStatuses,
  syncDiffusionBrevoReportsAndBlocks
} from '../services/diffusionBrevoService';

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
    if ('followUpDelayDays' in scheduleMeta) {
      patch.relance_delai_jours = normalizeFollowUpDelayDays(scheduleMeta.followUpDelayDays);
      patch.relance_mode_jours = normalizeFollowUpDayMode(scheduleMeta.followUpDayMode);
      patch.relance_template_id = String(scheduleMeta.followUpTemplateId || '').trim();
    }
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

  const refreshCampaignStatuses = useCallback(async (contacts = [], associationSettings = {}) => {
    if (readOnly || !groupId) return 0;
    setRefreshingCampaigns(true);
    try {
      const res = await syncDiffusionBrevoReportsAndBlocks({
        groupId,
        currentSummary: associationSettings?.diffusionBrevoSummary || null
      });
      if (!res?.demo) {
        const count = Number(res?.updatedContacts || 0);
        showFeedback(
          count > 0
            ? t('diffusion.crm.syncReportsSuccess', { updated: count, blocked: res?.autoBlockedNewly || 0 })
            : t('diffusion.crm.syncReportsUpToDate'),
          count > 0 ? 'success' : 'info'
        );
        return count;
      }
      const pending = (contacts || []).filter((c) => isContactScheduled(c) && String(c?.envoi_programme_campagne_id || '').trim());
      const uniqueIds = Array.from(new Set(pending.map((c) => String(c.envoi_programme_campagne_id).trim())));
      const allStatuses = {};
      for (let i = 0; i < uniqueIds.length; i += MAX_BREVO_STATUS_BATCH) {
        const stRes = await getDiffusionBrevoCampaignStatuses({ groupId, campaignIds: uniqueIds.slice(i, i + MAX_BREVO_STATUS_BATCH) });
        Object.assign(allStatuses, stRes?.statuses || {});
      }
      const updates = [];
      for (const contact of pending) {
        const cid = String(contact.envoi_programme_campagne_id).trim();
        const info = allStatuses[cid];
        if (info?.status === 'sent') {
          const promo = resolveContactPromotionOnSent(contact, { campaignId: cid, sentDateIso: info.sentDate, assocSettings: associationSettings });
          if (!promo.alreadyPromoted && promo.patch) updates.push({ id: contact.id, patch: promo.patch });
        } else if (info?.status === 'not_found') {
          updates.push({ id: contact.id, patch: resolveContactResetOnCampaign404() });
        }
      }
      if (updates.length > 0) await commitUpdatesInChunks(groupId, updates);
      showFeedback(
        updates.length > 0 ? t('diffusion.crm.refreshCampaignsUpdated', { count: updates.length }) : t('diffusion.crm.syncReportsUpToDate'),
        updates.length > 0 ? 'success' : 'info'
      );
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
