/**
 * Exécuteurs atomiques (batch / runTransaction) pour les 5 actions de `manageEventPoll`.
 * Isolé de `eventPollActionHelper.js` pour maintenir chaque fichier sous 150 lignes utiles.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { buildPupitreNotifiedFieldKey, normalizeWorkshopPolicy } = require("./eventPollPolicyHelper");

const PRESERVED_POLL_KEYS = [
  "targetGroup",
  "reunionPrivacyMode",
  "hideAgendaFromNonTarget",
  "audience",
  "portee"
];

/** Convertit les votes `'dispo'` d'un créneau gagnant en liste d'inscriptions `'present'`. */
function buildSingleWinnerInscriptions(slotData, userNamesMap = {}) {
  const rawVotes = slotData?.votes && typeof slotData.votes === "object" ? slotData.votes : {};
  const updated = Array.isArray(slotData?.inscriptions)
    ? slotData.inscriptions.map((item) => ({ ...item }))
    : [];
  const dispoUids = new Set();

  for (const [uid, entry] of Object.entries(rawVotes)) {
    const choice = typeof entry === "string" ? entry : (entry?.choice || entry?.status || entry?.vote);
    if (choice === "dispo") dispoUids.add(uid);
  }
  updated.forEach((ins) => {
    if (ins?.userId && (ins.pollVote === "dispo" || ins.status === "present")) {
      dispoUids.add(ins.userId);
    }
  });

  const nowIso = new Date().toISOString();
  dispoUids.forEach((uid) => {
    const idx = updated.findIndex((item) => item.userId === uid);
    if (idx >= 0) {
      updated[idx] = { ...updated[idx], status: "present" };
      return;
    }
    const rawVote = rawVotes[uid] && typeof rawVotes[uid] === "object" ? rawVotes[uid] : {};
    const voteName = `${rawVote.prenom || ""} ${rawVote.nom || ""}`.trim();
    updated.push({
      userId: uid,
      userName: userNamesMap[uid] || voteName || "Membre",
      status: "present",
      timestamp: nowIso
    });
  });
  return updated;
}

/** Action 5 : réclamation transactionnelle et idempotente du drapeau quorum 100 % pupitre. */
async function executeClaimFullPupitreQuorum({ db, slots, pupitre }) {
  const cleanPupitre = String(pupitre || "").trim();
  if (!cleanPupitre) {
    throw new HttpsError("invalid-argument", "Pupitre requis pour le quorum.");
  }
  const notifiedKey = buildPupitreNotifiedFieldKey(cleanPupitre);
  const openSlots = slots.filter((s) => !s.data.status || s.data.status === "sondage");
  if (openSlots.length === 0) {
    return { ok: true, action: "claim_full_pupitre_quorum", claimed: false, notifiedKey };
  }

  const claimed = await db.runTransaction(async (tx) => {
    const snaps = [];
    for (const slot of openSlots) {
      snaps.push(await tx.get(slot.ref));
    }
    const alreadyClaimed =
      slots.some((s) => s.data?.[notifiedKey] === true) ||
      snaps.some((snap) => snap.exists && snap.data()?.[notifiedKey] === true);
    if (alreadyClaimed) return false;

    snaps.forEach((snap, idx) => {
      if (snap.exists) tx.update(openSlots[idx].ref, { [notifiedKey]: true });
    });
    return true;
  });

  return { ok: true, action: "claim_full_pupitre_quorum", claimed, notifiedKey };
}

/** Action 1 : confirme le créneau gagnant unique et supprime les créneaux frères `sondage`. */
async function executeConfirmSingleWinner({ db, slots, winningEventId, userNamesMap = {} }) {
  const winner = slots.find((s) => s.id === winningEventId);
  if (!winner) {
    throw new HttpsError("not-found", "Créneau gagnant introuvable dans ce sondage.");
  }

  const inscriptions = buildSingleWinnerInscriptions(winner.data, userNamesMap);
  const preserved = {};
  PRESERVED_POLL_KEYS.forEach((key) => {
    if (winner.data[key] !== undefined) preserved[key] = winner.data[key];
  });

  const batch = db.batch();
  batch.update(winner.ref, {
    status: "confirme",
    isPoll: false,
    requiresValidation: false,
    inscriptions,
    updatedAt: FieldValue.serverTimestamp(),
    ...preserved
  });

  const deletedSiblingIds = [];
  slots.forEach((slot) => {
    if (slot.id !== winningEventId && slot.data.status === "sondage") {
      batch.delete(slot.ref);
      deletedSiblingIds.push(slot.id);
    }
  });

  await batch.commit();
  return { ok: true, action: "confirm_single_winner", winningEventId, deletedSiblingIds };
}

/** Action 2 : confirme un créneau d'atelier en entonnoir et met à jour les créneaux frères ouverts. */
async function executeConfirmPupitreFunnelSlot({ db, slots, assocSnap, payload, targetEventId }) {
  const pupitre = String(payload.pupitre || "").trim();
  const targetSlot = slots.find((s) => s.id === targetEventId);
  if (!targetSlot || !pupitre) {
    throw new HttpsError("invalid-argument", "Créneau cible ou pupitre manquant.");
  }

  const cleanPolicy = normalizeWorkshopPolicy(payload.otherPupitresPolicy);
  const existingAssigned = Array.isArray(targetSlot.data.pollAssignedPupitres) ? targetSlot.data.pollAssignedPupitres : [];
  const mergedAssigned = Array.isArray(payload.pollAssignedPupitres) && payload.pollAssignedPupitres.length > 0
    ? payload.pollAssignedPupitres
    : Array.from(new Set([...existingAssigned, pupitre]));
  const slotDateDebut = targetSlot.data.dateDebut || targetSlot.data.date || "";
  const baseTitre = String(targetSlot.data.titre || "Atelier").replace(/\s*—\s*.*$/, "").trim();
  const finalTitre = String(payload.titre || "").trim() || `${baseTitre} — ${mergedAssigned.join(" & ")}`;
  const allowLatecomers = Boolean(payload.allowLatecomers);
  const serverNow = FieldValue.serverTimestamp();

  const batch = db.batch();
  if (payload.saveAssociationPolicy !== false && payload.otherPupitresPolicy && assocSnap?.exists) {
    batch.update(assocSnap.ref, { workshopPollOtherPupitresPolicy: cleanPolicy });
  }
  batch.update(targetSlot.ref, {
    status: "confirme",
    isPoll: false,
    requiresValidation: false,
    titre: finalTitre,
    pollAssignedPupitres: mergedAssigned,
    inscriptions: Array.isArray(payload.inscriptions) ? payload.inscriptions : (targetSlot.data.inscriptions || []),
    allowLatecomersForAssignedPupitres: allowLatecomers,
    workshopPollOtherPupitresPolicy: cleanPolicy,
    updatedAt: serverNow,
    ...(allowLatecomers && slotDateDebut ? { dateLimiteInscription: slotDateDebut } : {})
  });

  const historyEntry = { pupitre, eventId: targetEventId, date: slotDateDebut, titre: finalTitre };
  slots.forEach((opt) => {
    if (opt.id === targetEventId || (opt.data.status && opt.data.status !== "sondage")) return;
    const curTargets = Array.isArray(opt.data.pollTargetPupitres)
      ? opt.data.pollTargetPupitres
      : (targetSlot.data.pollTargetPupitres || []);
    const prevHist = Array.isArray(opt.data.pollValidatedHistory) ? opt.data.pollValidatedHistory : [];
    batch.update(opt.ref, {
      pollTargetPupitres: curTargets.filter((p) => p !== pupitre),
      pollValidatedHistory: [...prevHist.filter((h) => h && h.pupitre !== pupitre), historyEntry],
      updatedAt: serverNow
    });
  });

  await batch.commit();
  return { ok: true, action: "confirm_pupitre_funnel_slot", targetEventId, finalTitre, mergedAssigned, policy: cleanPolicy };
}

/** Action 3 : confirme simultanément les créneaux attribués et supprime les créneaux sans pupitre. */
async function executeConfirmPupitreBatchDispatch({ db, slots, assocSnap, payload }) {
  const slotUpdates = Array.isArray(payload.slotUpdates) ? payload.slotUpdates : [];
  const updatesById = new Map(slotUpdates.filter((u) => u?.eventId).map((u) => [String(u.eventId), u]));
  const slotIdSet = new Set(slots.map((s) => s.id));
  for (const id of updatesById.keys()) {
    if (!slotIdSet.has(id)) {
      throw new HttpsError("permission-denied", "Créneau hors sondage ou hors association.");
    }
  }

  const cleanPolicy = normalizeWorkshopPolicy(payload.otherPupitresPolicy);
  const allowLatecomers = Boolean(payload.allowLatecomers);
  const serverNow = FieldValue.serverTimestamp();
  const batch = db.batch();
  if (payload.saveAssociationPolicy !== false && payload.otherPupitresPolicy && assocSnap?.exists) {
    batch.update(assocSnap.ref, { workshopPollOtherPupitresPolicy: cleanPolicy });
  }

  const confirmedEventIds = [];
  const deletedEventIds = [];
  slots.forEach((slot) => {
    if (slot.data.status && slot.data.status !== "sondage") return;
    const upd = updatesById.get(slot.id);
    if (!upd || !Array.isArray(upd.pollAssignedPupitres) || upd.pollAssignedPupitres.length === 0) {
      batch.delete(slot.ref);
      deletedEventIds.push(slot.id);
      return;
    }
    const slotDateDebut = slot.data.dateDebut || slot.data.date || "";
    batch.update(slot.ref, {
      titre: String(upd.titre || slot.data.titre || "Atelier").trim(),
      status: "confirme",
      isPoll: false,
      requiresValidation: false,
      pollAssignedPupitres: upd.pollAssignedPupitres,
      inscriptions: Array.isArray(upd.inscriptions) ? upd.inscriptions : [],
      allowLatecomersForAssignedPupitres: allowLatecomers,
      workshopPollOtherPupitresPolicy: cleanPolicy,
      updatedAt: serverNow,
      ...(allowLatecomers && slotDateDebut ? { dateLimiteInscription: slotDateDebut } : {})
    });
    confirmedEventIds.push(slot.id);
  });

  await batch.commit();
  return { ok: true, action: "confirm_pupitre_batch_dispatch", confirmedEventIds, deletedEventIds, policy: cleanPolicy };
}

module.exports = {
  buildSingleWinnerInscriptions,
  executeClaimFullPupitreQuorum,
  executeConfirmSingleWinner,
  executeConfirmPupitreFunnelSlot,
  executeConfirmPupitreBatchDispatch
};
