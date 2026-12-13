/**
 * Constructeurs de charges utiles scopées pour les sections `config-identity`, `config-profile`
 * et `config-agenda` de la callable `manageAssociationConfig` (Lot 9.1).
 */

import { DEFAULT_CUSTOM_CATEGORIES } from './categoryUtils.js';
import { buildLegalSettingsPayload } from './associationLegalFields.js';
import { buildDanceSectionSettingsPayload } from './associationSectionsHelper.js';
import { sanitizePupitreSpecialtiesForSave } from './pupitreSpecialtiesUtils.js';
import { normalizeUniverseId } from '../constants/universeDefaults.js';
import { DEFAULT_MARACATU_NOMENCLATURE, DEFAULT_MARACATU_NOMENCLATURE_ABBR } from '../constants/nomenclature.js';
import { DEFAULT_BATUCADA_NOMENCLATURE } from '../constants/universeNomenclaturePresets.js';

/** Normalise la devise (`EUR | BRL`) et la langue par défaut (`fr | pt`). */
function normalizeLocalePayload(formData) {
  const rawCur = String(formData.currency || formData.devise || formData.publicTheme?.currency || 'EUR')
    .trim()
    .toUpperCase();
  const currency = rawCur === 'BRL' ? 'BRL' : 'EUR';
  const rawLang = String(formData.defaultLanguage || 'fr').trim().toLowerCase();
  const defaultLanguage = rawLang.startsWith('pt') ? 'pt' : 'fr';
  return { currency, devise: currency, defaultLanguage };
}

/** Charge utile de l'onglet `config-identity`. */
export function buildIdentityConfigPayload(formData, uploaded = {}) {
  return {
    assocPatch: {
      ...buildLegalSettingsPayload(formData, {
        signaturePresidentUrl: uploaded.finalSignaturePresidentUrl,
        signatureTresorierUrl: uploaded.finalSignatureTresorierUrl
      }),
      ...normalizeLocalePayload(formData),
      bureauMembres: formData.bureauMembres || [],
      directionArtistique: formData.directionArtistique || [],
      afficherMestriaPV: Boolean(formData.afficherMestriaPV)
    },
    credentialsPatch: null,
    migrateCategories: false
  };
}

/** Charge utile de l'onglet `config-profile` (avec migration catégories côté serveur). */
export function buildProfileConfigPayload(formData, uploaded = {}) {
  const activeUniverse = normalizeUniverseId(formData.universeId);
  return {
    assocPatch: {
      ...buildDanceSectionSettingsPayload(formData),
      ...(formData.universeId ? { universeId: formData.universeId } : {}),
      fieldsConfig: formData.fieldsConfig,
      dynamicProfileFields: Array.isArray(formData.dynamicProfileFields) ? formData.dynamicProfileFields : [],
      customCategories: formData.customCategories || DEFAULT_CUSTOM_CATEGORIES,
      instrumentsDisponibles: formData.instrumentsDisponibles || [],
      linkedInstruments: formData.linkedInstruments || [],
      pupitreSpecialties: sanitizePupitreSpecialtiesForSave(formData.pupitreSpecialties),
      pupitresColors: formData.pupitresColors || {},
      saisonDebutMois: Number(formData.saisonDebutMois) || 9,
      exerciceDebutMois: Number(formData.exerciceDebutMois) || 1,
      nomenclature: {
        ...((formData.nomenclature && typeof formData.nomenclature === 'object') ? formData.nomenclature : {}),
        ...(activeUniverse === 'batucada'
          ? { batucada: formData.nomenclature?.batucada || DEFAULT_BATUCADA_NOMENCLATURE }
          : { maracatu: formData.nomenclature?.maracatu || formData.nomenclature || DEFAULT_MARACATU_NOMENCLATURE })
      },
      nomenclatureAbbr: {
        ...((formData.nomenclatureAbbr && typeof formData.nomenclatureAbbr === 'object') ? formData.nomenclatureAbbr : {}),
        maracatu: formData.nomenclatureAbbr?.maracatu || DEFAULT_MARACATU_NOMENCLATURE_ABBR
      },
      nomenclaturePreset: formData.nomenclaturePreset || (activeUniverse === 'batucada' ? 'batucada_standard' : 'traditional_baque_virado'),
      majorityFemale: Boolean(formData.majorityFemale ?? formData.majoriteFeminine ?? false),
      majoriteFeminine: Boolean(formData.majorityFemale ?? formData.majoriteFeminine ?? false),
      demanderDroitImage: Boolean(formData.demanderDroitImage),
      demanderAttestationSante: Boolean(formData.demanderAttestationSante),
      droitImageDocUrl: uploaded.finalDroitImageDocUrl ?? (formData.droitImageDocUrl || ''),
      aptitudeMedicaleDocUrl: uploaded.finalAptitudeMedicaleDocUrl ?? (formData.aptitudeMedicaleDocUrl || '')
    },
    credentialsPatch: null,
    migrateCategories: true
  };
}

/** Charge utile de l'onglet `config-agenda`. */
export function buildAgendaConfigPayload(formData) {
  return {
    assocPatch: {
      lieuxImportants: formData.lieuxImportants || [],
      defaultLocationsByEventType: formData.defaultLocationsByEventType || {},
      eventTypes: formData.eventTypes || [],
      eventTypeConfigs: formData.eventTypeConfigs || {},
      agendaRequireInstrument: Boolean(formData.agendaRequireInstrument),
      agendaEnableMaybeStatus: formData.agendaEnableMaybeStatus !== false,
      agendaEnableStageLayout: formData.agendaEnableStageLayout !== false,
      agendaEnableRevisionProgram: formData.agendaEnableRevisionProgram !== false,
      agendaEnableCarpool: formData.agendaEnableCarpool !== false,
      agendaEnableFinance: formData.agendaEnableFinance !== false,
      agendaEnableInscriptions: formData.agendaEnableInscriptions !== false,
      workshopPollOtherPupitresPolicy: formData.workshopPollOtherPupitresPolicy === 'strict' ? 'strict' : 'reconfirm',
      adresseLocal: formData.adresseLocal || '',
      pointRassemblementDefaut: formData.pointRassemblementDefaut || formData.adresseLocal || '',
      defaultDepartureLocation: formData.defaultDepartureLocation || '',
      enableCarpoolReimbursement: formData.enableCarpoolReimbursement !== false,
      reimbursementRule: formData.reimbursementRule || 'full_cars_only',
      indemniteKilometrique: formData.indemniteKilometrique || 0,
      tagNotificationCommentairesEvenement: formData.tagNotificationCommentairesEvenement || '',
      lienGoogleFormRecoltePhotos: formData.lienRecoltePhotosExternes || formData.lienGoogleFormRecoltePhotos || '',
      lienRecoltePhotosExternes: formData.lienRecoltePhotosExternes || formData.lienGoogleFormRecoltePhotos || ''
    },
    credentialsPatch: null,
    migrateCategories: false
  };
}
