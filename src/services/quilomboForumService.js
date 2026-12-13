/**
 * Service Firestore « Os Quilombos » :
 * - Amorçage idempotent du dossier parent et des salons publics par pupitre (respectant firestore.rules)
 * - Publication automatique des vidéos de répétition dans le fil épinglé « 📌 Mémos des répétitions »
 */

import { collection, doc, getDocs, setDoc, addDoc, updateDoc, query, where, arrayUnion } from 'firebase/firestore';
import { db } from '../firebase';
import { isUserModeratorOrAdmin } from '../utils/permissionUtils';
import { sanitizeFirestoreObject } from '../utils/forumThreadSyncUtils';
import { buildQuilomboChannelId, formatQuilomboTitle } from '../utils/quilomboUtils';
import { resolveIntlLocale, translateStandalone } from '../utils/standaloneI18n';

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function canWriteForumChannels(profileData) {
  if (!profileData) return false;
  if (profileData.isSystemAdmin === true || isUserModeratorOrAdmin(profileData)) return true;
  const role = String(profileData.role || '').toLowerCase();
  return ['mestre', 'admin', 'super-admin', 'superadmin', 'bureau', 'ca', 'secretaire'].includes(role);
}

/** Crée de façon idempotente la racine « Os Quilombos » et un sous-salon public par pupitre. */
export async function ensureQuilomboChannels({ groupId, pupitresList = [], existingChannels = [], profileData = null }) {
  const cleanGroupId = String(groupId || '').trim();
  if (!cleanGroupId || !Array.isArray(pupitresList) || pupitresList.length === 0) return;
  if (!canWriteForumChannels(profileData)) return;

  const existingIds = new Set((existingChannels || []).map((c) => c.id));
  const rootId = buildQuilomboChannelId(cleanGroupId, 'root');
  const nowIso = new Date().toISOString();

  if (!existingIds.has(rootId)) {
    try {
      await setDoc(doc(db, 'forum_channels', rootId), {
        groupId: cleanGroupId, name: '🥁 Os Quilombos', parentId: null,
        isQuilomboRoot: true, isTransparent: true, readRoles: ['all'], writeRoles: ['all'], order: 1, createdAt: nowIso
      }, { merge: true });
    } catch { /* Ignoré silencieusement si non autorisé par firestore.rules */ }
  }

  for (let idx = 0; idx < pupitresList.length; idx++) {
    const pupitreName = String(pupitresList[idx] || '').trim();
    if (!pupitreName) continue;
    const childId = buildQuilomboChannelId(cleanGroupId, pupitreName);
    if (existingIds.has(childId)) continue;
    try {
      await setDoc(doc(db, 'forum_channels', childId), {
        groupId: cleanGroupId, name: formatQuilomboTitle(pupitreName), parentId: rootId,
        pupitreId: pupitreName, isQuilombo: true, isTransparent: true,
        readRoles: ['all'], writeRoles: ['all'], order: idx, createdAt: nowIso
      }, { merge: true });
    } catch { /* Ignoré silencieusement */ }
  }
}

/** Épingle un extrait vidéo de répétition dans le sujet « 📌 Mémos des répétitions » du Quilombo ciblé. */
export async function publishRehearsalVideoToQuilombo({
  groupId, pupitreId = null, event = null, videoAttachment, profileData = null, user = null, memoThreadTitle = '📌 Mémos des répétitions'
}) {
  const cleanGroupId = String(groupId || event?.groupId || profileData?.groupId || '').trim();
  if (!cleanGroupId || !videoAttachment?.url) throw new Error(translateStandalone('commsUi.errQuilomboMissingMedia'));

  const uid = user?.uid || profileData?.uid || profileData?.id || '';
  const authorName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || user?.email || 'Membre';
  const cleanPupitre = pupitreId ? String(pupitreId).trim() : null;
  const expectedChanId = cleanPupitre ? buildQuilomboChannelId(cleanGroupId, cleanPupitre) : null;

  let targetChannelId = `${cleanGroupId}_general`;
  let targetChannelName = 'Général';
  try {
    const pubSnap = await getDocs(query(collection(db, 'forum_channels'), where('groupId', '==', cleanGroupId), where('readRoles', 'array-contains', 'all')));
    const pubChans = pubSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const quilomboChan = pubChans.find((c) => (expectedChanId && c.id === expectedChanId) || (cleanPupitre && c.isQuilombo && c.pupitreId === cleanPupitre));
    if (quilomboChan) {
      targetChannelId = quilomboChan.id;
      targetChannelName = quilomboChan.name || formatQuilomboTitle(cleanPupitre);
    } else if (cleanPupitre && canWriteForumChannels(profileData)) {
      await ensureQuilomboChannels({ groupId: cleanGroupId, pupitresList: [cleanPupitre], existingChannels: pubChans, profileData });
      targetChannelId = expectedChanId;
      targetChannelName = formatQuilomboTitle(cleanPupitre);
    } else {
      const genChan = pubChans.find((c) => c.id === `${cleanGroupId}_general` || c.name === 'Général');
      if (genChan) { targetChannelId = genChan.id; targetChannelName = genChan.name || 'Général'; }
    }
  } catch { /* Repli gracieux sur Général */ }

  const nowIso = new Date().toISOString();
  const parsedDate = (event?.date || event?.dateDebut) ? new Date(event.date || event.dateDebut) : null;
  const dateLabel = parsedDate && !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toLocaleDateString(resolveIntlLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '';
  const eventTitle = String(event?.titre || event?.title || translateStandalone('commsUi.rehearsalFallback')).trim();
  const messageHtml = `<p>📅 <strong>${escapeHtml(eventTitle)}</strong>${dateLabel ? ` (${escapeHtml(dateLabel)})` : ''}</p>`;

  const cleanReply = sanitizeFirestoreObject({
    auteurId: uid, authorId: uid, auteurNom: authorName, authorName,
    authorAvatar: profileData?.photoURL || profileData?.avatarUrl || null,
    message: messageHtml, dateCreation: nowIso, targetTag: cleanPupitre,
    replyTo: null, reactions: {}, mentionedUserIds: [],
    videoAttachment: { ...videoAttachment, pupitreId: cleanPupitre, eventId: event?.id || videoAttachment.eventId || null }
  });

  const threadsSnap = await getDocs(query(collection(db, 'forum'), where('groupId', '==', cleanGroupId), where('channelId', '==', targetChannelId)));
  const existingDoc = threadsSnap.docs.find((d) => {
    const data = d.data();
    return data?.isQuilomboMemoThread === true && (!cleanPupitre || !data.pupitreId || data.pupitreId === cleanPupitre);
  });

  if (existingDoc) {
    await updateDoc(doc(db, 'forum', existingDoc.id), { reponses: arrayUnion(cleanReply), derniereModification: nowIso });
    return { threadId: existingDoc.id, channelId: targetChannelId, channelName: targetChannelName };
  }

  const lectures = uid ? { [uid]: { luLe: nowIso, nom: authorName } } : {};
  const created = await addDoc(collection(db, 'forum'), {
    titre: memoThreadTitle, categorie: targetChannelName, channelName: targetChannelName,
    groupId: cleanGroupId, channelId: targetChannelId, pupitreId: cleanPupitre,
    isQuilomboMemoThread: true, isPinned: true, pinnedAt: nowIso,
    auteurId: uid, authorId: uid, auteurNom: authorName, authorName,
    dateCreation: nowIso, derniereModification: nowIso, targetTag: cleanPupitre,
    lectures, reponses: [{ ...cleanReply, ...(uid ? { lectures } : {}) }]
  });
  return { threadId: created.id, channelId: targetChannelId, channelName: targetChannelName };
}
