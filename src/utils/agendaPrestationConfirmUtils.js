/**
 * Micro-helper pur (sans import Firebase) pour identifier les prestations
 * officiellement confirmées et construire le patch de confirmation propre.
 */

/**
 * Retire le préfixe visuel `[OPTION] - ` en tête de titre d'événement.
 *
 * @param {string} title Titre brut de l'événement
 * @returns {string} Titre nettoyé
 */
export function stripPrestationOptionPrefix(title = '') {
  return String(title || '').replace(/^\[OPTION\]\s*[-–—:]?\s*/i, '').trim();
}

/**
 * Retourne `true` exclusivement si l'événement est une prestation confirmée
 * et n'est plus une option. Retourne toujours `false` pour les autres types
 * (répétition, atelier, stage, réunion, autre) ou les statuts non confirmés.
 *
 * @param {Object|null|undefined} event Document événement Agenda
 * @returns {boolean}
 */
export function isConfirmedPrestationEvent(event) {
  return Boolean(
    event &&
    typeof event === 'object' &&
    event.type === 'prestation' &&
    event.status === 'confirme' &&
    !event.isOption
  );
}

/**
 * Construit le patch propre de passage au statut confirmé :
 * - force `status: 'confirme'` et `isOption: false` ;
 * - positionne `wasConfirmedLater: true` si l'événement était en attente ou en option ;
 * - nettoie le préfixe `[OPTION] - ` sur `titre` s'il était présent.
 *
 * @param {Object} event Document événement Agenda
 * @returns {Object} Patch de mise à jour Firestore
 */
export function buildConfirmedEventStatusPatch(event = {}) {
  const patch = {
    status: 'confirme',
    isOption: false
  };

  if (event?.status === 'a_confirmer' || event?.isOption === true) {
    patch.wasConfirmedLater = true;
  }

  if (typeof event?.titre === 'string' && event.titre) {
    const cleaned = stripPrestationOptionPrefix(event.titre);
    if (cleaned !== event.titre) {
      patch.titre = cleaned;
    }
  }

  return patch;
}

/**
 * Formate la date d'une prestation pour l'affichage dans la modale de confirmation.
 *
 * @param {Object} event Document événement Agenda
 * @param {string} locale Code langue (`'fr'` ou `'pt'`)
 * @returns {string} Libellé de date localisé ou chaîne vide
 */
export function formatPrestationModalDate(event = {}, locale = 'fr') {
  const rawDate = event?.date || event?.dateDebut || '';
  const dateObj = rawDate ? new Date(rawDate) : null;
  if (!dateObj || Number.isNaN(dateObj.getTime())) return '';
  return dateObj.toLocaleDateString(String(locale).startsWith('pt') ? 'pt-BR' : 'fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}
