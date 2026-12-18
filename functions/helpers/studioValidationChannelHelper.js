/**
 * Utilitaires serveur de gestion des salons Porte-Voix et de chargement des membres
 * pour le circuit de validation pair-à-pair du Studio Social.
 */

const { foldTag, isStatutoryLockedChannel } = require("./studioValidationPolicyHelper");

/** Construit les variantes de casse de `groupId` pour requêter `users` et `forum_channels`. */
function buildGroupVariants(groupId) {
  const raw = String(groupId || "").trim();
  if (!raw) return [];
  const lower = raw.toLowerCase();
  const cap = lower.charAt(0).toUpperCase() + lower.slice(1);
  return Array.from(new Set([raw, lower, cap])).filter(Boolean);
}

/** Charge les membres d'une association (insensible à la casse du `groupId`). */
async function loadGroupMembers(db, targetGroupId) {
  const variants = buildGroupVariants(targetGroupId);
  if (variants.length === 0) return [];
  const snap = await db.collection("users").where("groupId", "in", variants).get();
  const list = [];
  snap.forEach((docSnap) => list.push({ id: docSnap.id, ...(docSnap.data() || {}) }));
  return list;
}

/** Fusionne `reviewerTags` dans `readRoles` et `writeRoles` d'un salon restreint. */
async function mergeReviewerTagsIntoChannel({ db, channelId, channelData, reviewerTags = [] }) {
  if (!channelId || !channelData || !Array.isArray(reviewerTags) || reviewerTags.length === 0) {
    return channelData;
  }
  const readRoles = Array.isArray(channelData.readRoles) ? channelData.readRoles : ["all"];
  const writeRoles = Array.isArray(channelData.writeRoles) ? channelData.writeRoles : ["all"];
  const foldedRead = readRoles.map(foldTag);
  const foldedWrite = writeRoles.map(foldTag);

  const updates = {};
  if (!foldedRead.includes("all") && !foldedRead.includes("membre")) {
    const nextRead = Array.from(new Set([...readRoles, ...reviewerTags]));
    if (nextRead.length !== readRoles.length) updates.readRoles = nextRead;
  }
  if (!foldedWrite.includes("all") && !foldedWrite.includes("membre")) {
    const nextWrite = Array.from(new Set([...writeRoles, ...reviewerTags]));
    if (nextWrite.length !== writeRoles.length) updates.writeRoles = nextWrite;
  }

  if (Object.keys(updates).length > 0) {
    updates.updatedAt = new Date().toISOString();
    await db.collection("forum_channels").doc(channelId).update(updates);
    return { ...channelData, ...updates };
  }
  return channelData;
}

/** Vérifie qu'un salon permet l'accès en lecture aux porteurs de `reviewerTags`. */
function isChannelAccessibleToReviewers(channelData, reviewerTags = []) {
  if (!channelData) return false;
  const readRoles = Array.isArray(channelData.readRoles) ? channelData.readRoles.map(foldTag) : ["all"];
  if (readRoles.includes("all") || readRoles.includes("membre")) return true;
  const foldedReviewers = reviewerTags.map(foldTag).filter(Boolean);
  if (foldedReviewers.length === 0) return !isStatutoryLockedChannel(channelData);
  return foldedReviewers.every((tag) => readRoles.includes(tag));
}

/** Résout le salon Porte-Voix de validation cible ou crée `Validation Publications` si nécessaire. */
async function resolveOrCreateValidationChannel({ db, targetGroupId, assocId, config }) {
  const reviewerTags = config.reviewerTags || [];
  if (config.channelId) {
    const snap = await db.collection("forum_channels").doc(config.channelId).get();
    if (snap.exists) {
      const data = snap.data() || {};
      const sameGroup = foldTag(data.groupId) === foldTag(targetGroupId);
      if (sameGroup && (!isStatutoryLockedChannel(data) || isChannelAccessibleToReviewers(data, reviewerTags))) {
        await mergeReviewerTagsIntoChannel({ db, channelId: snap.id, channelData: data, reviewerTags });
        return { channelId: snap.id, channelName: data.name || "Validation Publications", created: false };
      }
    }
  }

  const variants = buildGroupVariants(targetGroupId);
  const chanSnap = await db.collection("forum_channels").where("groupId", "in", variants).get();
  const channels = [];
  chanSnap.forEach((docSnap) => channels.push({ id: docSnap.id, ...(docSnap.data() || {}) }));

  const existingValidation = channels.find(
    (c) => foldTag(c.name).includes("validation") && !isStatutoryLockedChannel(c)
  );
  if (existingValidation) {
    await mergeReviewerTagsIntoChannel({
      db,
      channelId: existingValidation.id,
      channelData: existingValidation,
      reviewerTags
    });
    return { channelId: existingValidation.id, channelName: existingValidation.name, created: false };
  }

  const nowIso = new Date().toISOString();
  const readRoles = Array.from(new Set([...reviewerTags, "bureau", "ca"]));
  const writeRoles = Array.from(new Set([...reviewerTags, "bureau"]));
  const createdRef = await db.collection("forum_channels").add({
    groupId: targetGroupId,
    name: "Validation Publications",
    parentId: null,
    readRoles: readRoles.length > 0 ? readRoles : ["all"],
    writeRoles: writeRoles.length > 0 ? writeRoles : ["all"],
    readOnlyForMembers: false,
    createdAt: nowIso,
    updatedAt: nowIso
  });

  await db.collection("associations").doc(assocId).set({
    studioValidationConfig: { ...config, channelId: createdRef.id }
  }, { merge: true });

  return { channelId: createdRef.id, channelName: "Validation Publications", created: true };
}

module.exports = {
  buildGroupVariants,
  loadGroupMembers,
  mergeReviewerTagsIntoChannel,
  isChannelAccessibleToReviewers,
  resolveOrCreateValidationChannel
};
