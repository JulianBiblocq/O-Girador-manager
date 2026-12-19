/**
 * Service client de synchronisation Brevo pour le Pôle Diffusion (`syncDiffusionContactsToBrevo`).
 * Prend en charge le Mode Démo sans appel réseau et expose la création de liste dédiée.
 */

import { httpsCallable } from 'firebase/functions';
import { doc, setDoc } from 'firebase/firestore';
import { db, functions } from '../firebase';
import { isDemoMode } from '../demo/demoManager';

/** Crée automatiquement la liste `"<Association> - Organisateurs Diffusion"` dans le compte Brevo du groupe. */
export async function createDiffusionBrevoList({ groupId, associationName = '' }) {
  if (!groupId) throw new Error('Identifiant de groupe requis.');
  if (isDemoMode()) {
    const demoListId = '42';
    await setDoc(doc(db, 'associations', groupId), { brevoDiffusionListId: demoListId }, { merge: true });
    return {
      success: true,
      demo: true,
      listId: demoListId,
      listName: `${associationName || groupId} - Organisateurs Diffusion`
    };
  }
  const fn = httpsCallable(functions, 'syncDiffusionContactsToBrevo');
  const res = await fn({ groupId, action: 'create_list' });
  return res?.data || { success: false };
}

/** Crée une sous-liste Brevo dédiée à une vague sans écraser `brevoDiffusionListId`. */
export async function createDiffusionBrevoWaveList({ groupId, associationName = '', waveLabel = '' }) {
  if (!groupId) throw new Error('Identifiant de groupe requis.');
  const safeLabel = String(waveLabel || '').trim() || 'Vague 1';
  if (isDemoMode()) {
    return {
      success: true,
      demo: true,
      listId: '901',
      listName: `${associationName || groupId} - Diffusion ${safeLabel}`,
      persisted: false
    };
  }
  const fn = httpsCallable(functions, 'syncDiffusionContactsToBrevo');
  const res = await fn({ groupId, action: 'create_wave_list', waveLabel: safeLabel });
  return res?.data || { success: false };
}

/** Synchronise les contacts Diffusion ciblés vers la liste Brevo dédiée ou une sous-liste de vague. */
export async function syncDiffusionContactsToBrevo({
  groupId,
  contactIds = [],
  listId = '',
  persistListId = true,
  demoValidCount = 0,
  demoSkippedCount = 0,
  demoBlockedCount = 0
}) {
  if (!groupId) throw new Error('Identifiant de groupe requis.');
  const shouldPersist = persistListId !== false;
  if (isDemoMode()) {
    const parsedId = Number(listId || 42);
    if (listId && shouldPersist) {
      await setDoc(doc(db, 'associations', groupId), { brevoDiffusionListId: String(parsedId) }, { merge: true });
    }
    return {
      success: true,
      demo: true,
      total: demoValidCount + demoSkippedCount + demoBlockedCount,
      synced: demoValidCount,
      skippedNoEmail: demoSkippedCount,
      skippedBlocked: demoBlockedCount,
      errors: 0,
      listId: parsedId,
      createdAttributes: []
    };
  }
  const fn = httpsCallable(functions, 'syncDiffusionContactsToBrevo');
  const res = await fn({
    groupId,
    action: 'sync',
    persistListId: shouldPersist,
    contactIds: Array.isArray(contactIds) ? contactIds : [],
    ...(listId ? { listId: String(listId).trim() } : {})
  });
  return res?.data || { success: false };
}

/** Liste les templates Brevo actifs et les expéditeurs vérifiés du compte de l'association. */
export async function listDiffusionBrevoTemplates({ groupId }) {
  if (!groupId) throw new Error('Identifiant de groupe requis.');
  if (isDemoMode()) {
    return {
      ok: true,
      demo: true,
      templates: [
        { id: 101, name: 'Prospection Mairies & Festivals (Démo)', subject: 'Proposition artistique — Saison', isActive: true },
        { id: 102, name: 'Relance Programmation Été (Démo)', subject: 'Disponibilités estivales', isActive: true }
      ],
      senders: [{ id: 1, name: 'O Girador Démo', email: 'contact@o-girador.com', active: true }],
      sendersRestricted: false
    };
  }
  const fn = httpsCallable(functions, 'manageDiffusionBrevoCampaign');
  const res = await fn({ groupId, action: 'list_templates' });
  return res?.data || { ok: false, templates: [], senders: [] };
}

/** Crée un brouillon de campagne Brevo (`status: "draft"`, sans envoi ni programmation). */
export async function createDiffusionBrevoCampaignDraft({ groupId, ...payload }) {
  if (!groupId) throw new Error('Identifiant de groupe requis.');
  if (isDemoMode()) {
    return {
      ok: true,
      demo: true,
      campaignId: 777,
      status: 'draft',
      listId: Number(payload.listId || 42)
    };
  }
  const fn = httpsCallable(functions, 'manageDiffusionBrevoCampaign');
  const res = await fn({ groupId, action: 'create_draft', ...payload });
  return res?.data || { ok: false };
}

/** Programme une campagne Brevo datée (`confirmSchedule: true`, `scheduledAt` futur). */
export async function createDiffusionBrevoScheduledCampaign({ groupId, ...payload }) {
  if (!groupId) throw new Error('Identifiant de groupe requis.');
  if (isDemoMode()) {
    if (payload.confirmSchedule !== true || !payload.scheduledAt) {
      throw new Error('Confirmation et date de programmation requises.');
    }
    return {
      ok: true,
      demo: true,
      campaignId: 800 + Math.floor(Math.random() * 190),
      status: 'scheduled',
      scheduledAt: payload.scheduledAt,
      listId: Number(payload.listId || 42)
    };
  }
  const fn = httpsCallable(functions, 'manageDiffusionBrevoCampaign');
  const res = await fn({ groupId, action: 'create_scheduled', ...payload });
  return res?.data || { ok: false };
}

/** Récupère les statuts Brevo d'une liste bornée (<= 30) d'identifiants de campagnes. */
export async function getDiffusionBrevoCampaignStatuses({ groupId, campaignIds = [] }) {
  if (!groupId) throw new Error('Identifiant de groupe requis.');
  if (isDemoMode()) {
    const nowIso = new Date().toISOString();
    const statuses = Object.fromEntries(
      campaignIds.map((rawId) => {
        const id = String(rawId);
        const isDemoSent = id === '9901';
        return [id, { status: isDemoSent ? 'sent' : 'queued', scheduledAt: '', sentDate: isDemoSent ? nowIso : '' }];
      })
    );
    return { ok: true, demo: true, statuses };
  }
  const fn = httpsCallable(functions, 'manageDiffusionBrevoCampaign');
  const res = await fn({ groupId, action: 'get_campaign_statuses', campaignIds });
  return res?.data || { ok: false, statuses: {} };
}
