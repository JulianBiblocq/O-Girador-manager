/**
 * Bus événementiel léger pour déclencher un toast Cordel non bloquant depuis n'importe quel
 * composant React, hook métier ou utilitaire asynchrone (remplacement global des `alert()`).
 */

export const CORDEL_TOAST_EVENT = 'og-cordel-toast';

/**
 * Affiche un bandeau toast Cordel flottant non bloquant (`success` | `error` | `info`).
 *
 * @param {string} text - Message localisé à afficher à l'utilisateur
 * @param {'info'|'success'|'error'} [tone='info'] - Tonalité sémantique Cordel
 * @param {number} [durationMs=4200] - Durée d'affichage automatique en millisecondes
 */
export function showCordelToast(text, tone = 'info', durationMs = 4200) {
  if (!text || typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(CORDEL_TOAST_EVENT, {
      detail: {
        text: String(text),
        tone,
        durationMs
      }
    })
  );
}
