/**
 * Simulateur local (Mode Démo) de la callable `manageCommsStudioVitrine` (Lot 8.1).
 * Reproduit le cloisonnement RBAC (Salons Porte-Voix, Varal par pôle, Studio, Vitrine Admin),
 * les listes blanches de champs `associations/{groupId}`, l'isolation `groupId` et le sas.
 */

import {
  getDemoDoc,
  setDemoDoc,
  updateDemoDoc,
  deleteDemoDoc,
  getDemoCollection,
  getDemoAuthUser,
  getDemoProfileData
} from './demoManager.js';
import { normalizeLot6Token, isActiveLot6Profile } from '../utils/lot6PoleAccessUtils.js';
import {
  canManageForumChannelsClient,
  canManageVaralDocumentClient,
  canManageStudioSettingsClient,
  canManageVitrineSettingsClient
} from '../utils/commsStudioVitrineAccessUtils.js';
import { makeDemoError } from './demoLutherieSimulatorHelper.js';
import { simulateDemoStudioValidationActions } from './demoStudioValidationSimulator.js';
import { simulateDemoResolveYoutubePlaylist } from '../utils/demoYoutubePlaylistHelper.js';
import { canPublishAnnonces } from '../utils/permissionUtils.js';

const STUDIO_FIELDS = new Set([
  'studioValidationConfig',
  'studioLexiqueConfig', 'studioSocialTags', 'studioLexique', 'studioMentions',
  'videoALaUne', 'youtubePlaylists', 'emailSenderName', 'emailReplyTo',
  'emailDeliveryMode', 'emailConnectionType', 'emailApiProvider', 'smtpHost',
  'smtpPort', 'smtpUser', 'smtpSecure', 'customEmailDomain', 'brevoDiffusionListId', 'lienDepotForum',
  'consignesDepotForum', 'defaultDropUrl', 'hasFramaspaceApi',
  'lienGoogleFormRecoltePhotos', 'lienRecoltePhotosExternes'
]);

const VITRINE_FIELDS = new Set([
  'publicTheme', 'seoTitle', 'seoDescription', 'customDomains', 'branding',
  'combinedLogoUrl', 'combinedLogoMaskableUrl', 'nom', 'emailContact',
  'telephone', 'ville', 'adresse'
]);

function checkWhitelist(patch, allowed, label) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw makeDemoError('invalid-argument', `Payload ${label} invalide (Mode Démo).`);
  }
  for (const key of Object.keys(patch)) {
    if (!allowed.has(key)) throw makeDemoError('permission-denied', `Champ interdit ${label} : ${key}`);
  }
}

/** Point d'entrée Mode Démo de `manageCommsStudioVitrine`. */
export function simulateDemoCommsStudioVitrine(payload = {}) {
  const action = String(payload?.action || '').trim();
  const demoUser = getDemoAuthUser();
  const profile = (demoUser?.uid && getDemoDoc('users', demoUser.uid)) || getDemoProfileData();
  const isSysAdmin = profile?.isSystemAdmin === true;

  if (!isSysAdmin && !isActiveLot6Profile(profile)) {
    throw makeDemoError('permission-denied', 'Compte bloqué dans le sas ou inactif (Mode Démo).');
  }
  const groupId = String(payload?.groupId || profile?.groupId || '').trim();
  if (!isSysAdmin && (!groupId || normalizeLot6Token(groupId) !== normalizeLot6Token(profile?.groupId))) {
    throw makeDemoError('permission-denied', 'Association cible non autorisée (Mode Démo).');
  }

  const assoc = groupId ? (getDemoDoc('associations', groupId) || {}) : {};
  const ctx = {
    profileData: profile,
    permissionsMatrice: assoc?.permissionsMatrice || null,
    tagsDisponibles: assoc?.tagsDisponibles || assoc?.tags || [],
    targetGroupId: groupId,
    serverMode: true
  };

  const validationResult = simulateDemoStudioValidationActions({ action, payload, profile, groupId, assoc, ctx });
  if (validationResult) return validationResult;

  if (action === 'resolve_youtube_playlist') {
    return simulateDemoResolveYoutubePlaylist({ payload, ctx, assoc });
  }

  if (action === 'create_announcement' || action === 'update_announcement' || action === 'delete_announcement') {
    const canPub = canPublishAnnonces(profile, assoc?.permissionsMatrice || null, profile?.tags || [], isSysAdmin);
    if (!canPub) {
      throw makeDemoError('permission-denied', 'Droits Mégaphone requis (Mode Démo).');
    }
    if (action === 'create_announcement') {
      const id = `demo_ann_${Date.now()}`;
      setDemoDoc('announcements', id, { ...(payload.announcementData || {}), groupId, clientNotified: true }, { merge: true });
      return { ok: true, demo: true, id, groupId, notifiedCount: 0 };
    }
    if (action === 'update_announcement') {
      updateDemoDoc('announcements', payload.announcementId, payload.updates || {});
      return { ok: true, demo: true, id: payload.announcementId };
    }
    deleteDemoDoc('announcements', payload.announcementId);
    return { ok: true, demo: true, deletedId: payload.announcementId };
  }

  if (action === 'save_forum_channel' || action === 'reorder_forum_channels' || action === 'delete_forum_channel') {
    if (!canManageForumChannelsClient(ctx)) {
      throw makeDemoError('permission-denied', 'Droits salons Porte-Voix requis (Mode Démo).');
    }
    if (action === 'save_forum_channel') {
      const id = payload.channelId || `demo_ch_${Date.now()}`;
      setDemoDoc('forum_channels', id, { ...(payload.channelData || {}), groupId }, { merge: true });
      return { ok: true, demo: true, id };
    }
    if (action === 'reorder_forum_channels') {
      (payload.items || []).forEach((it) => { if (it?.id) updateDemoDoc('forum_channels', it.id, { order: Number(it.order) }); });
      return { ok: true, demo: true, updatedCount: (payload.items || []).length };
    }
    deleteDemoDoc('forum_channels', payload.channelId);
    return { ok: true, demo: true, deletedId: payload.channelId };
  }

  if (action === 'save_studio_settings') {
    if (!canManageStudioSettingsClient(ctx)) throw makeDemoError('permission-denied', 'Droits Studio requis (Mode Démo).');
    if (payload.assocPatch) {
      checkWhitelist(payload.assocPatch, STUDIO_FIELDS, 'Studio');
      setDemoDoc('associations', groupId, payload.assocPatch, { merge: true });
    }
    if (payload.credentialsPatch) {
      setDemoDoc(`associations/${groupId}/private_settings`, 'credentials', payload.credentialsPatch, { merge: true });
    }
    return { ok: true, demo: true, scope: 'studio', groupId };
  }

  if (action === 'save_vitrine_settings') {
    if (!canManageVitrineSettingsClient(ctx)) throw makeDemoError('permission-denied', 'Droits Vitrine requis (Mode Démo).');
    checkWhitelist(payload.assocPatch, VITRINE_FIELDS, 'Vitrine');
    setDemoDoc('associations', groupId, payload.assocPatch, { merge: true });
    return { ok: true, demo: true, scope: 'vitrine', groupId };
  }

  if (action === 'save_varal_document') {
    if (!canManageVaralDocumentClient({ ...ctx, docContext: payload.docData || {} })) {
      throw makeDemoError('permission-denied', 'Droits Varal requis pour ce pôle (Mode Démo).');
    }
    const id = payload.docId || `demo_doc_${Date.now()}`;
    setDemoDoc('documents', id, { ...(payload.docData || {}), groupId }, { merge: true });
    return { ok: true, demo: true, id };
  }

  if (action === 'save_varal_categories') {
    if (!canManageVaralDocumentClient({ ...ctx, docContext: { pole: 'general' } })) {
      throw makeDemoError('permission-denied', 'Droits Varal requis (Mode Démo).');
    }
    setDemoDoc('associations', groupId, { varalCategories: payload.varalCategories || [] }, { merge: true });
    return { ok: true, demo: true };
  }

  if (action === 'toggle_weekly_culture_doc') {
    if (!canManageVaralDocumentClient({ ...ctx, docContext: { pole: 'pedagogie' } })) {
      throw makeDemoError('permission-denied', 'Droits Pédagogie requis (Mode Démo).');
    }
    setDemoDoc('associations', groupId, { pinnedWeeklyDocId: payload.pinnedWeeklyDocId || null }, { merge: true });
    return { ok: true, demo: true, pinnedWeeklyDocId: payload.pinnedWeeklyDocId || null };
  }

  if (action === 'update_varal_document_status' || action === 'delete_varal_document' || action === 'reorder_varal_documents') {
    if (action === 'reorder_varal_documents') {
      (payload.items || []).forEach((it) => { if (it?.id) updateDemoDoc('documents', it.id, { order: Number(it.order) }); });
      return { ok: true, demo: true, updatedCount: (payload.items || []).length };
    }
    const existing = payload.docId ? getDemoDoc('documents', payload.docId) : null;
    if (!canManageVaralDocumentClient({ ...ctx, docContext: existing || { pole: payload.isEventMediaItem ? 'studio' : 'general' } })) {
      throw makeDemoError('permission-denied', 'Droits Varal requis (Mode Démo).');
    }
    if (action === 'update_varal_document_status') {
      updateDemoDoc('documents', payload.docId, { isHidden: Boolean(payload.isHidden), isArchived: Boolean(payload.isArchived) });
      return { ok: true, demo: true, id: payload.docId };
    }
    if (payload.docId) deleteDemoDoc('documents', payload.docId);
    if (payload.eventId && payload.isEventMediaItem) {
      updateDemoDoc('events', payload.eventId, { publierSurVaral: false, albumPhotosUrl: '', lienDepotMedias: '' });
      getDemoCollection('documents').filter((d) => d.eventId === payload.eventId).forEach((d) => deleteDemoDoc('documents', d.id));
    }
    return { ok: true, demo: true, deletedId: payload.docId || payload.eventId || null };
  }

  throw makeDemoError('invalid-argument', `Action manageCommsStudioVitrine inconnue : ${action}`);
}
