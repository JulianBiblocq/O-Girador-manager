/**
 * Action serveur `review_studio_validation` :
 * gère les décisions `approve`, `force_approve` et `request_retouche` sur un sujet
 * de validation Studio Social, met à jour l'événement lié et notifie le rédacteur.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { escapeHtml } = require("./associationEmailGuardHelper");
const { isTransversalSupervisor } = require("./logisticsLutheriePolicyHelper");
const { loadTargetAssociation, assertSameGroupDoc } = require("./commsStudioVitrinePolicyHelper");
const {
  normalizeStudioValidationConfig,
  memberExplicitlyHasReviewerTag,
  canCallerForceApprove
} = require("./studioValidationPolicyHelper");
const {
  formatMemberName,
  sendStudioValidationNotifications
} = require("./studioValidationNotifHelper");

/** Traite une demande de retouche en coupant l'auto-validation et en notifiant l'auteur. */
async function handleRetoucheDecision({ db, threadRef, threadId, threadData, targetGroupId, vd, callerUid, callerName, note, nowIso }) {
  const cleanNote = String(note || "").trim();
  if (!cleanNote) throw new HttpsError("invalid-argument", "Un motif de retouche est requis.");
  const prevReponses = Array.isArray(threadData.reponses) ? threadData.reponses : [];
  const reply = {
    auteurId: callerUid,
    auteurNom: callerName,
    message: `<p>💬 Demande de retouche par <strong>${escapeHtml(callerName)}</strong> :</p><blockquote style="border-left:3px solid #8b2a1a;background:#fbf9f4;color:#181716;padding:6px 8px;margin:4px 0;border-radius:4px;font-style:italic;">${escapeHtml(cleanNote)}</blockquote>`,
    dateCreation: nowIso
  };
  const nextVd = {
    ...vd,
    statut: "retouche_demandee",
    autoValidateAt: null,
    demandeurRetoucheId: callerUid,
    demandeurRetoucheNom: callerName,
    dateRetouche: nowIso,
    retoucheMessage: cleanNote
  };
  await threadRef.update({
    isStudioValidationPending: false,
    validationData: nextVd,
    reponses: [...prevReponses, reply],
    derniereModification: nowIso
  });
  if (vd.eventId) {
    await db.collection("events").doc(vd.eventId).update({
      statutPublication: "brouillon",
      publicationDerniereRetouche: cleanNote
    });
  }
  if (vd.redacteurId && vd.redacteurId !== callerUid) {
    await sendStudioValidationNotifications({
      db,
      groupId: targetGroupId,
      recipientIds: [vd.redacteurId],
      title: "Retouche demandée sur votre publication",
      body: `${callerName} : ${cleanNote.slice(0, 110)}`,
      type: "studio_retouche",
      threadId,
      icon: "💬"
    });
  }
  return { ok: true, threadId, statut: "retouche_demandee", validationData: nextVd };
}

/** Traite une décision de revue (`approve`, `force_approve`, `request_retouche`). */
async function executeReviewStudioValidation({ db, payload, callerData, callerUid, isSystemAdmin }) {
  const threadId = String(payload.threadId || "").trim();
  const decision = String(payload.decision || "").trim();
  if (!threadId || !["approve", "force_approve", "request_retouche"].includes(decision)) {
    throw new HttpsError("invalid-argument", "Paramètres de revue Studio invalides.");
  }

  const threadRef = db.collection("forum").doc(threadId);
  const threadSnap = await threadRef.get();
  if (!threadSnap.exists) throw new HttpsError("not-found", "Sujet de validation introuvable.");

  const threadData = threadSnap.data() || {};
  const { targetGroupId, assocData } = await loadTargetAssociation(db, payload.groupId || threadData.groupId, callerData);
  assertSameGroupDoc(threadData, targetGroupId, isSystemAdmin, "sujet Porte-Voix");

  const vd = threadData.validationData;
  if (!vd || typeof vd !== "object") {
    throw new HttpsError("failed-precondition", "Ce sujet ne porte pas de validation Studio Social.");
  }

  const config = normalizeStudioValidationConfig(assocData);
  const tagsDisponibles = assocData?.tagsDisponibles || assocData?.tags || [];
  const reviewerTags = Array.isArray(vd.reviewerTags) && vd.reviewerTags.length > 0 ? vd.reviewerTags : config.reviewerTags;
  const eligibleIds = Array.isArray(vd.eligibleValidatorIds) ? vd.eligibleValidatorIds : [];
  const isExplicitReviewer = eligibleIds.includes(callerUid)
    || memberExplicitlyHasReviewerTag(callerData, reviewerTags, tagsDisponibles);
  const callerName = formatMemberName(callerData);
  const nowIso = new Date().toISOString();

  if (decision === "request_retouche") {
    if (!isExplicitReviewer && !isTransversalSupervisor(callerData)) {
      throw new HttpsError("permission-denied", "Droits insuffisants pour demander une retouche.");
    }
    return handleRetoucheDecision({
      db, threadRef, threadId, threadData, targetGroupId, vd, callerUid, callerName, note: payload.note, nowIso
    });
  }

  const approvals = { ...(vd.approvals || {}) };
  const nextVd = { ...vd };
  let isNowApproved = false;

  if (decision === "force_approve") {
    if (!canCallerForceApprove({ callerUid, callerData, redacteurId: vd.redacteurId })) {
      throw new HttpsError("permission-denied", "Seul l'auteur ou un Mestre/Admin peut forcer la validation.");
    }
    isNowApproved = true;
    nextVd.forcedBy = callerUid;
    nextVd.forcedByName = callerName;
    nextVd.forcedAt = nowIso;
  } else {
    if (!isExplicitReviewer) {
      throw new HttpsError("permission-denied", "Validation réservée aux porteurs du badge configuré.");
    }
    approvals[callerUid] = { approved: true, userName: callerName, at: nowIso };
    nextVd.approvals = approvals;
    const mode = vd.approvalMode || config.approvalMode;
    const peerCount = Object.keys(approvals).filter((u) => approvals[u]?.approved && u !== vd.redacteurId).length;
    const allApproved = eligibleIds.length > 0 && eligibleIds.every((u) => approvals[u]?.approved === true);
    isNowApproved = mode === "first_peer" ? peerCount >= 1 : (allApproved && peerCount >= 1);
  }

  const updates = { validationData: nextVd, derniereModification: nowIso };
  if (isNowApproved) {
    const prevReponses = Array.isArray(threadData.reponses) ? threadData.reponses : [];
    nextVd.statut = "approuve";
    nextVd.autoValidateAt = null;
    nextVd.validateurId = callerUid;
    nextVd.validateurNom = callerName;
    nextVd.dateValidation = nowIso;
    updates.isStudioValidationPending = false;
    const label = decision === "force_approve"
      ? `⚡ Validation forcée par <strong>${escapeHtml(callerName)}</strong>.`
      : `✅ Publication approuvée par l'équipe (dernier accord : <strong>${escapeHtml(callerName)}</strong>).`;
    updates.reponses = [...prevReponses, { auteurId: callerUid, auteurNom: callerName, message: `<p>${label}</p>`, dateCreation: nowIso }];
    if (vd.eventId) {
      await db.collection("events").doc(vd.eventId).update({
        statutPublication: "approuve",
        publicationDateApprobation: nowIso,
        publicationApprouvePar: callerName
      });
    }
    if (vd.redacteurId && vd.redacteurId !== callerUid) {
      await sendStudioValidationNotifications({
        db,
        groupId: targetGroupId,
        recipientIds: [vd.redacteurId],
        title: "Publication approuvée !",
        body: `« ${vd.eventTitre || threadData.titre} » est validée (${callerName}).`,
        type: "studio_validation",
        threadId,
        icon: "✅"
      });
    }
  }
  await threadRef.update(updates);
  return { ok: true, threadId, statut: nextVd.statut, approved: isNowApproved, validationData: nextVd };
}

module.exports = { executeReviewStudioValidation };
