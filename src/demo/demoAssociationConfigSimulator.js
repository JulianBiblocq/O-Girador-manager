/**
 * Simulateur local (Mode Démo) de la callable `manageAssociationConfig` (Lot 9.1).
 * Reproduit le verrou Anti-Escalade Exécutif, les listes blanches de champs `config-*`,
 * l'isolation multi-tenant `groupId`, le blocage du sas `isNew` et le CRUD `automation_rules`.
 */

import {
  getDemoDoc,
  setDemoDoc,
  updateDemoDoc,
  deleteDemoDoc,
  getDemoAuthUser,
  getDemoProfileData
} from './demoManager.js';
import { normalizeLot6Token, isActiveLot6Profile } from '../utils/lot6PoleAccessUtils.js';
import {
  EXECUTIVE_CONFIG_FIELDS,
  isExecutiveConfigSupervisorClient,
  canManageConfigSectionClient
} from '../utils/associationConfigAccessUtils.js';
import { makeDemoError } from './demoLutherieSimulatorHelper.js';
import {
  SETUP_GUIDE_CONFIG_SECTIONS,
  sanitizeSetupGuideCheckedIds
} from '../config/setup-guide/setupGuideConstants.js';

const DEMO_SECTION_WHITELISTS = {
  'config-identity': new Set([
    'nom', 'shortName', 'associationRules', 'structureJuridique', 'siret', 'rna',
    'adresseSiegeSocial', 'adresse', 'mentionTVA', 'ribIban', 'iban', 'titulaireCompte',
    'bic', 'email', 'emailOfficiel', 'telephone', 'phone', 'clauseSpecifique',
    'legalClause', 'licenceSpectacle', 'representantLegalNom', 'representantLegalFonction',
    'bureauMembres', 'directionArtistique',
    'afficherMestriaPV', 'currency', 'devise', 'defaultLanguage'
  ]),
  'config-profile': new Set([
    'hasDanceSection', 'sections', 'universeId', 'fieldsConfig', 'dynamicProfileFields',
    'customCategories', 'instrumentsDisponibles', 'linkedInstruments', 'pupitreSpecialties',
    'pupitresColors', 'saisonDebutMois', 'exerciceDebutMois', 'nomenclature',
    'nomenclatureAbbr', 'nomenclaturePreset', 'majoriteFeminine', 'majorityFemale',
    'demanderDroitImage', 'demanderAttestationSante', 'droitImageDocUrl', 'aptitudeMedicaleDocUrl'
  ]),
  'config-agenda': new Set([
    'lieuxImportants', 'defaultLocationsByEventType', 'eventTypes', 'eventTypeConfigs',
    'agendaRequireInstrument', 'agendaEnableMaybeStatus', 'agendaEnableStageLayout',
    'agendaEnableRevisionProgram', 'agendaEnableCarpool', 'agendaEnableFinance',
    'agendaEnableInscriptions', 'agendaEnableVolunteerShifts', 'workshopPollOtherPupitresPolicy',
    'adresseLocal', 'pointRassemblementDefaut', 'defaultDepartureLocation',
    'enableCarpoolReimbursement', 'reimbursementRule', 'indemniteKilometrique',
    'tagNotificationCommentairesEvenement', 'lienGoogleFormRecoltePhotos', 'lienRecoltePhotosExternes'
  ]),
  'config-comms': new Set([
    'emailSenderName', 'emailReplyTo', 'emailDeliveryMode', 'emailConnectionType',
    'emailApiProvider', 'smtpHost', 'smtpPort', 'smtpUser', 'smtpSecure',
    'customEmailDomain', 'brevoDiffusionListId', 'lienDepotForum', 'consignesDepotForum',
    'defaultDropUrl', 'hasFramaspaceApi',
    'diffusionFollowUpEnabled', 'diffusionFollowUpDelayDays', 'diffusionFollowUpDayMode',
    'diffusionFollowUpTemplateId', 'diffusionAutoSyncBrevoEnabled', 'diffusionDailyQuotaWarnThreshold'
  ]),
  'config-modules': new Set([
    'branding', 'combinedLogoUrl', 'combinedLogoMaskableUrl', 'layoutEleves',
    'birthdayWidgetPosition', 'youtubePlaylists', 'videoALaUne', 'defaultDropUrl',
    'hasFramaspaceApi', 'cloudRootUrl', 'memberTabsVisibility', 'features',
    'enableIndividualProgression', 'wardrobeMemberMode', 'activerPresenceEnLigne',
    'nomenclature', 'nomenclatureAbbr', 'nomenclaturePreset', 'sequenceurUrl',
    'lienDepotForum', 'consignesDepotForum', 'enabledModules', 'satelliteApps',
    'ecosystemAccess', 'appAccess'
  ]),
  'config-security': new Set(['permissionsMatrice'])
};

function assertDemoWhitelist(patch, allowed, label) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw makeDemoError('invalid-argument', `Payload ${label} invalide (Mode Démo).`);
  }
  for (const key of Object.keys(patch)) {
    if (!allowed.has(key)) throw makeDemoError('permission-denied', `Champ interdit ${label} : ${key}`);
  }
}

/** Point d'entrée Mode Démo de `manageAssociationConfig`. */
export function simulateDemoAssociationConfig(payload = {}) {
  const action = String(payload?.action || '').trim();
  const demoUser = getDemoAuthUser();
  const profile = (demoUser?.uid && getDemoDoc('users', demoUser.uid)) || getDemoProfileData();
  const isSysAdmin = profile?.isSystemAdmin === true;

  if (!isSysAdmin && !isActiveLot6Profile(profile)) {
    throw makeDemoError('permission-denied', 'Compte bloqué dans le sas ou inactif (Mode Démo).');
  }
  const groupId = String(payload?.groupId || payload?.assocId || profile?.groupId || '').trim();
  if (!isSysAdmin && (!groupId || normalizeLot6Token(groupId) !== normalizeLot6Token(profile?.groupId))) {
    throw makeDemoError('permission-denied', 'Association cible non autorisée (Mode Démo).');
  }

  const assoc = groupId ? (getDemoDoc('associations', groupId) || {}) : {};
  const ctx = {
    profileData: profile,
    permissionsMatrice: assoc?.permissionsMatrice || null,
    tagsDisponibles: assoc?.tagsDisponibles || assoc?.tags || [],
    targetGroupId: groupId,
    serverMode: true
  };

  if (action === 'save_setup_guide_progress') {
    const canSaveGuide =
      isExecutiveConfigSupervisorClient(ctx) ||
      SETUP_GUIDE_CONFIG_SECTIONS.some((sec) => canManageConfigSectionClient({ ...ctx, section: sec }));
    if (!canSaveGuide) {
      throw makeDemoError('permission-denied', 'Droits de Configuration requis pour le guide (Mode Démo).');
    }
    const rawIds = payload?.setupGuideProgress?.checkedIds ?? payload?.checkedIds;
    const checkedIds = sanitizeSetupGuideCheckedIds(rawIds);
    const setupGuideProgress = {
      checkedIds,
      updatedAt: new Date().toISOString(),
      updatedBy: demoUser?.uid || profile?.uid || 'demo'
    };
    setDemoDoc('associations', groupId, { setupGuideProgress }, { merge: true });
    return { ok: true, demo: true, groupId, checkedIds };
  }

  if (action === 'save_config_section') {
    const section = String(payload?.section || '').trim();
    const allowed = DEMO_SECTION_WHITELISTS[section];
    if (!allowed) throw makeDemoError('invalid-argument', `Section inconnue : ${section}`);

    const assocPatch = payload?.assocPatch && typeof payload.assocPatch === 'object' ? payload.assocPatch : null;
    const touchesExec = section === 'config-security' || Object.keys(assocPatch || {}).some((k) => EXECUTIVE_CONFIG_FIELDS.has(k));
    if (touchesExec && !isExecutiveConfigSupervisorClient(ctx)) {
      throw makeDemoError('permission-denied', 'Verrou anti-escalade : Supervision Exécutive requise (Mode Démo).');
    }
    if (!canManageConfigSectionClient({ ...ctx, section })) {
      throw makeDemoError('permission-denied', `Droits insuffisants pour ${section} (Mode Démo).`);
    }

    if (assocPatch) {
      assertDemoWhitelist(assocPatch, allowed, section);
      const safePatch = { ...assocPatch };
      if (section === 'config-identity' && ('currency' in safePatch || 'devise' in safePatch)) {
        const cur = String(safePatch.currency || safePatch.devise || 'EUR').trim().toUpperCase();
        safePatch.currency = cur;
        safePatch.devise = cur;
        safePatch.publicTheme = { ...(assoc.publicTheme || {}), currency: cur };
      }
      setDemoDoc('associations', groupId, safePatch, { merge: true });
    }
    if (payload?.credentialsPatch && typeof payload.credentialsPatch === 'object') {
      if (section !== 'config-comms' && section !== 'config-modules') {
        throw makeDemoError('permission-denied', `Credentials interdits depuis ${section} (Mode Démo).`);
      }
      setDemoDoc(`associations/${groupId}/private_settings`, 'credentials', payload.credentialsPatch, { merge: true });
    }
    return { ok: true, demo: true, section, groupId, migratedUsers: 0 };
  }

  if (['create_automation_rule', 'update_automation_rule', 'delete_automation_rule', 'toggle_automation_rule'].includes(action)) {
    if (!canManageConfigSectionClient({ ...ctx, section: 'config-comms' })) {
      throw makeDemoError('permission-denied', 'Droits config-comms requis pour les automatisations (Mode Démo).');
    }
    const colPath = `associations/${groupId}/automation_rules`;
    if (action === 'create_automation_rule') {
      const id = `demo_rule_${Date.now()}`;
      setDemoDoc(colPath, id, { ...(payload.ruleData || {}), groupId, isActive: payload.ruleData?.isActive !== false }, { merge: true });
      return { ok: true, demo: true, id, groupId };
    }
    if (action === 'update_automation_rule') {
      updateDemoDoc(colPath, payload.ruleId, { ...(payload.ruleData || {}), groupId });
      return { ok: true, demo: true, id: payload.ruleId, groupId };
    }
    if (action === 'toggle_automation_rule') {
      const nextActive = typeof payload.isActive === 'boolean' ? payload.isActive : true;
      updateDemoDoc(colPath, payload.ruleId, { isActive: nextActive });
      return { ok: true, demo: true, id: payload.ruleId, isActive: nextActive, groupId };
    }
    deleteDemoDoc(colPath, payload.ruleId);
    return { ok: true, demo: true, deletedId: payload.ruleId, groupId };
  }

  throw makeDemoError('invalid-argument', `Action manageAssociationConfig inconnue : ${action}`);
}
