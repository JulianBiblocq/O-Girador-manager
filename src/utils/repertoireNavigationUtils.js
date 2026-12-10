/**
 * Ouvre directement une fiche du Répertoire depuis n'importe quel écran (Agenda, Varal, etc.).
 * Nettoie l'éventuel paramètre eventId, bascule vers le pupitre Répertoire et sélectionne la pièce.
 *
 * @param {string} pieceId - Identifiant de la fiche Répertoire cible
 * @param {Object} [options={}] - Options de navigation
 * @param {Object|null} [options.piece=null] - Objet morceau complet optionnel
 * @param {Function|null} [options.onBeforeNavigate=null] - Callback exécuté avant bascule (ex. fermeture fiche événement)
 * @param {Function|null} [options.onNavigateToView=null] - Callback de routage SPA interne optionnel
 */
export function openPieceInRepertoire(pieceId, options = {}) {
  if (!pieceId || typeof window === 'undefined') return;

  const {
    piece = null,
    onBeforeNavigate = null,
    onNavigateToView = null
  } = options || {};

  if (typeof onBeforeNavigate === 'function') {
    onBeforeNavigate();
  }

  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('eventId');
    url.searchParams.set('tab', 'repertoire');
    url.searchParams.set('pieceId', pieceId);
    window.history.pushState(
      { ...(window.history.state || {}), eventId: null, tab: 'repertoire', pieceId },
      '',
      url.toString()
    );
  } catch {
    // Ignorer si l'API History est indisponible
  }

  window.dispatchEvent(
    new CustomEvent('open-repertoire-piece', {
      detail: { pieceId, piece }
    })
  );

  if (typeof onNavigateToView === 'function') {
    onNavigateToView('repertoire', { pieceId });
  }
}
