/**
 * Orchestrateur des charges utiles scopées par onglet (`config-*`) pour la callable
 * `manageAssociationConfig` (`save_config_section` — Lot 9.1).
 * Empêche toute fuite de champs hors périmètre et respecte le Verrou Anti-Escalade Exécutif.
 */

import {
  buildIdentityConfigPayload,
  buildProfileConfigPayload,
  buildAgendaConfigPayload
} from './associationConfigCorePayloads.js';

const TAB_TO_SAVE_SCOPE = {
  identity: 'config-identity',
  organisation: 'config-profile',
  profile: 'config-profile',
  agenda: 'config-agenda',
  comms: 'config-comms',
  modules: 'config-modules',
  security: 'config-security',
  'public-theme': 'vitrine'
};

/** Traduit l'onglet actif de `AssociationSettings` vers le périmètre de sauvegarde serveur. */
export function resolveConfigSaveScope(activeSettingsTab) {
  return TAB_TO_SAVE_SCOPE[activeSettingsTab] || 'config-identity';
}

/** Charge utile de l'onglet `config-comms` (sans jamais inclure `helloAssoSignatureKey`). */
function buildCommsConfigPayload(formData, rawPublicBrevoKey = '') {
  const commsCreds = {};
  if (formData.emailProviderApiKey) commsCreds.emailProviderApiKey = formData.emailProviderApiKey;
  const brevoKey = (rawPublicBrevoKey || formData.emailProviderApiKey || '').trim();
  if (brevoKey) commsCreds.brevoApiKey = brevoKey;
  if (formData.brevoListId) commsCreds.brevoListId = formData.brevoListId;
  if (formData.brevoDiffusionListId !== undefined) {
    commsCreds.brevoDiffusionListId = String(formData.brevoDiffusionListId || '').trim();
  }
  if (formData.smtpPassword) commsCreds.smtpPassword = formData.smtpPassword;
  if (formData.framaspaceUrl) commsCreds.framaspaceUrl = formData.framaspaceUrl;
  if (formData.framaspaceUsername) commsCreds.framaspaceUsername = formData.framaspaceUsername;
  if (formData.framaspaceAppPassword) commsCreds.framaspaceAppPassword = formData.framaspaceAppPassword;

  return {
    assocPatch: {
      emailSenderName: formData.emailSenderName || '',
      emailReplyTo: formData.emailReplyTo || '',
      emailDeliveryMode: formData.emailDeliveryMode || 'ogirador',
      emailConnectionType: formData.emailConnectionType || 'api',
      emailApiProvider: formData.emailApiProvider || 'brevo',
      smtpHost: formData.smtpHost || '',
      smtpPort: formData.smtpPort || 587,
      smtpUser: formData.smtpUser || '',
      smtpSecure: formData.smtpSecure || 'tls',
      customEmailDomain: formData.customEmailDomain || '',
      brevoDiffusionListId: String(formData.brevoDiffusionListId || '').trim(),
      lienDepotForum: formData.lienDepotForum || '',
      consignesDepotForum: formData.consignesDepotForum || '',
      defaultDropUrl: formData.defaultDropUrl ? formData.defaultDropUrl.trim() : '',
      hasFramaspaceApi: Boolean(
        (formData.framaspaceUrl || formData.cloudRootUrl || '').trim() &&
        (formData.framaspaceUsername || '').trim() &&
        (formData.framaspaceAppPassword || '').trim()
      )
    },
    credentialsPatch: Object.keys(commsCreds).length > 0 ? commsCreds : null,
    migrateCategories: false
  };
}

/** Charge utile de l'onglet `config-modules` (champs système uniquement si Supervision Exécutive). */
function buildModulesConfigPayload(formData, cleanYoutubePlaylists, uploaded, isExecutiveSupervisor) {
  const assocPatch = {
    combinedLogoUrl: uploaded.finalCombinedLogoUrl || '',
    combinedLogoMaskableUrl: uploaded.finalCombinedLogoMaskableUrl || '',
    branding: {
      logoUrl: uploaded.finalLogoUrl || formData.branding?.logoUrl || '',
      combinedLogoUrl: uploaded.finalCombinedLogoUrl || '',
      combinedLogoMaskableUrl: uploaded.finalCombinedLogoMaskableUrl || '',
      colors: formData.branding?.colors || {}
    },
    layoutEleves: Array.isArray(formData.layoutEleves) ? formData.layoutEleves : [],
    birthdayWidgetPosition: formData.birthdayWidgetPosition || 'bottom',
    memberTabsVisibility: formData.memberTabsVisibility || {},
    features: { ...(formData.features || {}), repertoireEleves: Boolean(formData.memberTabsVisibility?.repertoire) },
    enableIndividualProgression: Boolean(formData.memberTabsVisibility?.monParcours ?? formData.enableIndividualProgression),
    wardrobeMemberMode: formData.wardrobeMemberMode || 'personal',
    activerPresenceEnLigne: formData.activerPresenceEnLigne !== false,
    sequenceurUrl: formData.sequenceurUrl || '',
    defaultDropUrl: formData.defaultDropUrl ? formData.defaultDropUrl.trim() : '',
    nomenclature: formData.nomenclature || {},
    nomenclaturePreset: formData.nomenclaturePreset || '',
    youtubePlaylists: cleanYoutubePlaylists,
    videoALaUne: {
      url: formData.videoALaUne?.url || '',
      titre: formData.videoALaUne?.titre || '',
      active: Boolean(formData.videoALaUne?.active)
    }
  };

  if (isExecutiveSupervisor) {
    const cleanMods = { ...(formData.enabledModules || {}) };
    delete cleanMods.monParcoursAtelier;
    const satApps = { ...(formData.ecosystemAccess || {}), ...(formData.satelliteApps || {}) };
    if (satApps.vitrine !== undefined) cleanMods.vitrine = Boolean(satApps.vitrine);
    if (cleanMods.costumerie !== undefined) cleanMods.vestiaire = Boolean(cleanMods.costumerie);
    if (formData.memberTabsVisibility?.monParcours !== undefined) {
      cleanMods.monParcoursGlobal = Boolean(formData.memberTabsVisibility.monParcours);
    }
    assocPatch.enabledModules = cleanMods;
    assocPatch.satelliteApps = satApps;
    assocPatch.ecosystemAccess = satApps;
  }

  const mediaCreds = {};
  if (formData.youtubeApiKey) mediaCreds.youtubeApiKey = String(formData.youtubeApiKey).trim();
  if (formData.framaspaceUrl) mediaCreds.framaspaceUrl = formData.framaspaceUrl;
  if (formData.framaspaceUsername) mediaCreds.framaspaceUsername = formData.framaspaceUsername;
  if (formData.framaspaceAppPassword) mediaCreds.framaspaceAppPassword = formData.framaspaceAppPassword;

  return {
    assocPatch,
    credentialsPatch: Object.keys(mediaCreds).length > 0 ? mediaCreds : null,
    migrateCategories: false
  };
}

/** Construit `{ assocPatch, credentialsPatch, migrateCategories }` pour une section `config-*`. */
export function buildConfigSectionSavePayload({
  section,
  formData,
  rawPublicBrevoKey = '',
  cleanYoutubePlaylists = [],
  uploaded = {},
  isExecutiveSupervisor = false
}) {
  if (section === 'config-identity') return buildIdentityConfigPayload(formData, uploaded);
  if (section === 'config-profile') return buildProfileConfigPayload(formData, uploaded);
  if (section === 'config-agenda') return buildAgendaConfigPayload(formData);
  if (section === 'config-comms') return buildCommsConfigPayload(formData, rawPublicBrevoKey);
  if (section === 'config-modules') {
    return buildModulesConfigPayload(formData, cleanYoutubePlaylists, uploaded, isExecutiveSupervisor);
  }
  if (section === 'config-security') {
    return {
      assocPatch: { permissionsMatrice: formData.permissionsMatrice || {} },
      credentialsPatch: null,
      migrateCategories: false
    };
  }
  return { assocPatch: null, credentialsPatch: null, migrateCategories: false };
}
