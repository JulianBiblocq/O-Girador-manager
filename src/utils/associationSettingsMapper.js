/**
 * Helpers de normalisation des modules actifs et de la visibilité des onglets
 * membres lors du chargement d'un document `/associations/{groupId}`.
 */

/**
 * Normalise `enabledModules` avec rétrocompatibilité entre les anciens et nouveaux noms de pôles.
 *
 * @param {Object} raw Modules bruts lus depuis Firestore
 * @param {Object} defaults Valeurs par défaut de `DEFAULT_ENABLED_MODULES`
 * @returns {Object} Dictionnaire normalisé des modules actifs
 */
export function normalizeAssociationEnabledModules(raw = {}, defaults = {}) {
  const safeRaw = raw && typeof raw === 'object' ? raw : {};
  return {
    ...defaults,
    ...safeRaw,
    costumerie: safeRaw.costumerie !== undefined
      ? safeRaw.costumerie
      : (safeRaw.vestiaire !== undefined ? safeRaw.vestiaire : true),
    pedagogie: safeRaw.pedagogie !== undefined
      ? safeRaw.pedagogie
      : !(safeRaw.mestre === false && safeRaw.studioSocial === false),
    lutherie: safeRaw.lutherie !== undefined
      ? safeRaw.lutherie
      : (safeRaw.logistique !== undefined ? safeRaw.logistique : true),
    secretariat: safeRaw.secretariat !== undefined
      ? safeRaw.secretariat
      : (safeRaw.gouvernance !== undefined ? safeRaw.gouvernance : true)
  };
}

/**
 * Normalise la visibilité des onglets de l'espace membre (`memberTabsVisibility`).
 *
 * @param {Object} data Document Firestore `/associations/{groupId}`
 * @param {Object} defaults Valeurs par défaut de `DEFAULT_MEMBER_TABS_VISIBILITY`
 * @returns {Object} Visibilité normalisée des onglets membres
 */
export function normalizeAssociationMemberTabsVisibility(data = {}, defaults = {}) {
  const rawVis = data?.memberTabsVisibility || {};
  const rawMod = data?.enabledModules || {};
  const effectiveCostumerie = rawMod.costumerie !== undefined
    ? rawMod.costumerie
    : (rawMod.vestiaire !== undefined ? rawMod.vestiaire : true);

  return {
    ...defaults,
    ...rawVis,
    repertoire: rawVis.repertoire !== undefined
      ? Boolean(rawVis.repertoire)
      : (data?.features?.repertoireEleves === true),
    monParcours: rawVis.monParcours !== undefined
      ? Boolean(rawVis.monParcours)
      : (data?.enableIndividualProgression !== false && rawMod.monParcoursGlobal !== false),
    vestiaire: rawVis.vestiaire !== undefined
      ? Boolean(rawVis.vestiaire)
      : (data?.wardrobeMemberMode !== 'disabled' && effectiveCostumerie !== false)
  };
}
