/**
 * Utilitaires purs pour la résolution bilingue des intitulés d'articles
 * et la construction du payload d'une demande de commande groupée.
 */

export const FREE_REQUEST_VALUE = 'Hors catalogue / Demande libre';

/**
 * Résout le libellé traduit d'un article à partir du dictionnaire actif `t('widgetCommandes.articles')`.
 *
 * @param {string} articleKey Nom technique de l'article enregistré
 * @param {Function} t Fonction de traduction active
 * @returns {string}
 */
export function resolveOrderArticleLabel(articleKey, t) {
  if (!articleKey) return '';
  const dict = t('widgetCommandes.articles');
  if (dict && typeof dict === 'object' && typeof dict[articleKey] === 'string') {
    return dict[articleKey];
  }
  return articleKey;
}

/**
 * Construit le payload Firestore normalisé d'une demande adhérent pour une campagne ouverte.
 *
 * @param {Object} params Paramètres de la demande
 * @returns {Object} Document prêt pour `campaignRequests`
 */
export function buildOrderRequestPayload({
  openCampaign,
  groupId,
  user,
  profileData,
  catalog,
  article,
  selectedTaille,
  quantite,
  notes,
  suggestion,
  isPersonalOrder,
  t,
  tRole
}) {
  let finalNotes = notes.trim();
  const artObj = catalog.find((item) => item.nom === article);
  const sizePrefix = t('ordersUi.sizeNotePrefix');

  if (selectedTaille) {
    finalNotes = finalNotes ? `${sizePrefix} : ${selectedTaille} - ${finalNotes}` : `${sizePrefix} : ${selectedTaille}`;
  } else if ((article === 'T-shirt Homme' || article === 'T-shirt Femme') && !finalNotes) {
    finalNotes = `${sizePrefix} : ${profileData?.tailleTshirt || 'M'}`;
  }

  return {
    campaignId: openCampaign.id,
    groupId,
    userId: user.uid,
    userName: `${profileData?.prenom || tRole('batuqueiro', profileData?.genre)} ${profileData?.nom || ''}`,
    article,
    quantite: parseInt(quantite, 10) || 1,
    notes: finalNotes,
    suggestion: suggestion.trim() || '',
    isPersonalOrder,
    status: 'pending',
    userRole: profileData?.role || 'batuqueiro',
    isSuggestion: !isPersonalOrder,
    prix: artObj ? (parseFloat(artObj.prix) || 0) : 0,
    taille: selectedTaille || null
  };
}
