/**
 * Sous-module d'exécution locale (Mode Démo) des actions Mestria & Pédagogie pour `demoMestriaPedagogySimulator.js`.
 */

import { getDemoDoc, setDemoDoc, updateDemoDoc, deleteDemoDoc } from './demoManager.js';
import { normalizeLot6Token } from '../utils/lot6PoleAccessUtils.js';
import { makeDemoError, makeDemoId } from './demoLutherieSimulatorHelper.js';

/** Vérifie qu'un document Démo appartient bien au `groupId` cible (sauf Super-Admin). */
export function assertDemoSameGroup(docData, groupId, isSysAdmin, label) {
  if (isSysAdmin) return;
  if (!docData || normalizeLot6Token(docData.groupId) !== normalizeLot6Token(groupId)) {
    throw makeDemoError('permission-denied', `Accès cross-tenant refusé sur ce ${label} (Mode Démo).`);
  }
}

/** Exécute localement les actions Gestionnaire Pôle `mestre` en Mode Démo. */
export function handleDemoMestreAction(action, payload, groupId, isSysAdmin) {
  const repPath = `associations/${groupId}/repertoire`;
  if (action === 'save_repertoire_piece') {
    const id = String(payload.pieceId || makeDemoId('demo_piece')).trim();
    const record = { ...(payload.pieceData || {}), id, groupId, updatedAt: new Date().toISOString() };
    setDemoDoc(repPath, id, record, { merge: Boolean(payload.pieceId) });
    return { ok: true, demo: true, id };
  }
  if (action === 'update_repertoire_status') {
    const patch = { updatedAt: new Date().toISOString() };
    if (payload.statutSaison !== undefined) patch.statutSaison = payload.statutSaison;
    if (payload.etatValidation !== undefined) patch.etatValidation = payload.etatValidation;
    updateDemoDoc(repPath, payload.pieceId, patch);
    return { ok: true, demo: true, id: payload.pieceId, updates: patch };
  }
  if (action === 'delete_repertoire_piece') {
    deleteDemoDoc(repPath, payload.pieceId);
    return { ok: true, demo: true, deletedId: payload.pieceId };
  }
  if (action === 'program_piece_in_event') {
    const ev = getDemoDoc('events', payload.eventId);
    if (!ev) throw makeDemoError('not-found', 'Événement introuvable (Mode Démo).');
    assertDemoSameGroup(ev, groupId, isSysAdmin, 'événement');
    const patch = { setlist: payload.nextSetlist || [] };
    if (payload.dancadorChoreoId) {
      patch.dancadorChoreoIds = Array.from(new Set([...(ev.dancadorChoreoIds || []), payload.dancadorChoreoId]));
    }
    updateDemoDoc('events', payload.eventId, patch);
    return { ok: true, demo: true, eventId: payload.eventId };
  }
  if (action === 'save_mot_du_mestre') {
    setDemoDoc('associations', groupId, {
      motDuMestre: payload.motDuMestre || '',
      motDuMestreAuteur: payload.motDuMestreAuteur || '',
      motDuMestrePublie: payload.motDuMestrePublie !== false,
      motDuMestreActionText: payload.motDuMestreActionText || '',
      motDuMestreActionLink: payload.motDuMestreActionLink || ''
    }, { merge: true });
    return { ok: true, demo: true, action };
  }
  if (action === 'save_custom_categories') {
    setDemoDoc('associations', groupId, { customCategories: payload.customCategories || [] }, { merge: true });
    return { ok: true, demo: true, action };
  }
  if (action === 'toggle_repertoire_eleves') {
    const assoc = getDemoDoc('associations', groupId) || {};
    setDemoDoc('associations', groupId, {
      features: { ...(assoc.features || {}), repertoireEleves: Boolean(payload.enabled) }
    }, { merge: true });
    return { ok: true, demo: true, enabled: Boolean(payload.enabled) };
  }
  return { ok: true, demo: true, action, count: 0 };
}

/** Exécute localement les actions Gestionnaire Pôle `pedagogie` (ou `mestre`) en Mode Démo. */
export function handleDemoPedagogyAction(action, payload, groupId, callerUid, isSysAdmin) {
  if (action === 'save_quiz_settings') {
    const patch = {};
    if (payload.enabledModules) patch.enabledModules = payload.enabledModules;
    if (payload.quizConfig) patch.quizConfig = payload.quizConfig;
    if (payload.qcmGlobalConfig) patch.qcmGlobalConfig = payload.qcmGlobalConfig;
    if (payload.quizDistractors) patch.quizDistractors = payload.quizDistractors;
    setDemoDoc('associations', groupId, patch, { merge: true });
    return { ok: true, demo: true, action };
  }
  if (action === 'save_mestre_signal') {
    const id = String(payload.signalId || makeDemoId('demo_sig')).trim();
    if (payload.signalId) {
      const existing = getDemoDoc('mestre_signals', id);
      if (existing) assertDemoSameGroup(existing, groupId, isSysAdmin, 'signal');
    }
    const signal = { ...(payload.signalData || {}), id, groupId, mestreId: callerUid, updatedAt: new Date().toISOString() };
    setDemoDoc('mestre_signals', id, signal, { merge: Boolean(payload.signalId) });
    return { ok: true, demo: true, id, signal };
  }
  if (action === 'delete_mestre_signal') {
    const existing = getDemoDoc('mestre_signals', payload.signalId);
    if (existing) assertDemoSameGroup(existing, groupId, isSysAdmin, 'signal');
    deleteDemoDoc('mestre_signals', payload.signalId);
    return { ok: true, demo: true, deletedId: payload.signalId };
  }
  const notesPath = `associations/${groupId}/blocNotes`;
  if (action === 'create_pedagogy_note') {
    const id = String(payload.note?.id || makeDemoId('demo_note'));
    const note = { ...(payload.note || {}), id };
    setDemoDoc(notesPath, id, note);
    return { ok: true, demo: true, id, note };
  }
  if (action === 'delete_pedagogy_note') {
    deleteDemoDoc(notesPath, payload.noteId);
    return { ok: true, demo: true, deletedId: payload.noteId };
  }
  if (action === 'push_notes_to_rehearsal') {
    const ev = getDemoDoc('events', payload.eventId);
    if (ev) {
      assertDemoSameGroup(ev, groupId, isSysAdmin, 'événement');
      updateDemoDoc('events', payload.eventId, { setlist: [...(ev.setlist || []), ...(payload.items || [])] });
    }
    (payload.noteIds || []).forEach((nId) => deleteDemoDoc(notesPath, nId));
    return { ok: true, demo: true, eventId: payload.eventId };
  }
  return { ok: true, demo: true, action };
}
