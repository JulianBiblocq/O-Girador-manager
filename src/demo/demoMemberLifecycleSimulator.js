/**
 * Simulateur local (Mode Démo) de la callable `manageMemberLifecycle` (Lot 7.1-B).
 * Reproduit la politique RBAC (`memberLifecycleAccessUtils.js`), la garde anti-escalade,
 * le blocage du sas, l'isolation `groupId` et les 6 actions du cycle de vie membre.
 */

import {
  getDemoDoc,
  setDemoDoc,
  updateDemoDoc,
  deleteDemoDoc,
  getDemoCollection,
  getDemoAuthUser,
  getDemoProfileData
} from './demoManager.js';
import {
  normalizeLot6Token,
  isActiveLot6Profile
} from '../utils/lot6PoleAccessUtils.js';
import {
  canManageMembersOrTags,
  canManageMemberCasting
} from '../utils/memberLifecycleAccessUtils.js';
import { isValidPercussionInstrument } from '../utils/memberArtisticProfileUtils.js';
import { makeDemoError, makeDemoId } from './demoLutherieSimulatorHelper.js';
import {
  assertDemoAntiEscalation,
  requireDemoMember,
  simulateDemoApprovePending
} from './demoMemberLifecycleHelper.js';

/** Point d'entrée Mode Démo de `manageMemberLifecycle` (branché dans `functionsDemoAdapter.js`). */
export function simulateDemoMemberLifecycle(payload = {}) {
  const action = String(payload?.action || '').trim();
  const demoUser = getDemoAuthUser();
  const profile = (demoUser?.uid && getDemoDoc('users', demoUser.uid)) || getDemoProfileData();
  const callerUid = String(demoUser?.uid || profile?.uid || '').trim();
  const isSysAdmin = profile?.isSystemAdmin === true;

  if (!isSysAdmin && !isActiveLot6Profile(profile)) {
    throw makeDemoError('permission-denied', 'Compte inactif ou en attente dans le sas (Mode Démo).');
  }
  const groupId = String(payload?.groupId || profile?.groupId || '').trim();
  if (!isSysAdmin && (!groupId || normalizeLot6Token(groupId) !== normalizeLot6Token(profile?.groupId))) {
    throw makeDemoError('permission-denied', 'Accès refusé : association cible non autorisée (Mode Démo).');
  }
  const assoc = groupId ? (getDemoDoc('associations', groupId) || {}) : {};
  const accessCtx = {
    profileData: profile,
    permissionsMatrice: assoc?.permissionsMatrice || null,
    tagsDisponibles: assoc?.tagsDisponibles || assoc?.tags || [],
    targetGroupId: groupId,
    serverMode: true
  };

  if (action === 'approve_pending_member') {
    if (!canManageMembersOrTags(accessCtx)) throw makeDemoError('permission-denied', 'Droits insuffisants (Mode Démo).');
    return simulateDemoApprovePending({ payload, profile, assoc, groupId, isSysAdmin });
  }

  if (action === 'update_member_admin') {
    if (!canManageMembersOrTags(accessCtx)) throw makeDemoError('permission-denied', 'Droits insuffisants (Mode Démo).');
    const target = requireDemoMember(payload.targetUserId || payload.userId, groupId, isSysAdmin);
    const updates = { ...(payload.updates || {}) };
    delete updates.groupId;
    assertDemoAntiEscalation(profile, target.data, updates);
    updateDemoDoc('users', target.id, updates);
    return { ok: true, demo: true, action, targetUserId: target.id };
  }

  if (action === 'create_manual_member') {
    if (!canManageMembersOrTags(accessCtx)) throw makeDemoError('permission-denied', 'Droits insuffisants (Mode Démo).');
    const raw = payload.memberData || {};
    const id = makeDemoId('demo_member');
    const mainInst = String(raw.instrument || '').trim();
    const docData = {
      id,
      prenom: String(raw.prenom || '').trim(),
      nom: String(raw.nom || '').trim(),
      email: String(raw.email || '').trim().toLowerCase(),
      telephone: String(raw.telephone || '').trim(),
      pratiquePercussion: raw.pratiquePercussion !== undefined ? Boolean(raw.pratiquePercussion) : true,
      pratiqueDanse: Boolean(raw.pratiqueDanse),
      instrument: mainInst,
      instrumentPrincipal: mainInst,
      instrumentsJoues: isValidPercussionInstrument(mainInst) ? [mainInst] : [],
      cotisationAjour: Boolean(raw.cotisationAjour),
      paymentStatus: raw.cotisationAjour ? 'paid' : 'unpaid',
      statutActuel: 'active',
      status: 'active',
      isNew: false,
      onboardingCompleted: true,
      role: 'membre',
      tags: ['Inscrit manuellement'],
      groupId,
      isManualEntry: true,
      createdBy: callerUid
    };
    setDemoDoc('users', id, docData);
    return { ok: true, demo: true, action, id, member: docData };
  }

  if (action === 'set_member_status') {
    if (!canManageMembersOrTags(accessCtx)) throw makeDemoError('permission-denied', 'Droits insuffisants (Mode Démo).');
    const mode = normalizeLot6Token(payload.mode);
    const target = requireDemoMember(payload.targetUserId || payload.userId, groupId, isSysAdmin);
    assertDemoAntiEscalation(profile, target.data, {});
    if (mode === 'delete') {
      deleteDemoDoc('users', target.id);
      return { ok: true, demo: true, action, mode, deletedId: target.id };
    }
    const isArch = mode === 'archive';
    const statusPatch = { statutActuel: isArch ? 'archived' : 'active', status: isArch ? 'archived' : 'active', isArchived: isArch };
    updateDemoDoc('users', target.id, statusPatch);
    const allUsers = getDemoCollection('users') || [];
    allUsers
      .filter((u) => u.managedBy === target.id && normalizeLot6Token(u.groupId) === normalizeLot6Token(groupId))
      .forEach((dep) => updateDemoDoc('users', dep.id, statusPatch));
    return { ok: true, demo: true, action, mode, targetUserId: target.id };
  }

  if (action === 'assign_member_casting') {
    if (!canManageMemberCasting(accessCtx)) throw makeDemoError('permission-denied', 'Droits Mestria requis (Mode Démo).');
    const target = requireDemoMember(payload.targetUserId || payload.userId, groupId, isSysAdmin);
    const updates = { ...(payload.updates || {}) };
    if (isValidPercussionInstrument(updates.instrumentPrincipal) && updates.instrumentDeclare === undefined) {
      updates.instrumentDeclare = '';
    }
    updateDemoDoc('users', target.id, updates);
    return { ok: true, demo: true, action, targetUserId: target.id, patch: updates };
  }

  if (action === 'manage_tags') {
    if (!canManageMembersOrTags(accessCtx)) throw makeDemoError('permission-denied', 'Droits étiquettes requis (Mode Démo).');
    if (payload.operation === 'set_member_tags') {
      const target = requireDemoMember(payload.targetUserId || payload.userId, groupId, isSysAdmin);
      assertDemoAntiEscalation(profile, target.data, {});
      updateDemoDoc('users', target.id, { tags: Array.isArray(payload.tags) ? payload.tags : [] });
      return { ok: true, demo: true, action, targetUserId: target.id };
    }
    setDemoDoc('associations', groupId, { tagsDisponibles: Array.isArray(payload.tagsDisponibles) ? payload.tagsDisponibles : [] }, { merge: true });
    return { ok: true, demo: true, action, operation: 'save_association_tags' };
  }

  throw makeDemoError('invalid-argument', `Action manageMemberLifecycle inconnue : ${action}`);
}
