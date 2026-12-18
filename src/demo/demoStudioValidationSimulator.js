/**
 * Miroir Mode Démo des 4 actions du circuit de validation pair-à-pair Studio Social
 * (`save_studio_validation_config`, `submit_studio_validation`,
 * `review_studio_validation`, `auto_validate_studio_publication`).
 */

import {
  getDemoDoc,
  setDemoDoc,
  updateDemoDoc,
  addDemoDoc,
  getDemoCollection
} from './demoManager.js';
import { makeDemoError } from './demoLutherieSimulatorHelper.js';
import {
  normalizeStudioValidationConfigClient,
  hasExplicitReviewerBadge,
  canManageStudioValidationConfigClient,
  foldValidationTag,
  sanitizeFacebookLayout
} from '../utils/studioValidationPolicyUtils.js';
import {
  mergeDemoChannelRoles,
  resolveDemoValidationChannel
} from './demoStudioValidationChannelHelper.js';
import {
  pushDemoValidationNotifs,
  simulateDemoReviewStudioValidation,
  simulateDemoAutoValidateStudio
} from './demoStudioValidationReviewHelper.js';

/** Point d'entrée Mode Démo des actions de validation pair-à-pair Studio Social. */
export function simulateDemoStudioValidationActions({ action, payload, profile, groupId, assoc, ctx }) {
  if (action === 'save_studio_validation_config') {
    if (!canManageStudioValidationConfigClient(ctx)) {
      throw makeDemoError('permission-denied', 'Droits configuration validation Studio requis (Mode Démo).');
    }
    const rawCfg = payload.studioValidationConfig && typeof payload.studioValidationConfig === 'object'
      ? payload.studioValidationConfig
      : payload;
    const normalized = normalizeStudioValidationConfigClient({ ...assoc, studioValidationConfig: rawCfg });
    const patch = { studioValidationConfig: normalized };
    if (normalized.reviewerTags.length > 0) {
      patch.permissionsMatrice = { ...(assoc.permissionsMatrice || {}), 'studio-social': normalized.reviewerTags };
    }
    setDemoDoc('associations', groupId, patch, { merge: true });
    if (normalized.channelId) {
      const ch = getDemoDoc('forum_channels', normalized.channelId);
      if (ch) mergeDemoChannelRoles(ch, normalized.reviewerTags);
    }
    return { ok: true, demo: true, groupId, studioValidationConfig: normalized };
  }

  if (action === 'submit_studio_validation') {
    const config = normalizeStudioValidationConfigClient(assoc);
    const tagsDisponibles = assoc?.tagsDisponibles || assoc?.tags || [];
    const { channelId, channelName } = resolveDemoValidationChannel(groupId, config);
    const members = getDemoCollection('users').filter((u) => foldValidationTag(u.groupId) === foldValidationTag(groupId));
    const eligibleValidators = members
      .filter((u) => hasExplicitReviewerBadge(u, config.reviewerTags, tagsDisponibles))
      .map((u) => ({ uid: u.id || u.uid, name: `${u.prenom || ''} ${u.nom || ''}`.trim() || 'Membre' }));
    const eligibleValidatorIds = eligibleValidators.map((v) => v.uid);

    const uid = profile.uid || profile.id || 'demo_user';
    const callerName = `${profile.prenom || ''} ${profile.nom || ''}`.trim() || 'Membre';
    const nowIso = new Date().toISOString();
    const approvals = eligibleValidatorIds.includes(uid)
      ? { [uid]: { approved: true, userName: callerName, at: nowIso, isAuthor: true } }
      : {};
    const autoValidateAt = config.autoValidateHours > 0
      ? new Date(Date.now() + config.autoValidateHours * 3600000).toISOString()
      : null;

    const eventId = payload.eventId || null;
    const ev = eventId ? getDemoDoc('events', eventId) : null;
    const title = String(payload.titre || 'Publication réseaux sociaux').trim();
    const mediaUrls = Array.isArray(payload.mediaUrls) ? payload.mediaUrls.filter(Boolean) : [];
    const visualUrl = String(payload.visuelUrl || mediaUrls[0] || '').trim();
    const facebookLayout = sanitizeFacebookLayout(payload.facebookLayout);
    const validationData = {
      eventId,
      eventTitre: title,
      statut: 'en_attente',
      redacteurId: uid,
      redacteurNom: callerName,
      visuelUrl: visualUrl,
      mediaUrls: mediaUrls.length > 0 ? mediaUrls : (visualUrl ? [visualUrl] : []),
      facebookLayout,
      texte: String(payload.texte || '').trim(),
      dateSoumission: nowIso,
      reviewerTags: config.reviewerTags,
      eligibleValidatorIds,
      eligibleValidators,
      approvalMode: config.approvalMode,
      approvals,
      autoValidateHours: config.autoValidateHours,
      autoValidateAt,
      retoucheMessage: null
    };

    const existingId = String(payload.existingThreadId || ev?.publicationValidationThreadId || '').trim();
    const existing = existingId ? getDemoDoc('forum', existingId) : null;
    const threadCore = {
      titre: `[Validation Comm'] ${title}`,
      channelId,
      channelName,
      derniereModification: nowIso,
      isStudioValidationPending: true,
      studioValidationGroupId: groupId,
      validationData
    };
    let threadId;
    if (existing) {
      threadId = existing.id;
      updateDemoDoc('forum', threadId, {
        ...threadCore,
        reponses: [...(existing.reponses || []), { auteurId: uid, auteurNom: callerName, message: '<p>Mise à jour de la publication.</p>', dateCreation: nowIso }]
      });
    } else {
      threadId = addDemoDoc('forum', {
        ...threadCore,
        categorie: channelName,
        groupId,
        auteurId: uid,
        auteurNom: callerName,
        dateCreation: nowIso,
        isPinned: true,
        reponses: [{ auteurId: uid, auteurNom: callerName, message: `<p>${validationData.texte}</p>`, dateCreation: nowIso }]
      });
    }
    if (eventId && ev) {
      updateDemoDoc('events', eventId, {
        statutPublication: 'en_attente',
        publicationTexte: validationData.texte,
        publicationVisuelUrl: visualUrl,
        publicationMediaUrls: validationData.mediaUrls,
        publicationFacebookLayout: facebookLayout,
        publicationValidationThreadId: threadId,
        publicationRedacteurId: uid,
        publicationDateSoumission: nowIso
      });
    }
    pushDemoValidationNotifs({
      groupId,
      recipientIds: eligibleValidatorIds.filter((id) => id !== uid),
      title: 'Publication à valider',
      body: `${callerName} propose « ${title} ».`,
      type: 'studio_validation',
      threadId
    });
    return { ok: true, demo: true, threadId, channelId, updatedExisting: Boolean(existing), validationData };
  }

  if (action === 'review_studio_validation') {
    return simulateDemoReviewStudioValidation({ payload, profile, groupId, assoc });
  }
  if (action === 'auto_validate_studio_publication') {
    return simulateDemoAutoValidateStudio({ payload, groupId });
  }
  return null;
}
