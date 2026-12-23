/**
 * Helper serveur Lutherie pour la publication communautaire des fiches `/documents`
 * (`categoryId: 'TutosFabrication'`, `type: 'fabrication'`) sur le même contrat
 * d'attribution et de prime Points d'Axé (`+25 contributionPoints`) que `/instrument_models`.
 */

const { HttpsError } = require("firebase-functions/v2/https");
const { FieldValue } = require("firebase-admin/firestore");
const { canAccessLutherie } = require("./logisticsLutheriePolicyHelper");
const { loadAssociationContext, loadGroupScopedDoc } = require("./logisticsLutherieSharedHelper");

const LUTHERIE_DOC_COMMUNITY_ACTIONS = new Set(["toggle_lutherie_doc_public"]);

const PRIVATE_STOCK_FORBIDDEN_KEYS = Object.freeze([
  "quantiteStock",
  "seuilCritique",
  "fournisseur",
  "prixAchat",
  "coutInterne",
  "budgetInterne",
  "localStockage",
  "numeroSerie",
  "assignedTo",
  "pendingMovement",
  "mouvements",
  "caution",
  "coutAchatUnitaire",
  "stockInterne"
]);

const ALLOWED_PUBLIC_DOC_KEYS = Object.freeze([
  "titre",
  "instrumentConcerne",
  "thematiqueFabrication",
  "domaine",
  "materielRequis",
  "outilsNecessaires",
  "contenuFabrication",
  "etapesFabrication",
  "notesLexique",
  "visuelAnimeUrl",
  "patronUrl",
  "difficulte",
  "temps",
  "anecdote",
  "universeId",
  "categoryId",
  "type"
]);

/** Vérifie qu'un document `/documents` est une fiche de lutherie publiable (hors CR et costumerie). */
function isPublishableLutherieDocument(docData) {
  if (!docData || typeof docData !== "object") return false;
  const typeVal = String(docData.type || docData.typeDoc || "").toLowerCase();
  const catVal = String(docData.categorie || "").toLowerCase();
  const domVal = String(docData.domaine || docData.domain || "").toLowerCase();
  const themeVal = String(docData.theme || docData.themeCulture || "").toLowerCase();
  if (typeVal === "report" || catVal === "comptesrendus") return false;
  if (domVal === "costumerie" || themeVal === "couture" || typeVal === "patron_costume") return false;
  return (
    docData.categoryId === "TutosFabrication" ||
    docData.categorie === "TutosFabrication" ||
    docData.categorie === "Tutos Fabrication" ||
    typeVal === "fabrication"
  );
}

/** Ne conserve que les champs pédagogiques autorisés d'une fiche de lutherie publique. */
function sanitizePublicLutherieDocData(docData) {
  const safe = {};
  if (!docData || typeof docData !== "object") return safe;
  for (const key of ALLOWED_PUBLIC_DOC_KEYS) {
    if (docData[key] !== undefined) safe[key] = docData[key];
  }
  return safe;
}

/** Calcule les champs de mise à jour communautaire alignés sur `toggle_model_public`. */
function buildPublicLutherieDocUpdate({ docData = {}, groupId, assocData = {}, callerUid = null }) {
  const authorName = assocData.name || assocData.nom || "Association";
  const authorUid = callerUid || docData.authorUid || null;
  const tier = docData.tier || "lutherie";
  const forbiddenKeysToStrip = PRIVATE_STOCK_FORBIDDEN_KEYS.filter((key) =>
    Object.prototype.hasOwnProperty.call(docData, key)
  );
  const nextPublic = docData.isPublic !== true;
  const publicationStatus = nextPublic ? "published" : "draft";
  const sanitizedPublicData = nextPublic ? sanitizePublicLutherieDocData(docData) : null;
  let rewardAwarded = false;
  const updates = { isPublic: nextPublic, publicationStatus, tier };
  if (nextPublic) {
    updates.authorGroupId = groupId;
    updates.authorName = authorName;
    updates.authorUid = authorUid;
    if (!docData.rewardClaimed) {
      updates.rewardClaimed = true;
      rewardAwarded = true;
    }
  }
  return {
    nextPublic,
    publicationStatus,
    rewardAwarded,
    forbiddenKeysToStrip,
    sanitizedPublicData,
    updates
  };
}

/** Exécute la bascule communautaire d'une fiche `/documents` `TutosFabrication`. */
async function executeLutherieDocCommunityAction({ db, action, payload, callerData, callerUid, isSystemAdmin }) {
  const docRec = await loadGroupScopedDoc({
    db,
    collectionName: "documents",
    docId: payload.docId,
    callerData,
    payloadGroupId: payload.groupId,
    isSystemAdmin,
    label: "fiche de lutherie"
  });
  const { assocRef, assocSnap, assocData } = await loadAssociationContext(db, docRec.groupId);
  if (!canAccessLutherie({ callerData, assocData, targetGroupId: docRec.groupId, tabId: "varal-lutherie" })) {
    throw new HttpsError("permission-denied", "Droits Lutherie insuffisants pour partager cette fiche.");
  }
  if (!isPublishableLutherieDocument(docRec.data)) {
    throw new HttpsError("failed-precondition", "Seules les fiches Lutherie (TutosFabrication) peuvent être partagées.");
  }

  const plan = buildPublicLutherieDocUpdate({
    docData: docRec.data,
    groupId: docRec.groupId,
    assocData,
    callerUid
  });
  const patch = {
    ...(plan.sanitizedPublicData || {}),
    ...plan.updates,
    updatedAt: FieldValue.serverTimestamp()
  };
  for (const key of plan.forbiddenKeysToStrip) {
    patch[key] = FieldValue.delete();
  }

  const batch = db.batch();
  batch.update(docRec.ref, patch);
  if (plan.rewardAwarded) {
    if (assocSnap.exists) batch.update(assocRef, { contributionPoints: FieldValue.increment(25) });
    else batch.set(assocRef, { contributionPoints: FieldValue.increment(25) }, { merge: true });
  }
  await batch.commit();

  return {
    ok: true,
    action,
    id: docRec.id,
    isPublic: plan.nextPublic,
    publicationStatus: plan.publicationStatus,
    rewardAwarded: plan.rewardAwarded
  };
}

module.exports = {
  LUTHERIE_DOC_COMMUNITY_ACTIONS,
  PRIVATE_STOCK_FORBIDDEN_KEYS,
  isPublishableLutherieDocument,
  sanitizePublicLutherieDocData,
  buildPublicLutherieDocUpdate,
  executeLutherieDocCommunityAction
};
