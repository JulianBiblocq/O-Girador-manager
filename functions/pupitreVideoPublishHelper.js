/**
 * Utilitaires de publication d'une vidéo pupitre normalisée (.mp4) :
 * - Dépôt WebDAV (/Pupitres/{pupitreSlug}/) + partage OCS direct sur Framaspace (Nextcloud)
 * - Repli SaaS multi-tenant sur Firebase Storage (documents/{groupId}/forum_videos/)
 */

const fs = require("fs");
const crypto = require("crypto");
const { HttpsError } = require("firebase-functions/v2/https");

/** Récupère les identifiants Framaspace sécurisés d'une association (zéro groupe en dur). */
async function getFramaspaceCredentialsForGroup(db, groupId) {
  let framaspaceUrl = null;
  let framaspaceUsername = null;
  let framaspaceAppPassword = null;

  try {
    const credsRef = db.collection("associations").doc(groupId).collection("private_settings").doc("credentials");
    const credsSnap = await credsRef.get();
    if (credsSnap.exists) {
      const c = credsSnap.data() || {};
      framaspaceUrl = c.framaspaceUrl || null;
      framaspaceUsername = c.framaspaceUsername || null;
      framaspaceAppPassword = c.framaspaceAppPassword || null;
    }
  } catch (err) {
    console.warn("pupitreVideoPublishHelper - Lecture credentials :", err.message);
  }

  if (!framaspaceUrl) {
    try {
      const assocSnap = await db.collection("associations").doc(groupId).get();
      if (assocSnap.exists) {
        const a = assocSnap.data() || {};
        framaspaceUrl = a.cloudRootUrl || a.framaspaceUrl || null;
      }
    } catch (err) {
      console.warn("pupitreVideoPublishHelper - Lecture association :", err.message);
    }
  }
  return { framaspaceUrl, framaspaceUsername, framaspaceAppPassword };
}

/** Crée un dossier WebDAV s'il n'existe pas encore (tolère HTTP 201 et 405). */
async function ensureWebdavFolder(davUrl, basicAuth, strict = false) {
  const res = await fetch(davUrl, {
    method: "MKCOL",
    headers: { Authorization: `Basic ${basicAuth}` },
    signal: AbortSignal.timeout(12000)
  });
  if (strict && res.status !== 201 && res.status !== 405) {
    throw new HttpsError("internal", `Échec création dossier WebDAV Framaspace (HTTP ${res.status}).`);
  }
}

/** Publie le MP4 dans /Pupitres/{pupitreSlug}/{cleanFileName} et retourne l'URL HTTP 206 directe. */
async function publishVideoToFramaspace({ creds, pupitreSlug, cleanFileName, outputPath }) {
  const cleanInstanceUrl = String(creds.framaspaceUrl).trim().replace(/\/+$/, "");
  const cleanUsername = String(creds.framaspaceUsername).trim();
  const cleanPassword = String(creds.framaspaceAppPassword).trim();
  const basicAuth = Buffer.from(`${cleanUsername}:${cleanPassword}`).toString("base64");
  const davRoot = `${cleanInstanceUrl}/remote.php/dav/files/${encodeURIComponent(cleanUsername)}`;

  await ensureWebdavFolder(`${davRoot}/Pupitres`, basicAuth, false);
  await ensureWebdavFolder(`${davRoot}/Pupitres/${encodeURIComponent(pupitreSlug)}`, basicAuth, true);

  const fileBuffer = await fs.promises.readFile(outputPath);
  const putUrl = `${davRoot}/Pupitres/${encodeURIComponent(pupitreSlug)}/${encodeURIComponent(cleanFileName)}`;
  const putRes = await fetch(putUrl, {
    method: "PUT",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "video/mp4",
      "Content-Length": String(fileBuffer.length)
    },
    body: fileBuffer,
    signal: AbortSignal.timeout(45000)
  });
  if (putRes.status !== 200 && putRes.status !== 201 && putRes.status !== 204) {
    throw new HttpsError("internal", `Échec de l'envoi vidéo vers Framaspace (HTTP ${putRes.status}).`);
  }

  const targetPath = `/Pupitres/${pupitreSlug}/${cleanFileName}`;
  const ocsBase = `${cleanInstanceUrl}/ocs/v2.php/apps/files_sharing/api/v1/shares`;
  const ocsHeaders = { "OCS-APIRequest": "true", Authorization: `Basic ${basicAuth}`, Accept: "application/json" };
  const extractToken = (d) => d?.token || String(d?.url || "").match(/\/s\/([a-zA-Z0-9_-]+)/)?.[1] || null;

  const postBody = new URLSearchParams({ path: targetPath, shareType: "3", permissions: "1" });
  const ocsRes = await fetch(`${ocsBase}?format=json`, {
    method: "POST",
    headers: { ...ocsHeaders, "Content-Type": "application/x-www-form-urlencoded" },
    body: postBody.toString(),
    signal: AbortSignal.timeout(12000)
  });
  const ocsJson = await ocsRes.json().catch(() => ({}));
  let token = extractToken(ocsJson.ocs?.data);

  if (!token) {
    const listRes = await fetch(`${ocsBase}?path=${encodeURIComponent(targetPath)}&format=json`, {
      method: "GET",
      headers: ocsHeaders,
      signal: AbortSignal.timeout(12000)
    });
    const listJson = await listRes.json().catch(() => ({}));
    const shares = Array.isArray(listJson.ocs?.data) ? listJson.ocs.data : [];
    const match = shares.find((s) => Number(s.share_type) === 3 && (Number(s.permissions) & 1) !== 0);
    token = extractToken(match);
  }
  if (!token) {
    throw new HttpsError("internal", "Impossible de créer le lien de lecture public Framaspace pour cette vidéo.");
  }

  return {
    url: `${cleanInstanceUrl}/s/${token}/download/${encodeURIComponent(cleanFileName)}`,
    storageProvider: "framaspace"
  };
}

/** Publie le MP4 en repli SaaS sur Firebase Storage avec token de téléchargement direct. */
async function publishVideoToFirebaseStorage({ bucket, groupId, cleanFileName, outputPath }) {
  const destPath = `documents/${groupId}/forum_videos/${cleanFileName}`;
  const downloadToken = crypto.randomUUID();
  await bucket.upload(outputPath, {
    destination: destPath,
    metadata: {
      contentType: "video/mp4",
      cacheControl: "public, max-age=31536000",
      metadata: { firebaseStorageDownloadTokens: downloadToken }
    }
  });
  const emulatorHost = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  const baseOrigin = emulatorHost ? `http://${emulatorHost}` : "https://firebasestorage.googleapis.com";
  return {
    url: `${baseOrigin}/v0/b/${encodeURIComponent(bucket.name)}/o/${encodeURIComponent(destPath)}?alt=media&token=${downloadToken}`,
    storageProvider: "firebase"
  };
}

module.exports = { getFramaspaceCredentialsForGroup, publishVideoToFramaspace, publishVideoToFirebaseStorage };
