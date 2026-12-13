/**
 * Service client centralisé du Lot 7.2 pour toutes les mutations Mestria, Pédagogie
 * et Élève actif via la Cloud Function callable `manageMestriaPedagogy`.
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';

/** Exécute une action sur la callable `manageMestriaPedagogy` (invoker injectable en test). */
export async function callManageMestriaPedagogy(payload, customInvoker = null) {
  if (typeof customInvoker === 'function') {
    const res = await customInvoker(payload);
    return res?.data !== undefined ? res.data : res;
  }
  const callable = httpsCallable(functions, 'manageMestriaPedagogy');
  const res = await callable(payload);
  return res?.data || {};
}

// --- A. Actions Gestionnaire Pôle Mestria ---

/** Crée ou met à jour un morceau dans `associations/{groupId}/repertoire`. */
export const saveRepertoirePiece = ({ groupId, pieceId = null, pieceData }, invoker) =>
  callManageMestriaPedagogy({ action: 'save_repertoire_piece', groupId, pieceId, pieceData }, invoker);

/** Met à jour le statut de saison (`statutSaison`) ou la maturité (`etatValidation`) d'un morceau. */
export const updateRepertoireStatus = ({ groupId, pieceId, statutSaison, etatValidation }, invoker) =>
  callManageMestriaPedagogy({
    action: 'update_repertoire_status',
    groupId,
    pieceId,
    statutSaison,
    etatValidation
  }, invoker);

/** Supprime un morceau du répertoire associatif. */
export const deleteRepertoirePiece = ({ groupId, pieceId }, invoker) =>
  callManageMestriaPedagogy({ action: 'delete_repertoire_piece', groupId, pieceId }, invoker);

/** Programme un morceau dans le fil conducteur d'un événement futur du même `groupId`. */
export const programPieceInEvent = ({ groupId, eventId, nextSetlist, dancadorChoreoId = null }, invoker) =>
  callManageMestriaPedagogy({
    action: 'program_piece_in_event',
    groupId,
    eventId,
    nextSetlist,
    dancadorChoreoId
  }, invoker);

/** Enregistre le Mot du Mestre sur `associations/{groupId}`. */
export const saveMotDuMestre = ({
  groupId,
  motDuMestre,
  motDuMestreAuteur,
  motDuMestrePublie,
  motDuMestreActionText,
  motDuMestreActionLink
}, invoker) =>
  callManageMestriaPedagogy({
    action: 'save_mot_du_mestre',
    groupId,
    motDuMestre,
    motDuMestreAuteur,
    motDuMestrePublie,
    motDuMestreActionText,
    motDuMestreActionLink
  }, invoker);

/** Enregistre les catégories personnalisées de pratique sur `associations/{groupId}`. */
export const saveCustomCategories = ({ groupId, customCategories }, invoker) =>
  callManageMestriaPedagogy({ action: 'save_custom_categories', groupId, customCategories }, invoker);

/** Synchronise rétroactivement les catégories sur les fiches membres du groupe. */
export const migrateMemberCategories = ({ groupId, categories, renameMap = null }, invoker) =>
  callManageMestriaPedagogy({ action: 'migrate_member_categories', groupId, categories, renameMap }, invoker);

/** Active ou masque le répertoire côté adhérents (`features.repertoireEleves`). */
export const toggleRepertoireEleves = ({ groupId, enabled }, invoker) =>
  callManageMestriaPedagogy({ action: 'toggle_repertoire_eleves', groupId, enabled }, invoker);

// --- B. Actions Gestionnaire Pôle Pédagogie (ou Mestria) ---

/** Sauvegarde les réglages Quiz, cartes actives, axes QCM ou banque de leurres. */
export const saveQuizSettings = ({
  groupId,
  enabledModules,
  quizConfig,
  qcmGlobalConfig,
  quizDistractors
}, invoker) =>
  callManageMestriaPedagogy({
    action: 'save_quiz_settings',
    groupId,
    enabledModules,
    quizConfig,
    qcmGlobalConfig,
    quizDistractors
  }, invoker);

/** Crée ou met à jour un signal dans `mestre_signals` (forcé sur `groupId`). */
export const saveMestreSignal = ({ groupId, signalId = null, signalData }, invoker) =>
  callManageMestriaPedagogy({ action: 'save_mestre_signal', groupId, signalId, signalData }, invoker);

/** Supprime un signal dans `mestre_signals` (vérification stricte `groupId`). */
export const deleteMestreSignal = ({ groupId, signalId }, invoker) =>
  callManageMestriaPedagogy({ action: 'delete_mestre_signal', groupId, signalId }, invoker);

/** Épingle une note pédagogique dans `associations/{groupId}/blocNotes`. */
export const createPedagogyNote = ({ groupId, note }, invoker) =>
  callManageMestriaPedagogy({ action: 'create_pedagogy_note', groupId, note }, invoker);

/** Supprime une note dans `associations/{groupId}/blocNotes`. */
export const deletePedagogyNote = ({ groupId, noteId }, invoker) =>
  callManageMestriaPedagogy({ action: 'delete_pedagogy_note', groupId, noteId }, invoker);

/** Transfère des points pédagogiques dans la setlist d'une répétition et nettoie les notes source. */
export const pushNotesToRehearsal = ({ groupId, eventId, items, noteIds = [] }, invoker) =>
  callManageMestriaPedagogy({ action: 'push_notes_to_rehearsal', groupId, eventId, items, noteIds }, invoker);

/** Réinitialise les auto-évaluations de saison de la troupe. */
export const resetGroupEvaluations = ({ groupId }, invoker) =>
  callManageMestriaPedagogy({ action: 'reset_group_evaluations', groupId }, invoker);

/** Met à jour les métadonnées pédagogiques autorisées sur un preset du même groupe. */
export const updatePresetPedagogyMeta = ({ groupId, presetId, meta }, invoker) =>
  callManageMestriaPedagogy({ action: 'update_preset_pedagogy_meta', groupId, presetId, meta }, invoker);

// --- C. Actions Élève / Membre actif (hors sas) ---

/** Bascule une demande élève « Demander à réviser » (parcours + optionnellement blocNotes). */
export const memberRequestRevision = ({
  groupId,
  pieceId,
  pieceTitle = '',
  requested = true,
  notifyNotepad = false
}, invoker) =>
  callManageMestriaPedagogy({
    action: 'member_request_revision',
    groupId,
    pieceId,
    pieceTitle,
    requested,
    notifyNotepad
  }, invoker);

/** Enregistre le confort, stade vocal ou résultat de quiz personnel d'un élève actif. */
export const memberSaveParcours = ({
  groupId,
  evaluations,
  piecesProgress,
  quizHistoryEntries,
  spacedRepetitionPatch
}, invoker) =>
  callManageMestriaPedagogy({
    action: 'member_save_parcours',
    groupId,
    evaluations,
    piecesProgress,
    quizHistoryEntries,
    spacedRepetitionPatch
  }, invoker);

/** Enregistre un palier d'aisance personnel (`stagesCompleted`, `reflexes`, `conducteurs`). */
export const memberSaveAisance = ({ groupId, aisanceDocId, dataPatch }, invoker) =>
  callManageMestriaPedagogy({ action: 'member_save_aisance', groupId, aisanceDocId, dataPatch }, invoker);
