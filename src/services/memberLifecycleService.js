/**
 * Service client centralisé du Lot 7.1-B pour toutes les mutations du cycle de vie membre
 * (validation 1 clic Bureau, édition fiche, création manuelle, archivage/suppression,
 * affectation Casting Mestria et gestion des étiquettes) via la callable `manageMemberLifecycle`.
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';

/** Valeur sentinelle explicite pour laisser un membre en attente d'orientation Mestre. */
export const PENDING_ORIENTATION_SENTINEL = '__pending_orientation__';

/** Exécute une action sur la callable `manageMemberLifecycle` (invoker injectable en test). */
export async function callManageMemberLifecycle(payload, customInvoker = null) {
  if (typeof customInvoker === 'function') {
    const res = await customInvoker(payload);
    return res?.data !== undefined ? res.data : res;
  }
  const callable = httpsCallable(functions, 'manageMemberLifecycle');
  const res = await callable(payload);
  return res?.data || {};
}

/** Valide un membre en attente en 1 clic (pupitre confirmé, attente Mestre ou 100 % Danse). */
export const approvePendingMember = (
  { groupId, targetUserId, assignedPupitre = PENDING_ORIENTATION_SENTINEL },
  invoker
) => callManageMemberLifecycle({
  action: 'approve_pending_member',
  groupId,
  targetUserId,
  assignedPupitre
}, invoker);

/** Met à jour une fiche membre depuis l'administration (avec garde anti-escalade serveur). */
export const updateMemberAdmin = (
  { groupId, targetUserId, updates, deleteFields = [] },
  invoker
) => callManageMemberLifecycle({
  action: 'update_member_admin',
  groupId,
  targetUserId,
  updates,
  deleteFields
}, invoker);

/** Crée une fiche membre manuelle côté serveur dans le `groupId` autorisé. */
export const createManualMemberLifecycle = (
  { groupId, memberData },
  invoker
) => callManageMemberLifecycle({
  action: 'create_manual_member',
  groupId,
  memberData
}, invoker);

/** Archive, réactive ou supprime un compte membre (et ses dépendants rattachés). */
export const setMemberStatus = (
  { groupId, targetUserId, mode, reactivateDependents = true },
  invoker
) => callManageMemberLifecycle({
  action: 'set_member_status',
  groupId,
  targetUserId,
  mode,
  reactivateDependents
}, invoker);

/** Met à jour les champs artistiques / Casting Mestria d'un membre. */
export const assignMemberCasting = (
  { groupId, targetUserId, updates },
  invoker
) => callManageMemberLifecycle({
  action: 'assign_member_casting',
  groupId,
  targetUserId,
  updates
}, invoker);

/** Met à jour le catalogue `tagsDisponibles` sur `/associations/{groupId}`. */
export const saveAssociationTags = (
  { groupId, tagsDisponibles },
  invoker
) => callManageMemberLifecycle({
  action: 'manage_tags',
  operation: 'save_association_tags',
  groupId,
  tagsDisponibles
}, invoker);

/** Met à jour les étiquettes (`tags`) attribuées à un membre du même `groupId`. */
export const setMemberTags = (
  { groupId, targetUserId, tags },
  invoker
) => callManageMemberLifecycle({
  action: 'manage_tags',
  operation: 'set_member_tags',
  groupId,
  targetUserId,
  tags
}, invoker);
