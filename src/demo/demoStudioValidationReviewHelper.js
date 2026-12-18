/**
 * Actions Démo de revue (`review_studio_validation`) et d'auto-validation
 * (`auto_validate_studio_publication`) pour le circuit pair-à-pair Studio Social.
 */

import { getDemoDoc, updateDemoDoc, addDemoDoc } from './demoManager.js';
import { makeDemoError } from './demoLutherieSimulatorHelper.js';
import {
  normalizeStudioValidationConfigClient,
  hasExplicitReviewerBadge,
  canForceApproveStudioPublication,
  foldValidationTag
} from '../utils/studioValidationPolicyUtils.js';

/** Envoie une notification Cloche Démo à chaque destinataire. */
export function pushDemoValidationNotifs({ groupId, recipientIds = [], title, body, type, threadId, icon = '📣' }) {
  const nowIso = new Date().toISOString();
  const targetUrl = `/app/forum?threadId=${threadId}`;
  Array.from(new Set(recipientIds.filter(Boolean))).forEach((uid) => {
    addDemoDoc(`users/${uid}/in_app_notifications`, {
      groupId,
      type,
      titre: title,
      title,
      message: body,
      targetUrl,
      link: targetUrl,
      threadId,
      icon,
      read: false,
      isRead: false,
      dateCreation: nowIso
    });
  });
}

/** Simule `review_studio_validation` en Mode Démo. */
export function simulateDemoReviewStudioValidation({ payload, profile, groupId, assoc }) {
  const threadId = String(payload.threadId || '').trim();
  const decision = String(payload.decision || '').trim();
  const thread = threadId ? getDemoDoc('forum', threadId) : null;
  if (!thread || !thread.validationData) throw makeDemoError('not-found', 'Sujet de validation introuvable (Mode Démo).');

  const vd = thread.validationData;
  const uid = profile.uid || profile.id || 'demo_user';
  const callerName = `${profile.prenom || ''} ${profile.nom || ''}`.trim() || 'Membre';
  const nowIso = new Date().toISOString();
  const config = normalizeStudioValidationConfigClient(assoc);
  const tagsDisponibles = assoc?.tagsDisponibles || assoc?.tags || [];
  const reviewerTags = Array.isArray(vd.reviewerTags) && vd.reviewerTags.length > 0 ? vd.reviewerTags : config.reviewerTags;
  const eligibleIds = Array.isArray(vd.eligibleValidatorIds) ? vd.eligibleValidatorIds : [];
  const isExplicitReviewer = eligibleIds.includes(uid) || hasExplicitReviewerBadge(profile, reviewerTags, tagsDisponibles);
  const isExec = profile.isSystemAdmin === true || ['mestre', 'admin', 'bureau', 'super-admin'].includes(foldValidationTag(profile.role));
  const prevReponses = Array.isArray(thread.reponses) ? thread.reponses : [];

  if (decision === 'request_retouche') {
    if (!isExplicitReviewer && !isExec) throw makeDemoError('permission-denied', 'Droits insuffisants (Mode Démo).');
    const cleanNote = String(payload.note || '').trim();
    if (!cleanNote) throw makeDemoError('invalid-argument', 'Motif requis (Mode Démo).');
    const nextVd = {
      ...vd,
      statut: 'retouche_demandee',
      autoValidateAt: null,
      demandeurRetoucheId: uid,
      demandeurRetoucheNom: callerName,
      dateRetouche: nowIso,
      retoucheMessage: cleanNote
    };
    updateDemoDoc('forum', threadId, {
      isStudioValidationPending: false,
      validationData: nextVd,
      reponses: [...prevReponses, { auteurId: uid, auteurNom: callerName, message: `<p>💬 Demande de retouche : ${cleanNote}</p>`, dateCreation: nowIso }],
      derniereModification: nowIso
    });
    if (vd.eventId) updateDemoDoc('events', vd.eventId, { statutPublication: 'brouillon', publicationDerniereRetouche: cleanNote });
    if (vd.redacteurId && vd.redacteurId !== uid) {
      pushDemoValidationNotifs({ groupId, recipientIds: [vd.redacteurId], title: 'Retouche demandée', body: `${callerName} : ${cleanNote}`, type: 'studio_retouche', threadId, icon: '💬' });
    }
    return { ok: true, demo: true, threadId, statut: 'retouche_demandee', validationData: nextVd };
  }

  const approvals = { ...(vd.approvals || {}) };
  const nextVd = { ...vd };
  let isNowApproved = false;
  if (decision === 'force_approve') {
    if (!canForceApproveStudioPublication({ uid, profileData: profile, redacteurId: vd.redacteurId })) {
      throw makeDemoError('permission-denied', 'Forçage non autorisé (Mode Démo).');
    }
    isNowApproved = true;
    nextVd.forcedBy = uid;
    nextVd.forcedByName = callerName;
    nextVd.forcedAt = nowIso;
  } else {
    if (!isExplicitReviewer) throw makeDemoError('permission-denied', 'Badge valideur requis (Mode Démo).');
    approvals[uid] = { approved: true, userName: callerName, at: nowIso };
    nextVd.approvals = approvals;
    const mode = vd.approvalMode || config.approvalMode;
    const peerCount = Object.keys(approvals).filter((u) => approvals[u]?.approved && u !== vd.redacteurId).length;
    const allApproved = eligibleIds.length > 0 && eligibleIds.every((u) => approvals[u]?.approved === true);
    isNowApproved = mode === 'first_peer' ? peerCount >= 1 : (allApproved && peerCount >= 1);
  }

  const updates = { validationData: nextVd, derniereModification: nowIso };
  if (isNowApproved) {
    nextVd.statut = 'approuve';
    nextVd.autoValidateAt = null;
    nextVd.validateurId = uid;
    nextVd.validateurNom = callerName;
    nextVd.dateValidation = nowIso;
    updates.isStudioValidationPending = false;
    updates.reponses = [...prevReponses, { auteurId: uid, auteurNom: callerName, message: `<p>✅ Publication approuvée (${callerName}).</p>`, dateCreation: nowIso }];
    if (vd.eventId) updateDemoDoc('events', vd.eventId, { statutPublication: 'approuve', publicationDateApprobation: nowIso, publicationApprouvePar: callerName });
    if (vd.redacteurId && vd.redacteurId !== uid) {
      pushDemoValidationNotifs({ groupId, recipientIds: [vd.redacteurId], title: 'Publication approuvée !', body: `« ${vd.eventTitre || thread.titre} » est validée.`, type: 'studio_validation', threadId, icon: '✅' });
    }
  }
  updateDemoDoc('forum', threadId, updates);
  return { ok: true, demo: true, threadId, statut: nextVd.statut, approved: isNowApproved, validationData: nextVd };
}

/** Simule `auto_validate_studio_publication` en Mode Démo. */
export function simulateDemoAutoValidateStudio({ payload, groupId }) {
  const threadId = String(payload.threadId || '').trim();
  const thread = threadId ? getDemoDoc('forum', threadId) : null;
  const vd = thread?.validationData;
  const nowMs = Number.isFinite(Number(payload.nowMs)) ? Number(payload.nowMs) : Date.now();
  if (!vd || vd.statut !== 'en_attente' || !vd.autoValidateAt || nowMs < Date.parse(vd.autoValidateAt)) {
    return { ok: true, demo: true, threadId, validated: false };
  }
  const nowIso = new Date(nowMs).toISOString();
  const nextVd = {
    ...vd,
    statut: 'approuve',
    autoValidateAt: null,
    autoValidated: true,
    autoValidatedAt: nowIso,
    validateurId: 'system',
    validateurNom: 'Validation automatique',
    dateValidation: nowIso
  };
  updateDemoDoc('forum', threadId, {
    isStudioValidationPending: false,
    validationData: nextVd,
    reponses: [...(thread.reponses || []), { auteurId: 'system', auteurNom: 'Validation automatique', message: '<p>⏳ Publication validée automatiquement.</p>', dateCreation: nowIso }],
    derniereModification: nowIso
  });
  if (vd.eventId) updateDemoDoc('events', vd.eventId, { statutPublication: 'approuve', publicationDateApprobation: nowIso, publicationApprouvePar: 'Validation automatique' });
  if (vd.redacteurId) {
    pushDemoValidationNotifs({ groupId, recipientIds: [vd.redacteurId], title: 'Publication validée automatiquement', body: `« ${vd.eventTitre || thread.titre} » est prête.`, type: 'studio_validation', threadId, icon: '✅' });
  }
  return { ok: true, demo: true, threadId, validated: true, validationData: nextVd };
}
