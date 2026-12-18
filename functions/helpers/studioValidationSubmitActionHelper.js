/**
 * Action serveur `submit_studio_validation` :
 * soumet ou met à jour sans doublon une proposition Studio Social dans le salon Porte-Voix dédié,
 * pré-enregistre l'accord de l'auteur badgé, programme l'auto-validation et notifie les coéquipiers.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { loadTargetAssociation, assertSameGroupDoc } = require("./commsStudioVitrinePolicyHelper");
const {
  normalizeStudioValidationConfig,
  resolveEligibleValidators,
  canCallerSubmitStudioValidation,
  sanitizeFacebookLayout
} = require("./studioValidationPolicyHelper");
const {
  loadGroupMembers,
  resolveOrCreateValidationChannel
} = require("./studioValidationChannelHelper");
const {
  formatMemberName,
  buildValidationMessageHtml,
  sendStudioValidationNotifications
} = require("./studioValidationNotifHelper");

/** Soumet ou met à jour une proposition Studio Social pour validation pair-à-pair. */
async function executeSubmitStudioValidation({ db, payload, callerData, callerUid, isSystemAdmin }) {
  const { targetGroupId, assocId, assocData } = await loadTargetAssociation(db, payload.groupId, callerData);
  if (!canCallerSubmitStudioValidation({ callerData, assocData, targetGroupId })) {
    throw new HttpsError("permission-denied", "Droits Studio Social requis pour soumettre une publication.");
  }

  const config = normalizeStudioValidationConfig(assocData);
  const tagsDisponibles = assocData?.tagsDisponibles || assocData?.tags || [];
  const texte = String(payload.texte || "").trim();
  const mediaUrls = Array.isArray(payload.mediaUrls) ? payload.mediaUrls.filter(Boolean) : [];
  const visualUrl = String(payload.visuelUrl || mediaUrls[0] || "").trim();
  if (!texte && mediaUrls.length === 0 && !visualUrl) {
    throw new HttpsError("invalid-argument", "Contenu texte ou visuel requis pour soumettre la publication.");
  }

  const eventId = payload.eventId ? String(payload.eventId).trim() : null;
  const title = String(payload.titre || "Publication réseaux sociaux").trim();
  let eventDocData = null;
  if (eventId) {
    const evSnap = await db.collection("events").doc(eventId).get();
    if (evSnap.exists) {
      eventDocData = evSnap.data() || {};
      assertSameGroupDoc(eventDocData, targetGroupId, isSystemAdmin, "événement");
    }
  }

  const { channelId, channelName } = await resolveOrCreateValidationChannel({ db, targetGroupId, assocId, config });
  const members = await loadGroupMembers(db, targetGroupId);
  const { eligibleValidatorIds, eligibleValidators } = resolveEligibleValidators(
    members,
    config.reviewerTags,
    tagsDisponibles
  );

  const nowIso = new Date().toISOString();
  const callerName = formatMemberName(callerData);
  const approvals = {};
  if (eligibleValidatorIds.includes(callerUid)) {
    approvals[callerUid] = { approved: true, userName: callerName, at: nowIso, isAuthor: true };
  }

  const autoValidateAt = config.autoValidateHours > 0
    ? new Date(Date.now() + config.autoValidateHours * 3600000).toISOString()
    : null;

  const candidateThreadId = String(payload.existingThreadId || eventDocData?.publicationValidationThreadId || "").trim();
  let existingThreadSnap = null;
  if (candidateThreadId) {
    const snap = await db.collection("forum").doc(candidateThreadId).get();
    if (snap.exists) {
      assertSameGroupDoc(snap.data() || {}, targetGroupId, isSystemAdmin, "sujet Porte-Voix");
      existingThreadSnap = snap;
    }
  }

  const facebookLayout = sanitizeFacebookLayout(payload.facebookLayout);
  const validationData = {
    eventId,
    eventTitre: title,
    statut: "en_attente",
    redacteurId: callerUid,
    redacteurNom: callerName,
    visuelUrl: visualUrl,
    mediaUrls: mediaUrls.length > 0 ? mediaUrls : (visualUrl ? [visualUrl] : []),
    facebookLayout,
    texte,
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

  const messageHtml = buildValidationMessageHtml({
    texte,
    mediaUrls: validationData.mediaUrls,
    visualUrl,
    isUpdate: Boolean(existingThreadSnap)
  });

  const threadCore = {
    titre: `[Validation Comm'] ${title}`,
    channelId,
    channelName,
    derniereModification: nowIso,
    isStudioValidationPending: true,
    studioValidationGroupId: targetGroupId,
    validationData
  };
  let threadId;
  if (existingThreadSnap) {
    threadId = existingThreadSnap.id;
    const prevReponses = Array.isArray(existingThreadSnap.data()?.reponses) ? existingThreadSnap.data().reponses : [];
    await existingThreadSnap.ref.update({
      ...threadCore,
      reponses: [...prevReponses, { auteurId: callerUid, auteurNom: callerName, message: messageHtml, dateCreation: nowIso }]
    });
  } else {
    const created = await db.collection("forum").add({
      ...threadCore,
      categorie: channelName,
      groupId: targetGroupId,
      auteurId: callerUid,
      auteurNom: callerName,
      dateCreation: nowIso,
      isPinned: true,
      reponses: [{ auteurId: callerUid, auteurNom: callerName, message: messageHtml, dateCreation: nowIso }]
    });
    threadId = created.id;
  }

  if (eventId && eventDocData) {
    await db.collection("events").doc(eventId).update({
      statutPublication: "en_attente",
      publicationTexte: texte,
      publicationVisuelUrl: visualUrl,
      publicationMediaUrls: validationData.mediaUrls,
      publicationFacebookLayout: facebookLayout,
      publicationValidationThreadId: threadId,
      publicationRedacteurId: callerUid,
      publicationDateSoumission: nowIso
    });
  }

  const teammates = eligibleValidatorIds.filter((uid) => uid !== callerUid);
  const autoSuffix = config.autoValidateHours > 0 ? ` (validation auto dans ${config.autoValidateHours} h)` : "";
  await sendStudioValidationNotifications({
    db,
    groupId: targetGroupId,
    recipientIds: teammates,
    title: "Publication à valider",
    body: `${callerName} propose « ${title} »${autoSuffix}.`,
    type: "studio_validation",
    threadId
  });

  return { ok: true, threadId, channelId, updatedExisting: Boolean(existingThreadSnap), validationData };
}

module.exports = { executeSubmitStudioValidation };
