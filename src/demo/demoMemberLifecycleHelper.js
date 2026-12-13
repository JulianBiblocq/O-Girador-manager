/**
 * Helpers locaux du simulateur Mode Démo `manageMemberLifecycle` :
 * garde anti-escalade, chargement cloisonné multi-tenant et validation 1 clic.
 */

import { getDemoDoc, updateDemoDoc } from './demoManager.js';
import { normalizeLot6Token } from '../utils/lot6PoleAccessUtils.js';
import {
  isSuperAdminOrSysAdminClient,
  isExecutiveMemberClient
} from '../utils/memberLifecycleAccessUtils.js';
import { resolvePupitreSpecialtiesMap } from '../utils/pupitreSpecialtiesUtils.js';
import { buildMemberInstrumentValidationPatch } from '../utils/memberInstrumentAssignmentUtils.js';
import {
  resolveMemberArtisticProfile,
  isValidPercussionInstrument
} from '../utils/memberArtisticProfileUtils.js';
import { makeDemoError } from './demoLutherieSimulatorHelper.js';

/** Applique la garde anti-escalade stricte en Mode Démo. */
export function assertDemoAntiEscalation(caller, target, patch = {}) {
  const isSuper = isSuperAdminOrSysAdminClient(caller);
  const isExec = isExecutiveMemberClient(caller, false, true);
  if (target && isSuperAdminOrSysAdminClient(target) && !isSuper) {
    throw makeDemoError('permission-denied', 'Seul un Super-Admin peut modifier ce compte (Mode Démo).');
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'isSystemAdmin') && !isSuper) {
    throw makeDemoError('permission-denied', 'Modification isSystemAdmin interdite (Mode Démo).');
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'role')) {
    const nextRole = normalizeLot6Token(patch.role);
    const prevRole = normalizeLot6Token(target?.role || 'membre');
    if (['super-admin', 'superadmin'].includes(nextRole) && !isSuper) {
      throw makeDemoError('permission-denied', 'Promotion super-admin réservée (Mode Démo).');
    }
    if (nextRole !== prevRole && !isExec) {
      throw makeDemoError('permission-denied', 'Modification de rôle réservée à l\'Exécutif (Mode Démo).');
    }
  }
}

/** Charge un membre Démo en vérifiant l'isolation multi-tenant `groupId`. */
export function requireDemoMember(targetUserId, groupId, isSysAdmin) {
  const cleanId = String(targetUserId || '').trim();
  const data = cleanId ? getDemoDoc('users', cleanId) : null;
  if (!data) {
    throw makeDemoError('not-found', 'Profil membre introuvable (Mode Démo).');
  }
  if (!isSysAdmin && normalizeLot6Token(data.groupId) !== normalizeLot6Token(groupId)) {
    throw makeDemoError('permission-denied', 'Accès refusé : membre d\'une autre association (Mode Démo).');
  }
  return { id: cleanId, data };
}

/** Exécute la validation 1 clic (`approve_pending_member`) en Mode Démo. */
export function simulateDemoApprovePending({ payload, profile, assoc, groupId, isSysAdmin }) {
  const target = requireDemoMember(payload.targetUserId || payload.userId, groupId, isSysAdmin);
  assertDemoAntiEscalation(profile, target.data, {});

  const rawAssigned = String(payload.assignedPupitre || '').trim();
  const leavePending = rawAssigned === '__pending_orientation__' || normalizeLot6Token(rawAssigned) === 'en attente';
  const hasConcrete = !leavePending && isValidPercussionInstrument(rawAssigned);
  const artistic = resolveMemberArtisticProfile(target.data, assoc);
  const pureDancer = !hasConcrete && !leavePending && artistic.isPureDancer && !String(target.data.instrumentDeclare || '').trim();

  let patch = {
    isNew: false,
    pending: false,
    status: 'active',
    statutActuel: 'active',
    onboardingCompleted: true
  };

  if (pureDancer) {
    patch = {
      ...patch,
      instrumentPrincipal: '',
      instrument: '',
      pratiqueDanse: true,
      pratiquePercussion: false,
      instrumentDeclare: '',
      instrumentsJoues: []
    };
  } else if (hasConcrete) {
    patch = {
      ...patch,
      ...buildMemberInstrumentValidationPatch({
        memberDoc: target.data,
        nextPrimary: rawAssigned,
        specialtiesMap: resolvePupitreSpecialtiesMap(assoc),
        clearWishes: true
      }),
      instrumentDeclare: ''
    };
  } else {
    patch = {
      ...patch,
      instrumentPrincipal: 'En attente',
      instrument: 'En attente'
    };
  }

  updateDemoDoc('users', target.id, patch);
  return { ok: true, demo: true, action: 'approve_pending_member', targetUserId: target.id, patch };
}
