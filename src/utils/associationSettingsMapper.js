/**
 * Helpers de normalisation des modules actifs et de la visibilité des onglets
 * membres lors du chargement d'un document `/associations/{groupId}`.
 */

/**
 * Normalise `enabledModules` avec synchronisation cohérente :
 * - `costumerie` <-> `vestiaire` (lecture et écriture)
 * - `mestre` indépendant de `pedagogie` (défaut `true`)
 * - `vitrine` synchronisé avec `satelliteApps.vitrine` / `ecosystemAccess.vitrine`
 * - `monParcoursGlobal` synchronisé avec `memberTabsVisibility.monParcours`
 * - Nettoyage silencieux de la clé morte `monParcoursAtelier` sans casser les documents historiques
 */
export function normalizeAssociationEnabledModules(raw = {}, defaults = {}, assocContext = {}) {
  const safeRaw = raw && typeof raw === 'object' ? raw : {};
  const effectiveCostumerie = safeRaw.costumerie !== undefined
    ? Boolean(safeRaw.costumerie)
    : (safeRaw.vestiaire !== undefined ? Boolean(safeRaw.vestiaire) : true);

  const satVitrine = assocContext?.satelliteApps?.vitrine ?? assocContext?.ecosystemAccess?.vitrine;
  const effectiveVitrine = satVitrine !== undefined
    ? (satVitrine !== false && safeRaw.vitrine !== false)
    : (safeRaw.vitrine !== false);

  const visMonParcours = assocContext?.memberTabsVisibility?.monParcours;
  const effectiveMonParcours = visMonParcours !== undefined
    ? Boolean(visMonParcours)
    : (safeRaw.monParcoursGlobal !== false);

  const normalized = {
    ...defaults,
    ...safeRaw,
    costumerie: effectiveCostumerie,
    vestiaire: effectiveCostumerie,
    mestre: safeRaw.mestre !== undefined ? Boolean(safeRaw.mestre) : true,
    pedagogie: safeRaw.pedagogie !== undefined
      ? Boolean(safeRaw.pedagogie)
      : !(safeRaw.mestre === false && safeRaw.studioSocial === false),
    lutherie: safeRaw.lutherie !== undefined
      ? Boolean(safeRaw.lutherie)
      : (safeRaw.logistique !== undefined ? Boolean(safeRaw.logistique) : true),
    secretariat: safeRaw.secretariat !== undefined
      ? Boolean(safeRaw.secretariat)
      : (safeRaw.gouvernance !== undefined ? Boolean(safeRaw.gouvernance) : true),
    vitrine: effectiveVitrine,
    monParcoursGlobal: effectiveMonParcours
  };

  delete normalized.monParcoursAtelier;
  return normalized;
}

/**
 * Normalise la visibilité des onglets de l'espace membre (`memberTabsVisibility`).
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
      : (rawMod.monParcoursGlobal !== false && data?.enableIndividualProgression !== false),
    vestiaire: rawVis.vestiaire !== undefined
      ? Boolean(rawVis.vestiaire)
      : (data?.wardrobeMemberMode !== 'disabled' && effectiveCostumerie !== false)
  };
}

/**
 * Normalise la configuration e-mail SaaS et les identifiants publics non-secrets Brevo (`brevoDiffusionListId`).
 */
export function mapEmailSettingsFromDoc(data = {}, prev = {}) {
  return {
    emailSenderName: data.emailSenderName !== undefined ? data.emailSenderName : '',
    emailReplyTo: data.emailReplyTo !== undefined ? data.emailReplyTo : '',
    emailDeliveryMode: data.emailDeliveryMode || 'ogirador',
    emailConnectionType: data.emailConnectionType || 'api',
    emailApiProvider: data.emailApiProvider || 'brevo',
    smtpHost: data.smtpHost || '',
    smtpPort: data.smtpPort || 587,
    smtpUser: data.smtpUser || '',
    smtpSecure: data.smtpSecure || 'tls',
    customEmailDomain: data.customEmailDomain || '',
    brevoDiffusionListId: data.brevoDiffusionListId !== undefined
      ? String(data.brevoDiffusionListId || '')
      : String(prev?.brevoDiffusionListId || ''),
    defaultDropUrl: data.defaultDropUrl || ''
  };
}
