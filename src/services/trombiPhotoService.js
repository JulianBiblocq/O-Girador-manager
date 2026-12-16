/**
 * Service client pour la Cloud Function `manageTrombinoscopePhoto`.
 * Bloque toute écriture réelle lorsque le Simulateur de vue est actif hors Mode Démo.
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';
import { isDemoMode } from '../demo/demoManager.js';

const DEFAULT_SIM_BLOCK_MSG =
  'Action bloquée en mode Simulateur de vue (aucune écriture réelle).';

/**
 * Exécute une action `manageTrombinoscopePhoto` (avec garde Simulateur de vue et invoker injectable en test).
 */
export async function callManageTrombinoscopePhoto(
  payload,
  { isSimulating = false, showToast = null, blockedMessage = null, invoker = null } = {}
) {
  if (isSimulating && !isDemoMode()) {
    if (typeof showToast === 'function') {
      showToast(blockedMessage || DEFAULT_SIM_BLOCK_MSG, 'warning');
    }
    return {
      ok: false,
      blocked: true,
      reason: 'simulation-write-blocked'
    };
  }

  if (typeof invoker === 'function') {
    const res = await invoker(payload);
    return res?.data !== undefined ? res.data : res;
  }

  const callable = httpsCallable(functions, 'manageTrombinoscopePhoto');
  const res = await callable(payload);
  return res?.data || {};
}

/**
 * Téléverse ou remplace le portrait d'un membre du Trombinoscope.
 */
export function uploadMemberTrombiPhoto({ targetUid, imageBase64, ...options }) {
  return callManageTrombinoscopePhoto(
    { action: 'uploadPhoto', targetUid, imageBase64 },
    options
  );
}

/**
 * Retire le portrait actuel d'un membre du Trombinoscope.
 */
export function removeMemberTrombiPhoto({ targetUid, ...options }) {
  return callManageTrombinoscopePhoto(
    { action: 'removePhoto', targetUid },
    options
  );
}

/**
 * Active ou désactive le statut « Rester sans photo » pour un membre.
 */
export function setMemberTrombiPhotoOptOut({ targetUid, optOut, ...options }) {
  return callManageTrombinoscopePhoto(
    { action: 'setPhotoOptOut', targetUid, optOut: Boolean(optOut) },
    options
  );
}

export const uploadTrombiPhoto = uploadMemberTrombiPhoto;
export const removeTrombiPhoto = removeMemberTrombiPhoto;
export const setTrombiPhotoOptOut = setMemberTrombiPhotoOptOut;
