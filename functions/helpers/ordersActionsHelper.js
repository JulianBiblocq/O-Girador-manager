/**
 * Actions serveur des Commandes Groupées (`campaigns`, `campaignRequests`, `transactions`)
 * pour `manageLogisticsLutherie`, incluant l'encaissement transactionnel idempotent `mark_order_paid`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");
const {
  normalizeGroupId,
  canAccessLogistics,
  canAccessTreasuryForOrderPayment
} = require("./logisticsLutheriePolicyHelper");
const {
  assertDocId,
  assertTenantGroupMatch,
  loadAssociationContext,
  loadGroupScopedDoc,
  sanitizeMutableObject,
  applyLutherieSupplyDeltas
} = require("./logisticsLutherieSharedHelper");

const ORDERS_ACTIONS = new Set([
  "create_campaign",
  "update_campaign",
  "close_campaign",
  "delete_campaign",
  "update_campaign_request",
  "batch_validate_campaign_requests",
  "delete_campaign_request",
  "confirm_order_restock",
  "notify_order_payment",
  "mark_order_paid"
]);

/** Arrondit proprement un montant en euros au centime près. */
function roundEuros(raw) {
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 0;
}

/** Nettoie un segment d'ID déterministe (aligné sur `treasuryPaymentsAtomic.js`). */
function sanitizeDocSegment(raw) {
  return String(raw || "").replace(/[^a-zA-Z0-9_-]/g, "_");
}

/** Charge le contexte association et exige l'accès Commandes/Logistique (ou Trésorerie si autorisé). */
async function requireOrdersAccess({ db, groupId, callerData, allowTreasury = false }) {
  const { assocData } = await loadAssociationContext(db, groupId);
  const okOrders = canAccessLogistics({ callerData, assocData, targetGroupId: groupId, tabId: "orders" });
  const okTreasury = allowTreasury && canAccessTreasuryForOrderPayment({ callerData, assocData, targetGroupId: groupId });
  if (!okOrders && !okTreasury) {
    throw new HttpsError("permission-denied", "Droits Commandes/Logistique insuffisants.");
  }
}

/** Exécute l'encaissement atomique d'une ligne de commande (`campaignRequests` + `transactions`). */
async function executeMarkOrderPaid({ db, payload, callerData, isSystemAdmin }) {
  const reqDoc = await loadGroupScopedDoc({
    db, collectionName: "campaignRequests", docId: payload.requestId,
    callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "demande de commande"
  });
  await requireOrdersAccess({ db, groupId: reqDoc.groupId, callerData, allowTreasury: true });
  const cleanAmount = roundEuros(payload.amountEur ?? reqDoc.data.montantFacture);
  if (cleanAmount <= 0) throw new HttpsError("invalid-argument", "Montant d'encaissement invalide.");

  const txId = `order_req_${sanitizeDocSegment(reqDoc.id)}`;
  const now = new Date();
  const nowIso = now.toISOString();
  let alreadyPaid = false;

  await db.runTransaction(async (transaction) => {
    const txRef = db.collection("transactions").doc(txId);
    const [freshReqSnap, txSnap] = await Promise.all([transaction.get(reqDoc.ref), transaction.get(txRef)]);
    if (!freshReqSnap.exists) throw new HttpsError("not-found", "Demande de commande introuvable.");
    const current = freshReqSnap.data() || {};
    if (normalizeGroupId(current.groupId) !== normalizeGroupId(reqDoc.groupId)) {
      throw new HttpsError("permission-denied", "Conflit d'association sur la demande de commande.");
    }
    if (current.statutPaiement === "paye" || current.paidTransactionId || txSnap.exists) {
      alreadyPaid = true;
      return;
    }
    transaction.update(reqDoc.ref, {
      montantFacture: cleanAmount,
      statutPaiement: "paye",
      datePaiement: nowIso,
      paidTransactionId: txId
    });
    transaction.set(txRef, {
      groupId: current.groupId || reqDoc.groupId,
      date: Timestamp.fromDate(now),
      type: "recette",
      categorie: "Commandes groupées",
      libelle: `Règlement commande ${current.article || payload.article || "Matériel"} - ${current.userName || payload.userName || "Membre"}`,
      montant: cleanAmount,
      requestId: reqDoc.id,
      campaignId: current.campaignId || payload.campaignId || null,
      source: "campaign_order",
      createdAt: FieldValue.serverTimestamp()
    });
  });

  return { ok: true, action: "mark_order_paid", alreadyPaid, transactionId: txId, amountEur: cleanAmount, nowIso };
}

/** Exécute les actions serveur liées aux campagnes et demandes de commandes groupées. */
async function executeOrdersAction({ db, action, payload, callerData, isSystemAdmin }) {
  if (action === "mark_order_paid") {
    return executeMarkOrderPaid({ db, payload, callerData, isSystemAdmin });
  }
  if (action === "create_campaign") {
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || payload.campaignData?.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    await requireOrdersAccess({ db, groupId: rawGroupId, callerData });
    const cleanData = sanitizeMutableObject(payload.campaignData);
    const createdRef = await db.collection("campaigns").add({
      ...cleanData, groupId: rawGroupId, status: cleanData.status || "open",
      articles: Array.isArray(cleanData.articles) ? cleanData.articles : [],
      dateCreation: cleanData.dateCreation || new Date().toISOString()
    });
    return { ok: true, action, id: createdRef.id };
  }
  if (action === "update_campaign" || action === "close_campaign" || action === "delete_campaign") {
    const camp = await loadGroupScopedDoc({
      db, collectionName: "campaigns", docId: payload.campaignId,
      callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "campagne"
    });
    await requireOrdersAccess({ db, groupId: camp.groupId, callerData });
    if (action === "delete_campaign") {
      const reqSnap = await db.collection("campaignRequests").where("groupId", "==", camp.groupId).where("campaignId", "==", camp.id).get();
      const batch = db.batch();
      reqSnap.forEach((d) => batch.delete(d.ref));
      batch.delete(camp.ref);
      await batch.commit();
      return { ok: true, action, deletedId: camp.id };
    }
    await camp.ref.update(action === "close_campaign" ? { status: "closed" } : sanitizeMutableObject(payload.updates));
    return { ok: true, action, id: camp.id };
  }
  if (action === "batch_validate_campaign_requests") {
    const rawGroupId = assertTenantGroupMatch({
      callerData, targetGroupId: payload.groupId || callerData.groupId,
      payloadGroupId: payload.groupId, isSystemAdmin
    });
    await requireOrdersAccess({ db, groupId: rawGroupId, callerData });
    const ids = Array.isArray(payload.requestIds) ? payload.requestIds : [];
    const batch = db.batch();
    for (const rawId of ids) {
      const reqRef = db.collection("campaignRequests").doc(assertDocId(rawId, "demande de commande"));
      const snap = await reqRef.get();
      if (!snap.exists || normalizeGroupId(snap.data()?.groupId) !== normalizeGroupId(rawGroupId)) {
        throw new HttpsError("permission-denied", "Demande de commande hors association autorisée.");
      }
      batch.update(reqRef, { status: "validated" });
    }
    await batch.commit();
    return { ok: true, action, count: ids.length };
  }

  const reqDoc = await loadGroupScopedDoc({
    db, collectionName: "campaignRequests", docId: payload.requestId,
    callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "demande de commande"
  });
  await requireOrdersAccess({ db, groupId: reqDoc.groupId, callerData });
  if (action === "delete_campaign_request") {
    await reqDoc.ref.delete();
    return { ok: true, action, deletedId: reqDoc.id };
  }
  if (action === "confirm_order_restock") {
    await applyLutherieSupplyDeltas({
      db, deltas: [{ supplyId: payload.supplyId, delta: Number(payload.amount) || 1 }], rawGroupId: reqDoc.groupId
    });
    await reqDoc.ref.update({ status: "recu" });
    return { ok: true, action, id: reqDoc.id };
  }
  if (action === "notify_order_payment") {
    const cleanAmount = roundEuros(payload.montantFacture);
    if (cleanAmount <= 0) throw new HttpsError("invalid-argument", "Montant facturé invalide.");
    const nowIso = payload.notifiedAt || new Date().toISOString();
    await reqDoc.ref.update({ montantFacture: cleanAmount, statutPaiement: "en_attente", notifiedAt: nowIso });
    return { ok: true, action, id: reqDoc.id, notifiedAt: nowIso };
  }
  await reqDoc.ref.update(sanitizeMutableObject(payload.updates));
  return { ok: true, action, id: reqDoc.id };
}

module.exports = { ORDERS_ACTIONS, executeOrdersAction };
