/**
 * Helper serveur pour la synchronisation des livrets `[Album]` du Varal Photos
 * (`PhotosPrestations`) et la persistance du nombre réel de médias Framaspace.
 */

const PHOTOS_CATEGORY_ID = "PhotosPrestations";

/**
 * Construit le payload Firestore d'un livret `[Album]` en séparant strictement
 * la vraie date de mise en ligne (`publishedAt` / `dateAjout`) de la date de l'événement (`eventDate`).
 */
function buildVaralAlbumDocPayload({
  groupId,
  eventId,
  eventData = {},
  fileUrl,
  existingDoc = null,
  nowIso = new Date().toISOString()
}) {
  const eventTitle = eventData.titre || eventData.nom || "Événement";
  const eventDate = eventData.dateDebut || eventData.date || "";
  const publishedAt = existingDoc?.publishedAt || nowIso;
  const parsedEventDate = eventDate ? new Date(eventDate) : null;
  const dateFormatted = parsedEventDate && !Number.isNaN(parsedEventDate.getTime())
    ? parsedEventDate.toLocaleDateString("fr-FR")
    : "";

  const payload = {
    groupId,
    eventId,
    titre: `[Album] ${eventTitle}`,
    fileUrl,
    categorie: PHOTOS_CATEGORY_ID,
    categoryId: PHOTOS_CATEGORY_ID,
    type: "dossier_externe",
    publishedAt,
    dateAjout: publishedAt,
    eventDate,
    manuallyPublishedOnVaral: true,
    description: dateFormatted
      ? `Album photos officiel de l'événement "${eventTitle}" du ${dateFormatted}.`
      : `Album photos officiel de l'événement "${eventTitle}".`
  };

  if (existingDoc && typeof existingDoc.mediaCount === "number") {
    payload.mediaCount = existingDoc.mediaCount;
  }
  return payload;
}

/**
 * Synchronise le livret `[Album]` d'un événement dans `documents` :
 * - Ne crée jamais de livret tant que `eventData.publierSurVaral !== true`.
 * - Retire les livrets existants si `eventData.publierSurVaral === false`.
 * - Crée ou met à jour le livret quand `eventData.publierSurVaral === true` et qu'une URL est fournie.
 */
async function syncEventVaralAlbumDoc({ db, groupId, eventId, eventData = {}, albumUrl = "", nowIso }) {
  if (!db || !groupId || !eventId) return { action: "skipped" };

  const docsRef = db.collection("documents");
  const existingSnap = await docsRef
    .where("groupId", "==", groupId)
    .where("eventId", "==", eventId)
    .where("categoryId", "==", PHOTOS_CATEGORY_ID)
    .get();

  if (eventData.publierSurVaral !== true) {
    if (eventData.publierSurVaral === false && !existingSnap.empty) {
      for (const docSnap of existingSnap.docs) {
        await docSnap.ref.delete();
      }
      return { action: "deleted", deletedCount: existingSnap.docs.length };
    }
    return { action: "skipped" };
  }

  const cleanUrl = String(albumUrl || eventData.albumPhotosUrl || "").trim();
  if (!cleanUrl) return { action: "skipped" };

  const existingDoc = !existingSnap.empty ? existingSnap.docs[0].data() : null;
  const payload = buildVaralAlbumDocPayload({
    groupId,
    eventId,
    eventData,
    fileUrl: cleanUrl,
    existingDoc,
    nowIso
  });

  if (!existingSnap.empty) {
    await existingSnap.docs[0].ref.update(payload);
    return { action: "updated", id: existingSnap.docs[0].id };
  }

  const created = await docsRef.add(payload);
  return { action: "created", id: created.id };
}

/**
 * Persiste en best-effort (non bloquant) le nombre réel de fichiers d'un partage Framaspace
 * sur le document Varal correspondant dans `documents`.
 */
async function persistFramaspaceAlbumMediaCount({
  db,
  groupId = null,
  docId = null,
  eventId = null,
  shareUrl = "",
  mediaCount
}) {
  if (!db || typeof mediaCount !== "number" || !Number.isFinite(mediaCount) || mediaCount < 0) {
    return 0;
  }

  const updatePayload = {
    mediaCount,
    mediaCountUpdatedAt: new Date().toISOString()
  };

  try {
    const cleanGroupId = typeof groupId === "string" && groupId.trim() ? groupId.trim() : null;
    const cleanDocId = typeof docId === "string" && docId.trim() ? docId.trim() : null;
    const cleanShareUrl = typeof shareUrl === "string" && shareUrl.trim() ? shareUrl.trim() : "";

    if (cleanDocId && !cleanDocId.includes("/")) {
      const ref = db.collection("documents").doc(cleanDocId);
      const snap = await ref.get();
      if (snap.exists) {
        const data = snap.data() || {};
        if (!cleanGroupId || data.groupId === cleanGroupId) {
          await ref.update(updatePayload);
          return 1;
        }
      }
    }

    const docsRef = db.collection("documents");
    let targetDocs = [];

    if (cleanShareUrl) {
      let queryRef = docsRef.where("fileUrl", "==", cleanShareUrl);
      if (cleanGroupId) queryRef = queryRef.where("groupId", "==", cleanGroupId);
      const byUrlSnap = await queryRef.get();
      if (!byUrlSnap.empty) targetDocs = byUrlSnap.docs;
    }

    if (targetDocs.length === 0 && cleanGroupId && eventId) {
      const byEventSnap = await docsRef
        .where("groupId", "==", cleanGroupId)
        .where("eventId", "==", eventId)
        .where("categoryId", "==", PHOTOS_CATEGORY_ID)
        .get();
      if (!byEventSnap.empty) targetDocs = byEventSnap.docs;
    }

    for (const d of targetDocs) {
      await d.ref.update(updatePayload);
    }
    return targetDocs.length;
  } catch (err) {
    console.warn("persistFramaspaceAlbumMediaCount - Échec non bloquant :", err.message);
    return 0;
  }
}

module.exports = {
  PHOTOS_CATEGORY_ID,
  buildVaralAlbumDocPayload,
  syncEventVaralAlbumDoc,
  persistFramaspaceAlbumMediaCount
};
