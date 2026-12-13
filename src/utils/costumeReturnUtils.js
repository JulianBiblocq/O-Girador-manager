/**
 * Utilitaires sécurisés pour la déclaration de retour de costume post-événement
 * (`PostEventCostumeReturnModal`). Contrôle l'authentification, le sas d'onboarding
 * et la correspondance stricte du `groupId` avant toute écriture sur `events/{id}`.
 */

import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../firebase.js';
import { isDemoMode } from '../demo/demoManager.js';
import { isBlockedByOnboardingSas } from './wardrobePoleAccessUtils.js';

/** Résout une clé de traduction avec repli sûr si `t` n'est pas fourni. */
function tr(t, key, fallback) {
  return typeof t === 'function' ? t(key) || fallback : fallback;
}

/** Nettoie le paramètre `eventId` de l'URL après validation ou fermeture. */
export function cleanReturnEventUrlParam() {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.has('eventId')) {
      searchParams.delete('eventId');
      const cleanQuery = searchParams.toString() ? `?${searchParams.toString()}` : '';
      window.history.replaceState({ ...window.history.state, eventId: null }, '', window.location.pathname + cleanQuery);
    }
  } catch (err) {
    console.warn("PostEventCostumeReturnModal - Impossible de nettoyer l'URL :", err);
  }
}

/** Vérifie l'éligibilité locale et la correspondance stricte `groupId` puis met à jour `inscriptions`. */
export async function submitCostumeReturnDeclaration({
  event,
  userId,
  userEmail,
  groupId,
  profileData,
  selectedStatus,
  retoucheNote,
  t
}) {
  const effectiveGroupId = String(groupId || profileData?.groupId || '').trim();
  const isAuthenticated = Boolean(userId || auth?.currentUser?.uid) || isDemoMode();
  if (!isAuthenticated) {
    return { ok: false, error: tr(t, 'wardrobeUi.returnErrAuthRequired', 'Authentification requise.') };
  }
  if (!effectiveGroupId) {
    return { ok: false, error: tr(t, 'wardrobeUi.returnErrMissingGroup', "Identifiant d'association manquant.") };
  }
  if (isBlockedByOnboardingSas(profileData)) {
    return { ok: false, error: tr(t, 'wardrobeUi.returnErrOnboardingPending', "Compte en attente de validation.") };
  }
  if (selectedStatus === 'retouche' && !String(retoucheNote || '').trim()) {
    return { ok: false, error: tr(t, 'wardrobeUi.returnErrAlterationNoteRequired', "Merci d'indiquer la retouche nécessaire.") };
  }
  if (!event?.id) {
    return { ok: false, error: tr(t, 'wardrobeUi.returnErrMissingEvent', "Identifiant d'événement manquant.") };
  }

  const eventRef = doc(db, 'events', event.id);
  let eventGroupId = String(event?.groupId || '').trim();
  if (!eventGroupId) {
    const snap = await getDoc(eventRef);
    if (!snap.exists()) {
      return { ok: false, error: tr(t, 'wardrobeUi.returnErrEventNotFound', 'Événement introuvable.') };
    }
    eventGroupId = String(snap.data()?.groupId || '').trim();
  }
  if (!eventGroupId || eventGroupId.toLowerCase() !== effectiveGroupId.toLowerCase()) {
    return { ok: false, error: tr(t, 'wardrobeUi.returnErrCrossTenantDenied', "Accès refusé pour cette association.") };
  }

  const inscriptions = Array.isArray(event?.inscriptions) ? event.inscriptions : [];
  let matched = false;
  const lowerEmail = String(userEmail || '').toLowerCase();
  const updatedInscriptions = inscriptions.map((ins) => {
    const isTarget =
      (ins.userId && userId && ins.userId === userId) ||
      (ins.email && lowerEmail && ins.email.toLowerCase() === lowerEmail) ||
      (ins.userEmail && lowerEmail && ins.userEmail.toLowerCase() === lowerEmail);
    if (!isTarget) return ins;
    matched = true;
    return {
      ...ins,
      costumeStatus: selectedStatus,
      costumeDeclarationDate: new Date().toISOString(),
      costumeRetoucheNote: selectedStatus === 'retouche' ? retoucheNote.trim() : (ins.costumeRetoucheNote || '')
    };
  });

  if (!matched && userId) {
    updatedInscriptions.push({
      userId,
      status: 'present',
      costumeStatus: selectedStatus,
      costumeDeclarationDate: new Date().toISOString(),
      costumeRetoucheNote: selectedStatus === 'retouche' ? retoucheNote.trim() : ''
    });
  }

  await updateDoc(eventRef, { inscriptions: updatedInscriptions });
  return { ok: true };
}
