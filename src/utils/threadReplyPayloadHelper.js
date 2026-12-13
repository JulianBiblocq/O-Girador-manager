/**
 * Helpers purs de construction de réponses et de bascule de réactions pour `useThreadData.js`.
 */

import { stripForbiddenMegaphones } from './sanitizeIcons.js';

/** Nettoie récursivement un objet ou tableau pour éliminer toute valeur `undefined`. */
function sanitizePureObject(input) {
  if (input === undefined) return null;
  if (input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) {
    return input.filter((item) => item !== undefined).map((item) => sanitizePureObject(item));
  }
  const cleaned = {};
  for (const [k, v] of Object.entries(input)) {
    if (v !== undefined) cleaned[k] = sanitizePureObject(v);
  }
  return cleaned;
}

/** Vérifie la présence effective de contenu textuel ou multimédia dans une réponse. */
export function hasValidReplyContent(text, videoAttachment = null) {
  if (videoAttachment?.url) return true;
  if (!text) return false;
  const stripped = text.replace(/<[^>]*>/g, '').trim();
  return stripped.length > 0 || text.includes('<img') || text.includes('<a ');
}

/** Met à jour de façon immuable la carte des réactions d'un message ou d'un sujet. */
export function toggleReactionInMap(reactions = {}, emoji, userId) {
  const userList = reactions[emoji] || [];
  const nextUsers = userList.includes(userId)
    ? userList.filter((id) => id !== userId)
    : [...userList, userId];
  const nextMap = { ...reactions, [emoji]: nextUsers };
  if (nextUsers.length === 0) delete nextMap[emoji];
  return nextMap;
}

/** Construit et assainit le document Firestore d'une nouvelle réponse dans le Porte-Voix. */
export function buildSanitizedThreadReply({
  replyText,
  replyingTo,
  user,
  profileData,
  selectedTarget,
  detectedMentionIds,
  videoAttachment,
  nowIso,
  quoteWroteLabel,
  memberFallback
}) {
  const quoteHeader = replyingTo
    ? `<blockquote><strong>@${replyingTo.authorName}</strong> ${quoteWroteLabel}<br /><em>"${stripForbiddenMegaphones(replyingTo.snippet)}"</em></blockquote><p></p>`
    : '';
  const cleanBody = stripForbiddenMegaphones(replyText || '').trim();
  const finalMessage = cleanBody ? `${quoteHeader}${cleanBody}` : quoteHeader;
  const resolvedAuthor = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || user?.email || memberFallback;

  return sanitizePureObject({
    message: finalMessage,
    auteurId: user?.uid || 'anonyme',
    authorId: user?.uid || 'anonyme',
    auteurNom: resolvedAuthor,
    authorName: resolvedAuthor,
    authorAvatar: profileData?.photoURL || profileData?.avatarUrl || user?.photoURL || null,
    dateCreation: nowIso,
    targetTag: selectedTarget || null,
    replyTo: replyingTo
      ? { authorName: replyingTo.authorName || memberFallback, snippet: replyingTo.snippet || '', replyId: replyingTo.replyId || null }
      : null,
    reactions: {},
    mentionedUserIds: Array.isArray(detectedMentionIds) ? detectedMentionIds.filter(Boolean) : [],
    ...(videoAttachment?.url ? { videoAttachment } : {})
  });
}
