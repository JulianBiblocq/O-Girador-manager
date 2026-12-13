import { 
  collection, 
  doc, 
  getDocs, 
  getDoc, 
  updateDoc, 
  query, 
  where, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../firebase';
import { canonicalizeGroupId } from '../utils/tenantUtils';
import { isPastEvent } from '../utils/dateUtils';
import { computeEventArchiveCleanupPayload } from './memberArchiveCascadeHelper';

/**
 * Service de gestion de l'archivage, de la réactivation et du nettoyage en cascade des membres.
 * 
 * Garantit :
 * 1. Le retrait complet des membres archivés sur les événements futurs (RSVP, covoiturage, plan de scène).
 * 2. La préservation stricte et absolue de l'historique sur les événements passés.
 * 3. La réattribution automatique des passagers en recherche de place si leur conducteur est archivé.
 */

function buildGroupVariants(groupId) {
  if (!groupId) return [];
  const canonicalGroup = canonicalizeGroupId(groupId);
  return Array.from(new Set([
    canonicalGroup,
    groupId,
    canonicalGroup?.toLowerCase(),
    String(groupId).toLowerCase()
  ].filter(Boolean)));
}

function buildScopedDependentsQuery(targetUserId, groupId) {
  const variants = buildGroupVariants(groupId);
  if (variants.length === 0) return null;
  const usersRef = collection(db, 'users');
  const groupFilter = variants.length === 1
    ? where('groupId', '==', variants[0])
    : where('groupId', 'in', variants);
  return query(usersRef, where('managedBy', '==', targetUserId), groupFilter);
}

/**
 * Nettoie en cascade la présence d'un ou plusieurs membres sur tous les événements à venir d'un groupe.
 */
export async function cleanMemberCascadeFromFutureEvents(groupId, userIdsToRemove = []) {
  if (!groupId || !Array.isArray(userIdsToRemove) || userIdsToRemove.length === 0) {
    return { modifiedEventsCount: 0 };
  }

  const groupVariants = buildGroupVariants(groupId);
  if (groupVariants.length === 0) return { modifiedEventsCount: 0 };

  const eventsRef = collection(db, 'events');
  const q = groupVariants.length === 1
    ? query(eventsRef, where('groupId', '==', groupVariants[0]))
    : query(eventsRef, where('groupId', 'in', groupVariants));

  const querySnapshot = await getDocs(q);
  let modifiedEventsCount = 0;

  for (const eventDoc of querySnapshot.docs) {
    const eventData = eventDoc.data();

    // Règle d'or : ne jamais modifier un événement passé (historique AG)
    if (isPastEvent(eventData)) {
      continue;
    }

    const updatePayload = computeEventArchiveCleanupPayload(eventData, userIdsToRemove);
    if (!updatePayload) {
      continue;
    }

    await updateDoc(doc(db, 'events', eventDoc.id), updatePayload);
    modifiedEventsCount++;
  }

  return { modifiedEventsCount };
}

/**
 * Archive un membre de l'association, archive ses éventuels enfants/dépendants rattachés,
 * et purge automatiquement ses participations sur l'ensemble des événements à venir.
 *
 * @param {string} targetUserId Identifiant du membre à archiver
 * @param {string} groupId Identifiant du groupe
 * @returns {Promise<{ success: boolean, modifiedEventsCount: number }>}
 */
export async function archiveMember(targetUserId, groupId) {
  if (!targetUserId) throw new Error("ID du membre requis pour l'archivage.");

  // Récupérer le profil du membre pour confirmer son groupId
  const userRef = doc(db, 'users', targetUserId);
  const userSnap = await getDoc(userRef);
  const userData = userSnap.exists() ? userSnap.data() : {};
  const effectiveGroupId = groupId || userData.groupId;

  // Récupérer les éventuels profils rattachés dans le même groupId (conformité isDocSameGroup)
  const dependentIds = [];
  const dependentsQuery = buildScopedDependentsQuery(targetUserId, effectiveGroupId);
  if (dependentsQuery) {
    const dependentsSnap = await getDocs(dependentsQuery);
    dependentsSnap.forEach(d => dependentIds.push(d.id));
  }

  const allTargetIds = [targetUserId, ...dependentIds];

  // 1. Passage du membre au statut archivé
  await updateDoc(userRef, {
    statutActuel: 'archived',
    isArchived: true,
    archivedAt: serverTimestamp()
  });

  // 2. Archivage en cascade des dépendants rattachés s'ils existent
  for (const depId of dependentIds) {
    await updateDoc(doc(db, 'users', depId), {
      statutActuel: 'archived',
      isArchived: true,
      archivedAt: serverTimestamp()
    });
  }

  // 3. Purge automatique sur tous les événements à venir du groupe
  const { modifiedEventsCount } = await cleanMemberCascadeFromFutureEvents(effectiveGroupId, allTargetIds);

  return { success: true, modifiedEventsCount };
}

/**
 * Désarchive un membre de l'association (et ses dépendants du même groupe).
 */
export async function unarchiveMember(targetUserId, reactivateDependents = true, groupId = null) {
  if (!targetUserId) throw new Error("ID du membre requis pour le désarchivage.");

  const userRef = doc(db, 'users', targetUserId);
  let effectiveGroupId = groupId;
  if (reactivateDependents && !effectiveGroupId) {
    const userSnap = await getDoc(userRef);
    effectiveGroupId = userSnap.exists() ? userSnap.data()?.groupId : null;
  }

  await updateDoc(userRef, {
    statutActuel: 'active',
    isArchived: false,
    unarchivedAt: serverTimestamp()
  });

  if (reactivateDependents) {
    const dependentsQuery = buildScopedDependentsQuery(targetUserId, effectiveGroupId);
    if (dependentsQuery) {
      const dependentsSnap = await getDocs(dependentsQuery);
      for (const d of dependentsSnap.docs) {
        await updateDoc(doc(db, 'users', d.id), {
          statutActuel: 'active',
          isArchived: false,
          unarchivedAt: serverTimestamp()
        });
      }
    }
  }

  return { success: true };
}
