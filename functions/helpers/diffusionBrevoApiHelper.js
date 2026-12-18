/**
 * Primitives REST Brevo v3 pour le Pôle Diffusion :
 * validation d'ID de liste, auto-provisionnement des attributs de prospection,
 * construction de payload contact et création automatique de liste dans le compte Brevo du tenant.
 */

const { HttpsError } = require("firebase-functions/v2/https");

const DIFFUSION_BREVO_ATTRIBUTES = [
  "STRUCTURE", "CONTACT", "VILLE", "TYPE_STRUCTURE",
  "TELEPHONE", "DERNIER_CONTACT", "PROCHAINE_RELANCE", "GROUPE_ID"
];

/** Valide un entier strictement positif d'ID de liste Brevo. */
function parsePositiveListId(raw) {
  const clean = String(raw || "").trim();
  if (!/^\d+$/.test(clean)) return null;
  const num = Number(clean);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

/** Auto-provisionne dans Brevo les attributs Diffusion manquants (`type: "text"`). */
async function ensureBrevoDiffusionAttributes(apiKey, fetchFn = fetch) {
  const headers = { accept: "application/json", "content-type": "application/json", "api-key": apiKey };
  const listRes = await fetchFn("https://api.brevo.com/v3/contacts/attributes", { method: "GET", headers });
  const listData = await listRes.json().catch(() => ({}));
  const existingNames = new Set(
    (Array.isArray(listData?.attributes) ? listData.attributes : [])
      .map((attr) => String(attr?.name || "").trim().toUpperCase())
  );

  const created = [];
  for (const attrName of DIFFUSION_BREVO_ATTRIBUTES) {
    if (existingNames.has(attrName)) continue;
    const createRes = await fetchFn(
      `https://api.brevo.com/v3/contacts/attributes/normal/${encodeURIComponent(attrName)}`,
      { method: "POST", headers, body: JSON.stringify({ type: "text" }) }
    );
    if (createRes.ok || createRes.status === 201 || createRes.status === 204) {
      created.push(attrName);
    }
  }
  return created;
}

/** Construit le payload Brevo `/v3/contacts` d'une fiche organisateur Diffusion. */
function buildBrevoDiffusionPayload(contact = {}, groupId = "", listId) {
  return {
    email: String(contact.email || "").trim().toLowerCase(),
    updateEnabled: true,
    listIds: [listId],
    attributes: {
      STRUCTURE: String(contact.nom_structure || "").trim(),
      CONTACT: String(contact.nom_contact || "").trim(),
      VILLE: String(contact.ville || "").trim(),
      TYPE_STRUCTURE: String(contact.type || "Autre").trim(),
      TELEPHONE: String(contact.telephone || "").trim(),
      DERNIER_CONTACT: String(contact.date_dernier_contact || "").trim(),
      PROCHAINE_RELANCE: String(contact.date_prochaine_relance || "").trim(),
      GROUPE_ID: String(groupId || "").trim()
    }
  };
}

/** Crée automatiquement la liste `"${assocName} - Organisateurs Diffusion"` dans le compte Brevo de l'association. */
async function createDiffusionBrevoListInAccount({ db, groupId, apiKey, assocName, fetchFn = fetch }) {
  const headers = { accept: "application/json", "content-type": "application/json", "api-key": apiKey };
  const foldersRes = await fetchFn("https://api.brevo.com/v3/contacts/folders?limit=10", { method: "GET", headers });
  const foldersData = await foldersRes.json().catch(() => ({}));
  const firstFolderId = Array.isArray(foldersData?.folders) && foldersData.folders[0]?.id;
  if (!foldersRes.ok || !firstFolderId) {
    throw new HttpsError(
      "failed-precondition",
      foldersData?.message || "Impossible de récupérer un dossier de contacts dans votre compte Brevo."
    );
  }

  const listName = `${assocName} - Organisateurs Diffusion`;
  const createRes = await fetchFn("https://api.brevo.com/v3/contacts/lists", {
    method: "POST",
    headers,
    body: JSON.stringify({ name: listName, folderId: firstFolderId })
  });
  const createData = await createRes.json().catch(() => ({}));
  const newListId = parsePositiveListId(createData?.id);
  if (!createRes.ok || !newListId) {
    throw new HttpsError("internal", createData?.message || `Échec de création de la liste Brevo (HTTP ${createRes.status}).`);
  }

  const strId = String(newListId);
  await Promise.all([
    db.collection("associations").doc(groupId).set({ brevoDiffusionListId: strId }, { merge: true }),
    db.collection("associations").doc(groupId).collection("private_settings").doc("credentials").set({ brevoDiffusionListId: strId }, { merge: true })
  ]);
  return { success: true, listId: strId, listName };
}

module.exports = {
  DIFFUSION_BREVO_ATTRIBUTES,
  parsePositiveListId,
  ensureBrevoDiffusionAttributes,
  buildBrevoDiffusionPayload,
  createDiffusionBrevoListInAccount
};
