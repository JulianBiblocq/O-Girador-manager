/**
 * Utilitaires partagés pour l'administration des membres et des étiquettes (Lot 7.3-A).
 */

/**
 * Supprime l'entrée brouillon d'un utilisateur donné sur une liste de setters React.
 *
 * @param {string} targetUserId Identifiant de l'utilisateur
 * @param {Array<Function>} setters Liste de setters React d'objets indexés par `userId`
 */
export function clearUserDraftMaps(targetUserId, setters = []) {
  setters.forEach((setter) => {
    setter((prev) => {
      const copy = { ...prev };
      delete copy[targetUserId];
      return copy;
    });
  });
}

/**
 * Vérifie si une entrée de tag d'un membre correspond à une étiquette normalisée cible.
 *
 * @param {string|Object} userTag Étiquette brute portée par le membre
 * @param {Object} targetTag Objet étiquette normalisé (`{ id, nomM, nomF }`)
 * @returns {boolean}
 */
export function matchesMemberTagEntry(userTag, targetTag) {
  if (!userTag || !targetTag) return false;
  const targetId = String(targetTag.id || '').toLowerCase().trim();
  const targetNomM = String(targetTag.nomM || '').toLowerCase().trim();
  const targetNomF = String(targetTag.nomF || '').toLowerCase().trim();

  const uTagStr = typeof userTag === 'string'
    ? userTag.toLowerCase().trim()
    : String(userTag.id || userTag.nomM || userTag.nom || '').toLowerCase().trim();

  return (
    Boolean(targetId && uTagStr === targetId) ||
    Boolean(targetNomM && uTagStr === targetNomM) ||
    Boolean(targetNomF && uTagStr === targetNomF)
  );
}

/**
 * Indique si un membre possède l'étiquette normalisée cible (par identifiant ou variante de genre).
 *
 * @param {Object} member Document membre
 * @param {Object} tag Objet étiquette normalisé
 * @returns {boolean}
 */
export function isMemberCarrierOfTag(member, tag) {
  if (!Array.isArray(member?.tags) || !tag) return false;
  return member.tags.some((userTag) => matchesMemberTagEntry(userTag, tag));
}
