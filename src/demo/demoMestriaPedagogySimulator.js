/**
 * Simulateur local (Mode Démo) de la callable `manageMestriaPedagogy` (Lot 7.2).
 * Reproduit le cloisonnement RBAC `mestre` vs `pedagogie`, le blocage sas,
 * la persistance réelle en session de `member_save_parcours` et `member_save_aisance`
 * ainsi que l'étanchéité multi-tenant `mestre_signals` sans aucun appel réseau.
 */

import {
  getDemoDoc,
  setDemoDoc,
  updateDemoDoc,
  getDemoAuthUser,
  getDemoProfileData
} from './demoManager.js';
import {
  normalizeLot6Token,
  isActiveLot6Profile
} from '../utils/lot6PoleAccessUtils.js';
import {
  canAccessMestrePoleClient,
  canAccessPedagogyOrMestreClient
} from '../utils/mestriaPedagogyAccessUtils.js';
import { makeDemoError } from './demoLutherieSimulatorHelper.js';
import {
  handleDemoMestreAction,
  handleDemoPedagogyAction
} from './demoMestriaPedagogyHelper.js';

const MESTRE_ACTIONS = new Set([
  'save_repertoire_piece', 'update_repertoire_status', 'delete_repertoire_piece',
  'program_piece_in_event', 'save_mot_du_mestre', 'save_custom_categories',
  'toggle_repertoire_eleves', 'migrate_member_categories'
]);

const MEMBER_ACTIONS = new Set([
  'member_request_revision', 'member_save_parcours', 'member_save_aisance'
]);

/** Persiste en session Démo les actions personnelles d'un élève actif (hors sas). */
function handleDemoMemberPedagogyAction(action, payload, groupId, callerUid) {
  const parcoursPath = `users/${callerUid}/parcours`;

  if (action === 'member_request_revision') {
    const prev = getDemoDoc(parcoursPath, groupId) || {};
    setDemoDoc(parcoursPath, groupId, {
      userId: callerUid,
      groupId,
      revisionsDemandees: {
        ...(prev.revisionsDemandees || {}),
        [payload.pieceId]: payload.requested !== false
      }
    }, { merge: true });
    return { ok: true, demo: true, action, userId: callerUid };
  }

  if (action === 'member_save_parcours') {
    const prev = getDemoDoc(parcoursPath, groupId) || {};
    const patch = { userId: callerUid, groupId, updatedAt: new Date().toISOString() };
    if (payload.evaluations && typeof payload.evaluations === 'object') {
      patch.evaluations = { ...(prev.evaluations || {}), ...payload.evaluations };
    }
    if (payload.piecesProgress && typeof payload.piecesProgress === 'object') {
      patch.piecesProgress = { ...(prev.piecesProgress || {}), ...payload.piecesProgress };
    }
    setDemoDoc(parcoursPath, groupId, patch, { merge: true });

    if (Array.isArray(payload.quizHistoryEntries) && payload.quizHistoryEntries.length > 0) {
      const userDoc = getDemoDoc('users', callerUid) || {};
      const nextHistory = [...(userDoc.quizHistory || []), ...payload.quizHistoryEntries];
      updateDemoDoc('users', callerUid, { quizHistory: nextHistory });
    }
    if (payload.spacedRepetitionPatch && typeof payload.spacedRepetitionPatch === 'object') {
      setDemoDoc(`users/${callerUid}/spaced_repetition`, groupId, payload.spacedRepetitionPatch, { merge: true });
    }
    return { ok: true, demo: true, action, userId: callerUid, saved: true };
  }

  if (action === 'member_save_aisance') {
    const docId = String(payload.aisanceDocId || '').trim();
    if (!docId) {
      throw makeDemoError('invalid-argument', 'Identifiant aisanceDocId manquant (Mode Démo).');
    }
    const aisancePath = `users/${callerUid}/aisance`;
    const patch = {
      ...(payload.dataPatch || {}),
      userId: callerUid,
      groupId: normalizeLot6Token(groupId),
      lastUpdated: Date.now()
    };
    setDemoDoc(aisancePath, docId, patch, { merge: true });
    return { ok: true, demo: true, action, userId: callerUid, aisanceDocId: docId, saved: true };
  }

  return { ok: true, demo: true, action, userId: callerUid };
}

/** Point d'entrée Mode Démo de `manageMestriaPedagogy` (branché dans `functionsDemoAdapter.js`). */
export function simulateDemoMestriaPedagogy(payload = {}) {
  const action = String(payload?.action || '').trim();
  const demoUser = getDemoAuthUser();
  const profile = (demoUser?.uid && getDemoDoc('users', demoUser.uid)) || getDemoProfileData();
  const callerUid = String(demoUser?.uid || profile?.uid || '').trim();
  const isSysAdmin = profile?.isSystemAdmin === true;

  if (!isSysAdmin && !isActiveLot6Profile(profile)) {
    throw makeDemoError('permission-denied', 'Compte bloqué dans le sas ou inactif (Mode Démo).');
  }
  const groupId = String(payload?.groupId || profile?.groupId || '').trim();
  if (!isSysAdmin && (!groupId || normalizeLot6Token(groupId) !== normalizeLot6Token(profile?.groupId))) {
    throw makeDemoError('permission-denied', 'Association cible non autorisée (Mode Démo).');
  }

  if (MEMBER_ACTIONS.has(action)) {
    return handleDemoMemberPedagogyAction(action, payload, groupId, callerUid);
  }

  const assoc = groupId ? (getDemoDoc('associations', groupId) || {}) : {};
  const accessCtx = {
    profileData: profile,
    permissionsMatrice: assoc?.permissionsMatrice || null,
    tagsDisponibles: assoc?.tagsDisponibles || assoc?.tags || [],
    targetGroupId: groupId,
    serverMode: true
  };

  if (MESTRE_ACTIONS.has(action)) {
    if (!canAccessMestrePoleClient(accessCtx)) {
      throw makeDemoError('permission-denied', 'Droits Mestria requis (Mode Démo).');
    }
    return handleDemoMestreAction(action, payload, groupId, isSysAdmin);
  }

  if (!canAccessPedagogyOrMestreClient(accessCtx)) {
    throw makeDemoError('permission-denied', 'Droits Pédagogie requis (Mode Démo).');
  }
  return handleDemoPedagogyAction(action, payload, groupId, callerUid, isSysAdmin);
}
