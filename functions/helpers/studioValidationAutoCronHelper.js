/**
 * Auto-validation temporisée des publications Studio Social :
 * - Callable opportuniste `auto_validate_studio_publication` (à l'ouverture d'un fil expiré)
 * - Routine batch `autoValidateStudioPublications(db)` branchée sur `cronRelances`
 *   via requête mono-champ `where('isStudioValidationPending', '==', true)` (sans index composite).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const {
  hasActiveCommsGroupContext,
  loadTargetAssociation,
  assertSameGroupDoc
} = require("./commsStudioVitrinePolicyHelper");
const { sendStudioValidationNotifications } = require("./studioValidationNotifHelper");

/** Applique l'auto-validation sur un sujet Studio Social si son échéance `autoValidateAt` est dépassée. */
async function applyAutoValidationToThread({ db, threadRef, threadId, threadData, nowMs = Date.now() }) {
  const vd = threadData?.validationData;
  if (!vd || vd.statut !== "en_attente" || !vd.autoValidateAt) {
    return { validated: false, reason: "not_pending_or_no_deadline" };
  }

  const deadlineMs = Date.parse(vd.autoValidateAt);
  if (!Number.isFinite(deadlineMs) || nowMs < deadlineMs) {
    return { validated: false, reason: "deadline_not_reached" };
  }

  const nowIso = new Date(nowMs).toISOString();
  const prevReponses = Array.isArray(threadData.reponses) ? threadData.reponses : [];
  const nextVd = {
    ...vd,
    statut: "approuve",
    autoValidateAt: null,
    autoValidated: true,
    autoValidatedAt: nowIso,
    validateurId: "system",
    validateurNom: "Validation automatique",
    dateValidation: nowIso
  };

  const reply = {
    auteurId: "system",
    auteurNom: "Validation automatique",
    message: "<p>⏳ Publication validée automatiquement à l'issue du délai sans demande de retouche.</p>",
    dateCreation: nowIso
  };

  await threadRef.update({
    isStudioValidationPending: false,
    validationData: nextVd,
    reponses: [...prevReponses, reply],
    derniereModification: nowIso
  });

  if (vd.eventId) {
    try {
      await db.collection("events").doc(vd.eventId).update({
        statutPublication: "approuve",
        publicationDateApprobation: nowIso,
        publicationApprouvePar: "Validation automatique"
      });
    } catch (evErr) {
      console.warn("autoValidateStudioPublications - Événement non mis à jour :", evErr);
    }
  }

  if (vd.redacteurId && threadData.groupId) {
    await sendStudioValidationNotifications({
      db,
      groupId: threadData.groupId,
      recipientIds: [vd.redacteurId],
      title: "Publication validée automatiquement",
      body: `« ${vd.eventTitre || threadData.titre || "Publication"} » est prête à être publiée.`,
      type: "studio_validation",
      threadId,
      icon: "✅"
    });
  }

  return { validated: true, threadId, validationData: nextVd };
}

/** Action callable opportuniste `auto_validate_studio_publication` à l'affichage d'un fil expiré. */
async function executeAutoValidateStudioPublication({ db, payload, callerData, isSystemAdmin }) {
  const threadId = String(payload.threadId || "").trim();
  if (!threadId) {
    throw new HttpsError("invalid-argument", "Identifiant de sujet manquant.");
  }

  const threadRef = db.collection("forum").doc(threadId);
  const threadSnap = await threadRef.get();
  if (!threadSnap.exists) {
    throw new HttpsError("not-found", "Sujet de validation introuvable.");
  }

  const threadData = threadSnap.data() || {};
  const { targetGroupId } = await loadTargetAssociation(db, payload.groupId || threadData.groupId, callerData);
  if (!hasActiveCommsGroupContext(callerData, targetGroupId)) {
    throw new HttpsError("permission-denied", "Accès refusé à cette association.");
  }
  assertSameGroupDoc(threadData, targetGroupId, isSystemAdmin, "sujet Porte-Voix");

  const res = await applyAutoValidationToThread({
    db,
    threadRef,
    threadId,
    threadData,
    nowMs: Number.isFinite(Number(payload.nowMs)) ? Number(payload.nowMs) : Date.now()
  });

  return { ok: true, threadId, ...res };
}

/** Routine Cron quotidienne : auto-valide les publications Studio expirées via index mono-champ. */
async function autoValidateStudioPublications(db, nowMs = Date.now()) {
  const report = { checked: 0, validated: 0, errors: 0 };
  try {
    const snap = await db.collection("forum")
      .where("isStudioValidationPending", "==", true)
      .get();

    for (const docSnap of snap.docs) {
      report.checked += 1;
      try {
        const res = await applyAutoValidationToThread({
          db,
          threadRef: docSnap.ref,
          threadId: docSnap.id,
          threadData: docSnap.data() || {},
          nowMs
        });
        if (res.validated) report.validated += 1;
      } catch (itemErr) {
        report.errors += 1;
        console.error(`autoValidateStudioPublications - Erreur sujet ${docSnap.id} :`, itemErr);
      }
    }
  } catch (err) {
    report.errors += 1;
    console.error("autoValidateStudioPublications - Erreur globale :", err);
  }
  return report;
}

module.exports = {
  applyAutoValidationToThread,
  executeAutoValidateStudioPublication,
  autoValidateStudioPublications
};
