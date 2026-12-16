/**
 * Cloud Function callable `manageTrombinoscopePhoto` (codebase `default`).
 * Gère l'upload sécurisé vers Firebase Storage avec URL permanente (`getDownloadURL`),
 * la purge automatique des anciens portraits sous `avatars/{targetUid}/`,
 * les verrous RGPD `noTrombiPhoto` et la notification interne au membre ou parent.
 */

const crypto = require("crypto");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getStorage, getDownloadURL } = require("firebase-admin/storage");
const {
  resolveCanonicalAssociation,
  parseAndValidateImageBase64,
  resolveActorContext,
  assertPhotoActionAuthorized
} = require("./trombinoscopePhotoAuthHelper");

/** Supprime tous les anciens fichiers dans `avatars/{targetUid}/` hors `keepPath`. */
async function purgeOldAvatarFiles(bucket, targetUid, keepPath = null) {
  const prefix = `avatars/${targetUid}/`;
  const [files] = await bucket.getFiles({ prefix });
  const toDelete = (Array.isArray(files) ? files : []).filter((f) => f && f.name !== keepPath);
  if (toDelete.length > 0) {
    await Promise.allSettled(toDelete.map((f) => f.delete({ ignoreNotFound: true })));
  }
}

/**
 * Envoie une notification interne bienveillante au membre (ou au parent d'un enfant rattaché)
 * lorsqu'un portrait est ajouté par un tiers (`!isOwnerOrParent`).
 */
async function notifyMemberOfTrombiPhoto({ db, callerUid, callerData, targetUid, targetData, groupId }) {
  const isChild = targetData?.isDependent === true && Boolean(targetData?.managedBy);
  const recipientUid = isChild ? String(targetData.managedBy).trim() : targetUid;
  if (!recipientUid || recipientUid === callerUid) return null;

  const actorName = `${callerData?.prenom || ""} ${callerData?.nom || ""}`.trim() || "Un photographe du groupe";
  const childName = String(targetData?.prenom || "votre enfant").trim();
  const titre = "📸 Portrait ajouté au trombinoscope";
  const message = isChild
    ? `${actorName} a ajouté le portrait de ${childName} au trombinoscope du groupe. Vous pouvez le retirer ou activer « Rester sans photo » en un clic.`
    : `${actorName} a ajouté votre portrait au trombinoscope du groupe. Vous pouvez le retirer ou activer « Rester sans photo » en un clic.`;

  const docRef = await db.collection("users").doc(recipientUid).collection("in_app_notifications").add({
    groupId: groupId || null,
    type: "system",
    titre,
    title: titre,
    message,
    targetUrl: "/app?tab=trombinoscope",
    link: "/app?tab=trombinoscope",
    icon: "📸",
    read: false,
    isRead: false,
    dateCreation: new Date().toISOString(),
    createdAt: FieldValue.serverTimestamp()
  });
  return docRef?.id || null;
}

async function applyPhotoUpload({ db, bucket, getFileDownloadUrl, request, callerUid, callerData, targetUid, targetData, actorCtx }) {
  const { contentType, buffer } = parseAndValidateImageBase64(request.data.imageBase64);
  const filePath = `avatars/${targetUid}/profile_pic_${Date.now()}.jpg`;
  const fileRef = bucket.file(filePath);
  const actorName = `${callerData.prenom || ""} ${callerData.nom || ""}`.trim() || "Membre";

  await fileRef.save(buffer, {
    resumable: false,
    metadata: {
      contentType,
      cacheControl: "public, max-age=31536000",
      metadata: { firebaseStorageDownloadTokens: crypto.randomUUID() }
    }
  });
  const downloadURL = await getFileDownloadUrl(fileRef);
  await purgeOldAvatarFiles(bucket, targetUid, filePath);

  await db.collection("users").doc(targetUid).update({
    photoURL: downloadURL,
    photoUpdatedAt: FieldValue.serverTimestamp(),
    photoUpdatedByUid: callerUid,
    photoUpdatedByName: actorName,
    noTrombiPhoto: false,
    noTrombiPhotoBy: null,
    noTrombiPhotoSetByUid: null
  });

  if (!actorCtx.isOwnerOrParent) {
    await notifyMemberOfTrombiPhoto({
      db,
      callerUid,
      callerData,
      targetUid,
      targetData,
      groupId: targetData.groupId || callerData.groupId
    });
  }
  return { ok: true, action: "uploadPhoto", targetUid, photoURL: downloadURL };
}

/** Exécuteur principal de `manageTrombinoscopePhoto` (dépendances injectables en test). */
async function handleManageTrombinoscopePhoto({ db, bucket, getFileDownloadUrl = getDownloadURL, request }) {
  const callerUid = request?.auth?.uid;
  if (!callerUid) throw new HttpsError("unauthenticated", "Authentification requise.");

  const payload = request?.data && typeof request.data === "object" ? request.data : {};
  const action = String(payload.action || "").trim();
  const targetUid = String(payload.targetUid || "").trim();
  if (!action || !targetUid) {
    throw new HttpsError("invalid-argument", "Les paramètres action et targetUid sont requis.");
  }

  const [callerSnap, targetSnap] = await Promise.all([
    db.collection("users").doc(callerUid).get(),
    db.collection("users").doc(targetUid).get()
  ]);
  if (!callerSnap.exists) throw new HttpsError("permission-denied", "Profil appelant introuvable.");
  if (!targetSnap.exists) throw new HttpsError("not-found", "Membre cible introuvable.");

  const callerData = callerSnap.data() || {};
  const targetData = targetSnap.data() || {};
  const { assocData } = await resolveCanonicalAssociation(db, targetData.groupId || callerData.groupId);
  const actorCtx = resolveActorContext({ callerUid, callerData, targetUid, targetData, assocData });
  assertPhotoActionAuthorized({ action, actorCtx, targetData, optOut: payload.optOut });

  if (action === "uploadPhoto") {
    return applyPhotoUpload({ db, bucket, getFileDownloadUrl, request, callerUid, callerData, targetUid, targetData, actorCtx });
  }

  const targetRef = db.collection("users").doc(targetUid);
  const clearPhotoPatch = {
    photoURL: "",
    photoUpdatedAt: FieldValue.serverTimestamp(),
    photoUpdatedByUid: null,
    photoUpdatedByName: null
  };
  if (action === "removePhoto") {
    await purgeOldAvatarFiles(bucket, targetUid);
    await targetRef.update(clearPhotoPatch);
    return { ok: true, action, targetUid, photoURL: "" };
  }

  if (payload.optOut === true) {
    await purgeOldAvatarFiles(bucket, targetUid);
    await targetRef.update({
      ...clearPhotoPatch,
      noTrombiPhoto: true,
      noTrombiPhotoBy: actorCtx.isOwnerOrParent ? "self" : "photographer",
      noTrombiPhotoSetByUid: callerUid,
      noTrombiPhotoUpdatedAt: FieldValue.serverTimestamp()
    });
  } else {
    await targetRef.update({
      noTrombiPhoto: false,
      noTrombiPhotoBy: null,
      noTrombiPhotoSetByUid: null,
      noTrombiPhotoUpdatedAt: FieldValue.serverTimestamp()
    });
  }
  return { ok: true, action, targetUid, optOut: payload.optOut };
}

/** Fabrique la Cloud Function callable `manageTrombinoscopePhoto`. */
function createManageTrombinoscopePhoto() {
  return onCall({ cors: true }, (request) =>
    handleManageTrombinoscopePhoto({
      db: getFirestore(),
      bucket: getStorage().bucket(),
      getFileDownloadUrl: getDownloadURL,
      request
    })
  );
}

module.exports = {
  purgeOldAvatarFiles,
  notifyMemberOfTrombiPhoto,
  handleManageTrombinoscopePhoto,
  createManageTrombinoscopePhoto
};
