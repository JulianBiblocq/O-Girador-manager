/**
 * Adaptateur d'interception Firebase Functions pour le Mode Démo.
 *
 * Règle impérative : Toutes les importations d'origine se font EXCLUSIVEMENT
 * depuis '@firebase/functions' afin d'éviter toute récursion infinie causée par l'alias Vite.
 *
 * En mode Démo (isDemoMode() === true) :
 * - Intercepte `httpsCallable` et simule localement les réponses sans appel réseau.
 * Hors mode Démo :
 * - Délégation stricte aux fonctions officielles de `@firebase/functions`.
 */

import * as realFunctions from '@firebase/functions';
import { isDemoMode, getDemoAuthUser, getDemoProfileData } from './demoManager.js';
import { simulateDemoEventLogistics } from './demoEventLogisticsSimulator.js';
import { simulateDemoStageLayoutSave } from './demoStageLayoutSimulator.js';
import { simulateDemoEventPoll } from './demoEventPollSimulator.js';
import { simulateDemoAgendaEvent } from './demoAgendaEventSimulator.js';
import { simulateDemoLogisticsLutherie } from './demoLogisticsLutherieSimulator.js';
import { simulateDemoWardrobeDomain } from './demoWardrobeDomainSimulator.js';
import { simulateDemoMemberLifecycle } from './demoMemberLifecycleSimulator.js';
import { simulateDemoMestriaPedagogy } from './demoMestriaPedagogySimulator.js';
import { simulateDemoCommsStudioVitrine } from './demoCommsStudioVitrineSimulator.js';
import { simulateDemoAssociationConfig } from './demoAssociationConfigSimulator.js';
import { simulateDemoTrombinoscopePhoto } from './demoTrombinoscopePhotoHandler.js';

export * from '@firebase/functions';

/**
 * Simule localement le résultat métier d'une Cloud Function callable en Mode Démo.
 *
 * @param {string} functionName Nom de la Cloud Function appelée
 * @param {Object} [payload] Charge utile transmise par le client
 * @returns {Object} Réponse simulée conforme au contrat client
 */
export function simulateDemoCallable(functionName, payload = {}) {
  const demoUser = getDemoAuthUser();
  const demoProfile = getDemoProfileData();

  switch (functionName) {
    case 'requestPasswordResetBrevo':
    case 'requestPasswordResetViaBrevo':
      return {
        ok: true,
        demo: true,
        mode: 'demo_simulated',
        message: 'Envoi de réinitialisation simulé localement (Mode Démo).'
      };

    case 'adminMemberAccessRescue': {
      const action = payload?.action || 'inspect';
      return {
        ok: true,
        demo: true,
        action,
        authState: {
          exists: true,
          hasPassword: true,
          hasGoogle: true,
          disabled: false,
          lastSignInTime: new Date().toISOString()
        },
        copyLink: action === 'generate_copy_link'
          ? 'https://organizador.o-girador.com/login?demo=true'
          : undefined
      };
    }

    case 'reconcileManualMemberOnLogin':
      return {
        reconciled: false,
        alreadyExists: true,
        demo: true,
        profile: demoProfile
      };

    case 'approveQrSession':
      return {
        success: true,
        demo: true,
        message: 'Session QR approuvée localement (Mode Démo).'
      };

    case 'getCrossAppAuthToken':
      return {
        customToken: 'demo_sso_token_local',
        uid: demoUser.uid,
        groupId: demoProfile?.groupId || 'maracatu_na_chuva',
        role: demoProfile?.role || 'mestre',
        demo: true
      };

    case 'provisionNewMestre':
      return {
        success: true,
        groupId: demoProfile?.groupId || 'maracatu_na_chuva',
        demo: true
      };

    case 'submitPublicBookingRequest':
      return {
        success: true,
        demo: true,
        gigId: `demo_gig_${Date.now()}`
      };

    case 'manageEventLogistics':
      return simulateDemoEventLogistics(payload);

    case 'saveEventStageLayout':
      return simulateDemoStageLayoutSave(payload);

    case 'manageEventPoll':
      return simulateDemoEventPoll(payload);

    case 'manageAgendaEvent':
      return simulateDemoAgendaEvent(payload);

    case 'manageLogisticsLutherie':
      return simulateDemoLogisticsLutherie(payload);

    case 'manageWardrobeDomain':
      return simulateDemoWardrobeDomain(payload);

    case 'manageMemberLifecycle':
      return simulateDemoMemberLifecycle(payload);

    case 'manageMestriaPedagogy':
      return simulateDemoMestriaPedagogy(payload);

    case 'manageCommsStudioVitrine':
      return simulateDemoCommsStudioVitrine(payload);

    case 'manageAssociationConfig':
      return simulateDemoAssociationConfig(payload);

    case 'manageTrombinoscopePhoto':
      return simulateDemoTrombinoscopePhoto(payload);

    case 'createStripePortalSession':
      return {
        ok: true,
        demo: true,
        url: '#demo-stripe-portal',
        message: 'Portail de facturation simulé localement (Mode Démo).'
      };

    case 'provisionFramaspaceEventFolders':
      return {
        success: true,
        ok: true,
        demo: true,
        albumPhotosUrl: '#demo-album-framaspace',
        lienDepotMedias: '#demo-depot-framaspace',
        folderPath: `/demo/evenements/${payload?.eventId || 'evt'}`
      };

    case 'getFramaspaceAlbumMedia':
      return {
        success: true,
        ok: true,
        demo: true,
        items: [],
        media: []
      };

    case 'processAndPublishPupitreVideo':
      return {
        success: true,
        ok: true,
        demo: true,
        videoUrl: '/brandings/logo-nachuva-girador.svg',
        thumbnailUrl: '/brandings/logo-nachuva-girador.svg',
        durationSec: 12
      };

    case 'sendContractEmail':
    case 'syncNewsletterSubscribersToBrevo':
    case 'triggerRelancesManual':
    case 'testFramaspaceConnection':
      return { success: true, ok: true, demo: true };

    default:
      return {
        success: true,
        ok: true,
        demo: true,
        functionName
      };
  }
}

/**
 * Interception de getFunctions()
 */
export const getFunctions = (app, regionOrCustomDomain) => {
  if (isDemoMode()) {
    return {
      __demoFunctions: true,
      app,
      region: regionOrCustomDomain || 'us-central1'
    };
  }
  return realFunctions.getFunctions(app, regionOrCustomDomain);
};

/**
 * Interception de httpsCallable()
 */
export const httpsCallable = (functionsInstance, name, options) => {
  if (!isDemoMode()) {
    return realFunctions.httpsCallable(functionsInstance, name, options);
  }
  return async (payload = {}) => ({
    data: simulateDemoCallable(name, payload)
  });
};
