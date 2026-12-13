/**
 * Callable `manageEventLogistics` : actions logistiques d'un événement ouvertes aux référents
 * Logistique / Costumerie via `permissionsMatrice` (sans leur donner l'administration de l'événement).
 * Actions : `toggle_carpool`, `process_wardrobe_return`, `send_wardrobe_reminder`.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { normalizeGroupId, authorizeEventLogistics } = require("./eventLogisticsAccessHelper");

const ACTION_KINDS = {
  toggle_carpool: "carpool",
  process_wardrobe_return: "wardrobe",
  send_wardrobe_reminder: "wardrobe"
};

const WARDROBE_COLLECTIONS = ["wardrobeInventory", "wardrobe-pieces"];
const MAX_TRANSACTION_WRITES = 450;
const REMINDER_COOLDOWN_HOURS = 24;

/** Active ou désactive le covoiturage de l'événement. */
async function toggleCarpool({ eventRef, enableCarpool }) {
  await eventRef.update({
    enableCarpool: Boolean(enableCarpool),
    updatedAt: FieldValue.serverTimestamp()
  });
  return { ok: true, enableCarpool: Boolean(enableCarpool) };
}

/**
 * Bascule atomiquement les tenues du bac en « Au sale » (événement + pièces de stock du même groupe).
 * Refuse tout double traitement si `costumesBacTraites === true`.
 */
async function processWardrobeReturn({ db, eventRef, eventGroupId }) {
  const nowIso = new Date().toISOString();
  return db.runTransaction(async (tx) => {
    const eventSnap = await tx.get(eventRef);
    const eventData = eventSnap.data() || {};
    if (eventData.costumesBacTraites === true) {
      throw new HttpsError("failed-precondition", "Le bac de cet événement a déjà été traité.");
    }

    const inscriptions = Array.isArray(eventData.inscriptions) ? eventData.inscriptions : [];
    const returnedInscriptions = inscriptions.filter(
      (ins) => ins?.status === "present" && ins.costumeStatus === "rendu"
    );
    if (returnedInscriptions.length === 0) {
      throw new HttpsError("failed-precondition", "Aucune tenue déposée au bac pour cet événement.");
    }
    const returnedUserIds = new Set(returnedInscriptions.map((ins) => ins.userId).filter(Boolean));

    // Lectures du stock (toutes avant la première écriture de la transaction)
    // Le groupId peut être stocké avec ou sans casse d'origine : on interroge les deux variantes.
    const groupVariants = Array.from(new Set([eventGroupId, eventGroupId.toLowerCase()]));
    const pieceRefs = [];
    const seenPaths = new Set();
    for (const collectionName of WARDROBE_COLLECTIONS) {
      for (const groupVariant of groupVariants) {
        const stockSnap = await tx.get(db.collection(collectionName).where("groupId", "==", groupVariant));
        stockSnap.forEach((pieceDoc) => {
          const pieceData = pieceDoc.data() || {};
          const pieceOwnerId = pieceData.emprunteurId || pieceData.assignedTo || pieceData.userId;
          const sameGroup = normalizeGroupId(pieceData.groupId) === normalizeGroupId(eventGroupId);
          const alreadySeen = seenPaths.has(pieceDoc.ref.path);
          if (sameGroup && !alreadySeen && pieceOwnerId && returnedUserIds.has(pieceOwnerId)) {
            seenPaths.add(pieceDoc.ref.path);
            pieceRefs.push(pieceDoc.ref);
          }
        });
      }
    }
    if (pieceRefs.length > MAX_TRANSACTION_WRITES) {
      throw new HttpsError("resource-exhausted", "Trop de pièces à basculer en une seule opération.");
    }

    const updatedInscriptions = inscriptions.map((ins) => {
      if (ins?.costumeStatus !== "rendu") return ins;
      return { ...ins, costumeBacStatut: "au_sale", costumeBacTraiteAt: nowIso };
    });
    tx.update(eventRef, {
      costumesBacTraites: true,
      costumesBacStatus: "au_sale",
      costumesBacDate: nowIso,
      inscriptions: updatedInscriptions,
      updatedAt: FieldValue.serverTimestamp()
    });
    pieceRefs.forEach((pieceRef) => {
      tx.update(pieceRef, {
        statut: "au_sale",
        localisationPhysique: "local",
        derniereSortieEventId: eventRef.id,
        updatedAt: nowIso
      });
    });
    return { ok: true, processedPieces: pieceRefs.length, processedInscriptions: returnedInscriptions.length };
  });
}

/** Dépose une relance Push et mémorise l'horodatage anti-spam sur l'inscription ciblée. */
async function sendWardrobeReminder({ db, eventRef, eventGroupId, targetUserId }) {
  const nowIso = new Date().toISOString();
  return db.runTransaction(async (tx) => {
    const eventSnap = await tx.get(eventRef);
    const eventData = eventSnap.data() || {};
    const inscriptions = Array.isArray(eventData.inscriptions) ? eventData.inscriptions : [];
    const target = inscriptions.find((ins) => ins?.userId === targetUserId && ins.status === "present");
    if (!targetUserId || !target) {
      throw new HttpsError("failed-precondition", "Membre présent introuvable sur cet événement.");
    }
    if (target.costumeStatus || target.costumeDeclaration) {
      throw new HttpsError("failed-precondition", "Ce membre a déjà déclaré sa tenue.");
    }
    const lastSentMs = target.lastCostumeReminderSentAt ? new Date(target.lastCostumeReminderSentAt).getTime() : 0;
    if (lastSentMs && (Date.now() - lastSentMs) / 3600000 < REMINDER_COOLDOWN_HOURS) {
      throw new HttpsError("failed-precondition", "Ce membre a déjà été relancé dans les dernières 24 h.");
    }

    const eventName = eventData.titre || eventData.nom || "Événement";
    tx.set(db.collection("notifications_queue").doc(), {
      groupId: eventGroupId,
      recipientId: targetUserId,
      title: `🎭 Tenue : ${eventName}`,
      body: "Pense à indiquer si ton costume est au bac ou à laver !",
      eventId: eventRef.id,
      url: `/app/mon-vestiaire?eventId=${eventRef.id}`,
      createdAt: nowIso
    });
    const updatedInscriptions = inscriptions.map((ins) =>
      ins?.userId === targetUserId ? { ...ins, lastCostumeReminderSentAt: nowIso } : ins
    );
    tx.update(eventRef, { inscriptions: updatedInscriptions, updatedAt: FieldValue.serverTimestamp() });
    return { ok: true, reminded: targetUserId };
  });
}

/**
 * Traitement métier de la callable (Firestore injecté pour les tests unitaires).
 *
 * @param {Object} params Paramètres
 * @param {import("firebase-admin/firestore").Firestore} params.db Instance Firestore Admin
 * @param {Object} params.request Requête callable (`auth`, `data`)
 * @returns {Promise<Object>} Résultat de l'action
 */
async function handleManageEventLogistics({ db, request }) {
  const payload = request.data || {};
  const kind = ACTION_KINDS[payload.action];
  const eventId = String(payload.eventId || "").trim();
  if (!kind || !eventId || eventId.includes("/")) {
    throw new HttpsError("invalid-argument", "Action ou identifiant d'événement invalide.");
  }

  const { eventRef, eventGroupId } = await authorizeEventLogistics({ db, request, eventId, kind });
  if (payload.action === "toggle_carpool") {
    return toggleCarpool({ eventRef, enableCarpool: payload.enableCarpool });
  }
  if (payload.action === "process_wardrobe_return") {
    return processWardrobeReturn({ db, eventRef, eventGroupId });
  }
  return sendWardrobeReminder({ db, eventRef, eventGroupId, targetUserId: String(payload.targetUserId || "") });
}

/** Fabrique la Cloud Function callable `manageEventLogistics` (codebase `default`). */
function createManageEventLogistics() {
  return onCall({ cors: true }, (request) => handleManageEventLogistics({ db: getFirestore(), request }));
}

module.exports = {
  handleManageEventLogistics,
  createManageEventLogistics
};
