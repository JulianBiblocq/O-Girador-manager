/**
 * Réconciliation automatique différée des paiements HelloAsso (`pending_payments`)
 * lors de la création d'un document `users/{userId}` (trigger `onUserCreate`).
 * Supporte les clés scopées `${groupId}__${email}`, legacy `${email}` et repli `payerEmail`,
 * y compris lorsque le compte Firebase Auth a été pré-créé côté serveur.
 */

const { FieldValue } = require("firebase-admin/firestore");
const {
  findPendingPaymentForUser,
  isMemberArchivedServer
} = require("./helloAssoSecurityHelper");

/**
 * Construit le patch Firestore à appliquer sur `users/{userId}` depuis un paiement en attente.
 * Active automatiquement le profil si celui-ci a été créé en attente (`isNew` / `pending`)
 * faute de lecture directe côté client sur `${groupId}__${email}`.
 *
 * @param {Object} userData Données initiales du document `users/{userId}`
 * @param {Object} pendingData Données du document `pending_payments` concordant
 * @param {Object} [options] Options de timestamp injectable pour tests
 * @returns {Object} Patch de mise à jour `users/{userId}`
 */
function buildPendingPaymentUserUpdates(userData, pendingData, { nowIso = new Date().toISOString(), serverTimestampValue = FieldValue.serverTimestamp() } = {}) {
  const updates = {
    paymentStatus: "paid",
    cotisationAjour: true,
    cotisation: {
      aJour: true,
      statut: "a_jour",
      formule: pendingData.formule || "Adhésion Standard",
      options: Array.isArray(pendingData.options) ? pendingData.options : [],
      montantTotal: pendingData.amountEuros || 0,
      modeReglement: "helloasso",
      derniereSynchro: nowIso
    },
    helloAssoLastPayment: {
      date: pendingData.paymentDate || nowIso,
      amount: pendingData.amountEuros || 0,
      orderId: pendingData.orderId || null,
      formule: pendingData.formule || "Adhésion Standard",
      eventType: pendingData.eventType || "Order",
      updatedAt: serverTimestampValue
    }
  };

  updates.adhesionBase = pendingData.adhesionBase !== undefined ? pendingData.adhesionBase : true;

  if (pendingData.pratiqueDanse) {
    updates.pratiqueDanse = true;
  }
  if (pendingData.pratiquePercussion && userData.pratiquePercussion === undefined) {
    updates.pratiquePercussion = true;
  }
  if (Array.isArray(pendingData.selectedOptions) && pendingData.selectedOptions.length > 0) {
    const currentSelected = Array.isArray(userData.selectedOptions) ? userData.selectedOptions : [];
    updates.selectedOptions = Array.from(new Set([...currentSelected, ...pendingData.selectedOptions]));
  }
  if (!String(userData.groupId || "").trim() && String(pendingData.groupId || "").trim()) {
    updates.groupId = String(pendingData.groupId).trim();
  }

  // Débloquer automatiquement les comptes créés en sas `pending` via Onboarding alors que le paiement
  // HelloAsso `${groupId}__${email}` est déjà encaissé et vérifié côté serveur.
  const isPendingValidation =
    userData.isNew === true ||
    userData.status === "pending" ||
    userData.statutActuel === "pending";
  if (isPendingValidation && !isMemberArchivedServer(userData)) {
    updates.isNew = false;
    updates.status = "active";
    updates.statutActuel = "active";
  }

  return updates;
}

/**
 * Exécute la réconciliation d'un nouveau document `users/{userId}` avec `pending_payments`.
 *
 * @param {Object} params Dépendances et données du nouvel utilisateur
 * @returns {Promise<{reconciled: boolean, pendingDocId?: string}>}
 */
async function reconcilePendingPaymentOnUserCreate({ db, userId, userData }) {
  const rawEmail = userData?.email;
  if (!rawEmail || typeof rawEmail !== "string") {
    return { reconciled: false };
  }

  const cleanEmail = rawEmail.trim().toLowerCase();
  const hasGroupId = Boolean(String(userData?.groupId || "").trim());

  const pendingMatch = await findPendingPaymentForUser(db, {
    groupId: userData?.groupId,
    email: cleanEmail,
    ignoreReconciled: true,
    allowAnyGroupFallback: !hasGroupId
  });
  if (!pendingMatch) {
    return { reconciled: false };
  }

  const pendingDocRef = pendingMatch.ref;
  const pendingData = pendingMatch.data;
  if (pendingData.reconciled === true || pendingData.manualReconciliationRequired === true) {
    return { reconciled: false };
  }

  const updates = buildPendingPaymentUserUpdates(userData, pendingData);
  await db.collection("users").doc(userId).update(updates);

  await pendingDocRef.update({
    reconciled: true,
    reconciledUserId: userId,
    reconciledAt: FieldValue.serverTimestamp()
  });

  console.log(
    `onUserCreate - Adhérent ${userId} (${cleanEmail}) réconcilié automatiquement depuis pending_payments (${pendingDocRef.id || "ok"}).`
  );
  return { reconciled: true, pendingDocId: pendingDocRef.id || null };
}

module.exports = {
  buildPendingPaymentUserUpdates,
  reconcilePendingPaymentOnUserCreate
};
