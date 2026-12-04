/**
 * Processeur Cloud Function v2 de découpe (trimStart/trimEnd), normalisation H.264/AAC 480p
 * et publication Framaspace (/Pupitres/{pupitreSlug}/) ou repli SaaS Firebase Storage.
 */

const os = require("os");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const { promisify } = require("util");
const ffmpegPath = require("ffmpeg-static");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const {
  getFramaspaceCredentialsForGroup,
  publishVideoToFramaspace,
  publishVideoToFirebaseStorage
} = require("./pupitreVideoPublishHelper");

const execFileAsync = promisify(execFile);

/** Normalise un segment en slug ASCII propre pour le nommage du fichier et du dossier. */
function slugifySegment(str, fallback) {
  const slug = String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return slug || fallback;
}

/** Vérifie que l'utilisateur est membre actif rattaché au groupId demandé (zéro groupe en dur). */
function isActiveMemberOfGroup(userData, targetGroupId) {
  if (!userData || typeof userData !== "object") return false;
  if (userData.isArchived === true || userData.archived === true) return false;
  const sActuel = String(userData.statutActuel || "active").toLowerCase();
  const sLegacy = String(userData.statut || "active").toLowerCase();
  const sEn = String(userData.status || "active").toLowerCase();
  if (["archived", "inactive", "suspendu", "pending"].includes(sActuel)) return false;
  if (["archive", "suspendu"].includes(sLegacy) || ["archived", "inactive", "pending"].includes(sEn)) return false;

  const role = String(userData.role || "").toLowerCase();
  if (userData.isSystemAdmin === true || ["super-admin", "superadmin"].includes(role)) return true;

  const userGroup = String(userData.groupId || "").trim().toLowerCase();
  return userGroup !== "" && userGroup === targetGroupId.toLowerCase();
}

/** Découpe et normalise la vidéo en MP4 H.264/AAC 480p à dimensions paires garanties. */
async function transcodePupitreVideo({ inputPath, outputPath, startSec, duration }) {
  if (!ffmpegPath) {
    throw new HttpsError("internal", "Binaire FFmpeg introuvable dans l'environnement serveur.");
  }
  const args = [
    "-ss", String(Number(startSec.toFixed(3))),
    "-t", String(Number(duration.toFixed(3))),
    "-i", inputPath,
    "-vf", "scale='trunc(min(854,iw)/2)*2':-2",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "96k", "-ac", "1",
    "-movflags", "+faststart", "-y", outputPath
  ];
  await execFileAsync(ffmpegPath, args, { timeout: 90000, maxBuffer: 10 * 1024 * 1024 });
}

exports.processAndPublishPupitreVideo = onCall(
  { memory: "1GiB", cpu: 1, timeoutSeconds: 120, cors: true },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Authentification requise pour publier une vidéo.");

    const { groupId, stagingPath, trimStart = 0, trimEnd, title = "", pupitreId = "" } = request.data || {};
    const cleanGroupId = String(groupId || "").trim();
    if (!cleanGroupId || !/^[a-zA-Z0-9_-]+$/.test(cleanGroupId)) {
      throw new HttpsError("invalid-argument", "Identifiant d'association invalide ou manquant.");
    }

    const cleanStagingPath = String(stagingPath || "").trim();
    const expectedPrefix = `documents/${cleanGroupId}/forum_staging/`;
    const stagingFileName = cleanStagingPath.startsWith(expectedPrefix) ? cleanStagingPath.slice(expectedPrefix.length) : "";
    if (!stagingFileName || cleanStagingPath.includes("..") || stagingFileName.includes("/")) {
      throw new HttpsError("permission-denied", "Chemin du fichier temporaire hors périmètre autorisé.");
    }

    const db = getFirestore();
    const userSnap = await db.collection("users").doc(uid).get();
    if (!userSnap.exists || !isActiveMemberOfGroup(userSnap.data(), cleanGroupId)) {
      throw new HttpsError("permission-denied", "Accès refusé : membre actif de l'association requis.");
    }

    const bucket = getStorage().bucket();
    const runId = crypto.randomUUID().replace(/-/g, "");
    const inputPath = path.join(os.tmpdir(), `in_${runId}.bin`);
    const outputPath = path.join(os.tmpdir(), `out_${runId}.mp4`);

    try {
      const startSec = Number(trimStart ?? 0);
      const endSec = Number(trimEnd);
      const duration = endSec - startSec;
      if (!Number.isFinite(startSec) || startSec < 0 || !Number.isFinite(endSec) || duration < 0.5 || duration > 95) {
        throw new HttpsError("invalid-argument", "La durée de l'extrait doit être comprise entre 0,5 s et 95 s.");
      }

      const datePrefix = new Date().toISOString().slice(0, 10);
      const pupitreSlug = slugifySegment(pupitreId, "general");
      const titleSlug = slugifySegment(title, "video");
      const cleanFileName = `${datePrefix}_${pupitreSlug}_${titleSlug}_${runId.slice(0, 6)}.mp4`;

      await bucket.file(cleanStagingPath).download({ destination: inputPath });
      await transcodePupitreVideo({ inputPath, outputPath, startSec, duration });

      const outStat = await fs.promises.stat(outputPath);
      if (!outStat.size) throw new HttpsError("internal", "Le fichier vidéo généré après découpe est vide.");

      const creds = await getFramaspaceCredentialsForGroup(db, cleanGroupId);
      const hasFramaspace = Boolean(creds.framaspaceUrl && creds.framaspaceUsername && creds.framaspaceAppPassword);
      const published = hasFramaspace
        ? await publishVideoToFramaspace({ creds, pupitreSlug, cleanFileName, outputPath })
        : await publishVideoToFirebaseStorage({ bucket, groupId: cleanGroupId, cleanFileName, outputPath });

      return { url: published.url, fileName: cleanFileName, duration: Math.round(duration), storageProvider: published.storageProvider };
    } finally {
      await Promise.allSettled([
        fs.promises.unlink(inputPath),
        fs.promises.unlink(outputPath),
        bucket.file(cleanStagingPath).delete({ ignoreNotFound: true })
      ]);
    }
  }
);
