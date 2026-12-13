/**
 * Utilitaires pour la configuration des types d'événements dans l'Agenda
 * Fournit les fonctions de résolution de presets par défaut, détection d'émojis
 * et génération de résumés textuels pour les fiches et accordéons.
 */

/**
 * Retourne l'émoji représentatif selon l'intitulé du type d'événement.
 * 
 * @param {string} type Identifiant ou libellé du type
 * @returns {string} Émoji
 */
export function getEventTypeEmoji(type = '') {
  const normalized = String(type).trim().toLowerCase();
  if (['prestation', 'concert', 'spectacle', 'festival', 'parade'].includes(normalized)) return '🎭';
  if (normalized.includes('repetition') || normalized.includes('répétition')) return '🥁';
  if (normalized.includes('stage')) return '🥋';
  if (normalized.includes('atelier') || normalized.includes('lutherie')) return '🛠️';
  if (normalized.includes('reunion') || normalized.includes('réunion') || normalized.includes('assemblee')) return '📋';
  return '📅';
}

/**
 * Résout la configuration effective avec des valeurs par défaut intelligentes selon la nature du type.
 * 
 * @param {string} type Nom du type
 * @param {object} rawConfig Configuration brute enregistrée
 * @returns {object} Configuration résolue
 */
export function resolveTypeEffectiveConfig(type = '', rawConfig = {}) {
  const norm = String(type).trim().toLowerCase();
  const isPresta = ['prestation', 'concert', 'spectacle', 'festival', 'parade', 'deambulation', 'déambulation', 'cortège', 'cortejo', 'carnaval'].some(k => norm.includes(k));
  const isRepet = norm.includes('repetition') || norm.includes('répétition');
  const isStage = norm.includes('stage');
  const isAtelier = norm.includes('atelier');
  const isReunion = norm.includes('reunion') || norm.includes('réunion');
  const isVolEvent = isPresta || isStage || ['evenement', 'événement', 'forum', 'fete', 'fête'].some((k) => norm.includes(k));

  return {
    enableVolunteers: rawConfig.enableVolunteers !== undefined
      ? Boolean(rawConfig.enableVolunteers)
      : (rawConfig.agendaEnableVolunteerShifts !== undefined
        ? Boolean(rawConfig.agendaEnableVolunteerShifts)
        : (!isRepet && !isReunion && !isAtelier && isVolEvent)),
    enableRoadbook: rawConfig.enableRoadbook !== undefined
      ? Boolean(rawConfig.enableRoadbook)
      : (isPresta || isStage),
    activerRecolteMedias: rawConfig.activerRecolteMedias !== undefined
      ? Boolean(rawConfig.activerRecolteMedias)
      : isPresta,
    enableVideoDrop: rawConfig.enableVideoDrop !== undefined
      ? Boolean(rawConfig.enableVideoDrop)
      : (rawConfig.activerDepotVideo !== undefined
        ? Boolean(rawConfig.activerDepotVideo)
        : (isAtelier || isRepet || isStage)),
    activerDepotVideo: rawConfig.activerDepotVideo !== undefined
      ? Boolean(rawConfig.activerDepotVideo)
      : (rawConfig.enableVideoDrop !== undefined
        ? Boolean(rawConfig.enableVideoDrop)
        : (isAtelier || isRepet || isStage)),
    enableStageLayout: rawConfig.enableStageLayout !== undefined
      ? Boolean(rawConfig.enableStageLayout)
      : (rawConfig.agendaEnableStageLayout !== undefined
        ? Boolean(rawConfig.agendaEnableStageLayout)
        : (isPresta || isStage)),
    enableRevisionProgram: rawConfig.enableRevisionProgram !== undefined
      ? Boolean(rawConfig.enableRevisionProgram)
      : (rawConfig.agendaEnableRevisionProgram !== undefined
        ? Boolean(rawConfig.agendaEnableRevisionProgram)
        : (isRepet || isStage || isPresta)),
    enableCarpool: rawConfig.enableCarpool !== undefined
      ? Boolean(rawConfig.enableCarpool)
      : (!isReunion && !isAtelier),
    includesPercussion: rawConfig.includesPercussion !== undefined
      ? Boolean(rawConfig.includesPercussion)
      : !isReunion,
    includesDance: rawConfig.includesDance !== undefined
      ? Boolean(rawConfig.includesDance)
      : (isPresta || isRepet || isStage),
    requiresValidation: rawConfig.requiresValidation !== undefined
      ? Boolean(rawConfig.requiresValidation)
      : false,
    hasCommissionsByDefault: rawConfig.hasCommissionsByDefault !== undefined
      ? Boolean(rawConfig.hasCommissionsByDefault)
      : (isPresta || isStage),
    defaultDeadlineHours: rawConfig.defaultDeadlineHours !== undefined
      ? rawConfig.defaultDeadlineHours
      : '',
    defaultDropUrl: rawConfig.defaultDropUrl || '',
    defaultStartTime: rawConfig.defaultStartTime || '20:00',
    defaultEndTime: rawConfig.defaultEndTime || '22:00',
    defaultDanceStartTime: rawConfig.defaultDanceStartTime || '19:00',
    defaultDanceEndTime: rawConfig.defaultDanceEndTime || '20:00'
  };
}

/**
 * Construit la liste textuelle résumée des modules activés pour l'en-tête replié.
 * 
 * @param {object} config Configuration résolue
 * @returns {string} Résumé avec puces
 */
export function buildConfigSummary(config = {}) {
  const badges = [];
  if (config.defaultStartTime && config.defaultEndTime) {
    badges.push(`🕒 ${config.defaultStartTime}-${config.defaultEndTime}`);
  }
  if (config.enableRoadbook) badges.push('📄 Feuille de route');
  if (config.activerRecolteMedias) badges.push('📸 Photos');
  if (config.enableVideoDrop || config.activerDepotVideo) badges.push('📹 Vidéos');
  if (config.enableStageLayout) badges.push('📐 Plan de scène');
  if (config.enableRevisionProgram) badges.push('🎵 Sequenciador');
  if (config.enableCarpool) badges.push('🚗 Covoit');
  if (config.includesPercussion) badges.push('🥁 Percu');
  if (config.includesDance) badges.push('💃 Danse');
  if (config.hasCommissionsByDefault) badges.push('🎪 Commissions');
  if (config.enableVolunteers) badges.push('🤝 Bénévoles');
  if (config.requiresValidation) badges.push('🔒 Valid. admin');
  if (config.defaultDeadlineHours && Number(config.defaultDeadlineHours) > 0) {
    badges.push(`⏳ Délai ${config.defaultDeadlineHours}h`);
  }

  if (badges.length === 0) return 'Aucun module par défaut';
  return badges.join(' • ');
}

/**
 * Construit le modèle de configuration par défaut pour un nouveau type d'événement ajouté dans l'Agenda.
 *
 * @param {string} cleanType - Libellé normalisé du nouveau type d'événement
 * @returns {object} Configuration complète du modèle d'événement
 */
export function buildNewEventTypeConfig(cleanType = '') {
  const isPresta = ['prestation', 'concert', 'spectacle', 'festival', 'parade', 'deambulation', 'déambulation', 'cortège', 'cortejo', 'carnaval', 'rue'].some((k) => cleanType.includes(k));
  const isRepet = cleanType.includes('repetition') || cleanType.includes('répétition');
  const isStage = cleanType.includes('stage');
  const isAtelier = cleanType.includes('atelier');
  const isReunion = cleanType.includes('reunion') || cleanType.includes('réunion');
  const enableVol = !isRepet && !isReunion && !isAtelier && (isPresta || isStage || ['evenement', 'événement', 'forum', 'fete', 'fête'].some((k) => cleanType.includes(k)));

  return {
    enableVolunteers: enableVol, enableRoadbook: isPresta || isStage, activerRecolteMedias: isPresta,
    enableVideoDrop: isAtelier || isRepet || isStage, activerDepotVideo: isAtelier || isRepet || isStage,
    enableStageLayout: isPresta || isStage, agendaEnableStageLayout: isPresta || isStage,
    enableRevisionProgram: !isReunion, agendaEnableRevisionProgram: !isReunion,
    enableCarpool: !isReunion && !isAtelier, agendaEnableCarpool: !isReunion && !isAtelier,
    includesPercussion: !isReunion, includesDance: isPresta || isRepet || isStage, requiresValidation: false,
    defaultDeadlineHours: '', defaultDropUrl: '', defaultStartTime: '20:00', defaultEndTime: '22:00',
    defaultDanceStartTime: '19:00', defaultDanceEndTime: '20:00', agendaRequireInstrument: false,
    agendaEnableMaybeStatus: true, agendaEnableFinance: true, agendaEnableInscriptions: true,
    agendaEnableImage: true, agendaEnableOrdreDuJour: isReunion, agendaEnableAdresse: true,
    agendaEnableUrl: true, agendaEnableVolunteerShifts: enableVol, isPublic: isPresta,
    hasCommissionsByDefault: isPresta || isStage
  };
}
