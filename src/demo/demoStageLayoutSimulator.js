/**
 * Simulation locale (Mode Démo) de la callable `saveEventStageLayout`.
 * Met à jour `stageLayout` et `isStageLayoutPublished` dans le magasin local
 * `demoManager` sans aucun appel réseau Cloud Function.
 */

import { getDemoDoc, updateDemoDoc } from './demoManager.js';

/**
 * Simule localement l'enregistrement et/ou la publication d'un plan de scène.
 *
 * @param {Object} payload Charge utile transmise par le client
 * @returns {Object} Réponse conforme au contrat serveur `saveEventStageLayout`
 */
export function simulateDemoStageLayoutSave(payload = {}) {
  const eventId = String(payload?.eventId || '').trim();
  if (!eventId) {
    throw new Error("Identifiant d'événement manquant (Mode Démo).");
  }
  const demoEvent = getDemoDoc('events', eventId);
  if (!demoEvent) {
    throw new Error('Événement introuvable (Mode Démo).');
  }

  const patch = { updatedAt: new Date().toISOString() };
  if (payload.stageLayout !== undefined) {
    patch.stageLayout = payload.stageLayout;
  }
  if (typeof payload.isStageLayoutPublished === 'boolean') {
    patch.isStageLayoutPublished = payload.isStageLayoutPublished;
  }

  updateDemoDoc('events', eventId, patch);
  return {
    ok: true,
    demo: true,
    eventId,
    isStageLayoutPublished: typeof payload.isStageLayoutPublished === 'boolean'
      ? payload.isStageLayoutPublished
      : Boolean(demoEvent.isStageLayoutPublished)
  };
}
