/**
 * Utilitaire pur de contrôle de clôture des inscriptions d'un événement.
 * Extrait de `useEventRSVP.js` (protocole Boy-Scout / loi anti-monolithe).
 */

/**
 * Vérifie si les inscriptions sont closes pour un événement.
 *
 * Règles :
 * 1. Si `dateLimiteInscription` est renseignée : clôture au passage de cette date
 *    (format `YYYY-MM-DD` jusqu'à 23h59:59 ou datetime ISO).
 * 2. Sinon : libre jusqu'à l'heure de début de l'événement (`event.date` ou `event.dateDebut`).
 *
 * @param {Object|string} eventOrDeadline Objet event ou chaîne dateLimiteInscription
 * @param {string|null} [fallbackEventStart=null] Date de début de l'événement si le premier argument est une chaîne
 * @returns {boolean} true si la date limite / heure de début est dépassée, false sinon
 */
export const checkRegistrationDeadlinePassed = (eventOrDeadline, fallbackEventStart = null) => {
  let deadline = null;
  let eventStart = null;

  if (eventOrDeadline && typeof eventOrDeadline === 'object') {
    deadline = eventOrDeadline.dateLimiteInscription;
    eventStart = eventOrDeadline.date || eventOrDeadline.dateDebut;
  } else {
    deadline = eventOrDeadline;
    eventStart = fallbackEventStart;
  }

  // 1. Date limite d'inscription explicite
  if (deadline) {
    const deadlineDate =
      typeof deadline === 'string' && deadline.length === 10
        ? new Date(`${deadline}T23:59:59`)
        : new Date(deadline);
    if (!isNaN(deadlineDate.getTime())) {
      return new Date() > deadlineDate;
    }
  }

  // 2. Absence de date limite : libre jusqu'à l'heure de début de l'événement
  if (eventStart) {
    const startDate = new Date(eventStart);
    if (!isNaN(startDate.getTime())) {
      return new Date() > startDate;
    }
  }

  return false;
};
