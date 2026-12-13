/**
 * Actions serveur Adhérent pour `manageLogisticsLutherie` (Lot 6.1-A) :
 * - `declare_member_movement` : déclaration de retour/transfert sur tout `inventory/{id}` du groupe.
 * - `report_member_damage` : signalement de casse sur `inventory` et/ou la vraie collection `inventory_parts`.
 * - `submit_member_workshop_step` : soumission d'une étape d'atelier en `en_attente_controle` (sans auto-validation).
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { canExecuteMemberMaterialAction } = require("./logisticsLutheriePolicyHelper");
const { loadGroupScopedDoc } = require("./logisticsLutherieSharedHelper");

const MEMBER_MATERIAL_ACTIONS = new Set([
  "declare_member_movement",
  "report_member_damage",
  "submit_member_workshop_step"
]);

/** Formate le nom d'affichage de l'appelant pour les traces métier. */
function formatCallerName(callerData) {
  const full = `${callerData?.prenom || ""} ${callerData?.nom || ""}`.trim();
  return full || callerData?.nom || callerData?.prenom || "Un adhérent";
}

/** Vérifie l'habilitation adhérent actif sur le `groupId` cible. */
function assertMemberActiveInGroup({ callerData, groupId }) {
  if (!canExecuteMemberMaterialAction({ callerData, targetGroupId: groupId })) {
    throw new HttpsError("permission-denied", "Action réservée aux membres actifs de cette association.");
  }
}

/** Exécute les 3 actions adhérent réparées du Lot 6.1-A. */
async function executeMemberMaterialAction({ db, action, payload, callerData, callerUid, isSystemAdmin }) {
  if (action === "declare_member_movement") {
    const { id, ref, groupId } = await loadGroupScopedDoc({
      db, collectionName: "inventory", docId: payload.instrumentId,
      callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "instrument"
    });
    assertMemberActiveInGroup({ callerData, groupId });
    const movementType = String(payload.movementType || "return_to_local").trim();
    if (!["return_to_local", "transfer"].includes(movementType)) {
      throw new HttpsError("invalid-argument", "Type de mouvement invalide.");
    }
    const toUserId = movementType === "transfer" ? String(payload.toUserId || "").trim() : null;
    if (movementType === "transfer" && !toUserId) {
      throw new HttpsError("invalid-argument", "Membre destinataire requis pour un transfert.");
    }
    const pendingMovement = {
      type: movementType,
      fromUserId: callerUid,
      toUserId,
      date: new Date().toISOString(),
      note: String(payload.note || "").trim(),
      status: "pending"
    };
    await ref.update({ pendingMovement });
    return { ok: true, action, instrumentId: id, pendingMovement };
  }

  if (action === "report_member_damage") {
    const targetType = String(payload.targetType || "instrument").trim();
    if (!["instrument", "part"].includes(targetType)) {
      throw new HttpsError("invalid-argument", "Type de cible invalide (instrument ou part).");
    }
    const description = String(payload.description || "").trim();
    const reporterName = formatCallerName(callerData);
    let resolvedGroupId = "";
    let reportedPartName = String(payload.partLabel || "").trim() || "l'instrument entier";
    let updatedPartId = null;
    let updatedInstrumentId = null;
    let instrumentName = "";

    if (targetType === "part") {
      const partDoc = await loadGroupScopedDoc({
        db, collectionName: "inventory_parts", docId: payload.partId,
        callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "pièce détachée"
      });
      assertMemberActiveInGroup({ callerData, groupId: partDoc.groupId });
      resolvedGroupId = partDoc.groupId;
      reportedPartName = partDoc.data.nom ? `la pièce "${partDoc.data.nom}"` : reportedPartName;
      const partNotes = (partDoc.data.notes ? `${partDoc.data.notes}\n` : "") +
        `[Casse signalée par ${reporterName}] ${description}`;
      await partDoc.ref.update({ status: "À réparer", etat: "À réparer", notes: partNotes });
      updatedPartId = partDoc.id;
    }

    if (targetType === "instrument" || payload.instrumentId) {
      const instDoc = await loadGroupScopedDoc({
        db, collectionName: "inventory", docId: payload.instrumentId,
        callerData, payloadGroupId: resolvedGroupId || payload.groupId, isSystemAdmin, label: "instrument"
      });
      assertMemberActiveInGroup({ callerData, groupId: instDoc.groupId });
      resolvedGroupId = resolvedGroupId || instDoc.groupId;
      instrumentName = instDoc.data.nom || "Instrument";
      const instNotes = (instDoc.data.notes ? `${instDoc.data.notes}\n` : "") +
        `[Casse signalée par ${reporterName} - ${reportedPartName}] ${description}`;
      await instDoc.ref.update({ etat: "À réparer", notes: instNotes });
      updatedInstrumentId = instDoc.id;
    }

    if (payload.enqueueNotification !== false && resolvedGroupId) {
      await db.collection("notifications_queue").add({
        groupId: resolvedGroupId,
        type: "repair_needed",
        title: "Signalement de casse",
        body: `${reporterName} a signalé une casse sur ${reportedPartName}${instrumentName ? ` de l'instrument "${instrumentName}"` : ""}.`,
        link: "/app/logistics?tab=inventaire",
        createdAt: FieldValue.serverTimestamp(),
        targetRoles: ["mestre", "admin", "logisticien"]
      });
    }
    return { ok: true, action, targetType, partId: updatedPartId, instrumentId: updatedInstrumentId };
  }

  // submit_member_workshop_step : passage strict en `en_attente_controle` (sans auto-validation)
  const partDoc = await loadGroupScopedDoc({
    db, collectionName: "inventory_parts", docId: payload.partId,
    callerData, payloadGroupId: payload.groupId, isSystemAdmin, label: "pièce détachée"
  });
  assertMemberActiveInGroup({ callerData, groupId: partDoc.groupId });
  const nowIso = new Date().toISOString();
  const partUpdates = {
    statutEtape: "en_attente_controle",
    submittedBy: callerUid,
    submittedAt: nowIso
  };
  const submissionNote = String(payload.note || "").trim();
  if (submissionNote) {
    partUpdates.notesAtelier = (partDoc.data.notesAtelier ? `${partDoc.data.notesAtelier}\n` : "") +
      `[Soumission par ${formatCallerName(callerData)}] ${submissionNote}`;
  }

  const batch = db.batch();
  batch.update(partDoc.ref, partUpdates);

  if (payload.projectId && payload.slotId) {
    const projDoc = await loadGroupScopedDoc({
      db, collectionName: "inventory_projects", docId: payload.projectId,
      callerData, payloadGroupId: partDoc.groupId, isSystemAdmin, label: "projet d'atelier"
    });
    const slotKey = String(payload.slotId).trim();
    const currentSlots = projDoc.data.slotsWorkflow && typeof projDoc.data.slotsWorkflow === "object"
      ? projDoc.data.slotsWorkflow
      : {};
    batch.update(projDoc.ref, {
      slotsWorkflow: {
        ...currentSlots,
        [slotKey]: { ...(currentSlots[slotKey] || {}), statutEtape: "en_attente_controle" }
      },
      updatedAt: FieldValue.serverTimestamp()
    });
  }

  await batch.commit();
  return { ok: true, action, partId: partDoc.id, statutEtape: "en_attente_controle" };
}

module.exports = {
  MEMBER_MATERIAL_ACTIONS,
  executeMemberMaterialAction
};
