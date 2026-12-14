/**
 * Formules d'adhésion par défaut partagées entre la vitrine publique (`PublicRecruitmentSection`)
 * et son éditeur d'administration (`FormulesManager`), adaptées à l'interrupteur Section Danse
 * et à la langue active (`FR` | `PT-BR`).
 */

import { translateStandalone } from './standaloneI18n.js';
import { normalizeUniverseId } from '../constants/universeDefaults.js';

/**
 * Construit les formules par défaut bilingues (masque la formule Danse si section inactive,
 * et réserve la mention Maracatu au seul univers `universeId === 'maracatu'`).
 *
 * @param {Function} tr Fonction de traduction (`t`)
 * @param {boolean} [hasDanceSection=true] Indique si la section Danse est active
 * @param {string} [universeId=''] Univers culturel de l'association
 * @returns {Array<Object>}
 */
function buildTranslatedFormules(tr, hasDanceSection = true, universeId = '') {
  const isMaracatu = Boolean(universeId) && normalizeUniverseId(universeId) === 'maracatu';
  const formules = [
    {
      id: 'percussion',
      titre: tr('vitrine.admin.recruitment.formulesManager.formulePercussion'),
      icone: '🥁',
      description: tr('vitrine.public.defaultFormulePercussionDesc'),
      tarif: tr('vitrine.admin.recruitment.formulesManager.adhesionAnnuelle'),
      avantages: [
        tr('vitrine.admin.recruitment.formulesManager.pretDesInstrumentsInclus'),
        tr('vitrine.admin.recruitment.formulesManager.accesAuxRepetitionsPrestations'),
        tr('vitrine.admin.recruitment.formulesManager.apprentissageDesRythmesEtDe')
      ]
    }
  ];

  if (hasDanceSection) {
    formules.push({
      id: 'danse',
      titre: tr('vitrine.admin.recruitment.formulesManager.formuleDanseChant'),
      icone: '💃',
      description: tr('vitrine.admin.recruitment.formulesManager.ateliersDeDanseTraditionnelleBresilienne'),
      tarif: tr('vitrine.admin.recruitment.formulesManager.adhesionAnnuelle'),
      avantages: [
        tr('vitrine.admin.recruitment.formulesManager.developpementCorporelChoregraphies'),
        tr('vitrine.admin.recruitment.formulesManager.accesAuxCostumesEtSorties'),
        tr('vitrine.admin.recruitment.formulesManager.ouvertATousNiveaux')
      ]
    });
  }

  formules.push({
    id: 'complete',
    titre: tr('vitrine.admin.recruitment.formulesManager.formuleComplete'),
    icone: '✨',
    description: hasDanceSection
      ? tr('vitrine.public.defaultFormuleCompleteDescDance')
      : tr('vitrine.public.defaultFormuleCompleteDescNoDance'),
    tarif: tr('vitrine.admin.recruitment.formulesManager.tarifPreferentiel'),
    avantages: [
      tr('vitrine.admin.recruitment.formulesManager.accesATousLesAteliers'),
      tr('vitrine.admin.recruitment.formulesManager.participationPrioritaireAuxStages'),
      tr(
        isMaracatu
          ? 'vitrine.admin.recruitment.formulesManager.immersionTotaleMaracatu'
          : 'vitrine.admin.recruitment.formulesManager.immersionTotaleDansLaCulture'
      )
    ]
  });

  return formules;
}

/**
 * Retourne les formules par défaut de la vitrine publique (masque Danse si section inactive).
 *
 * @param {boolean} [hasDanceSection=true] Indique si la section Danse est active
 * @param {Function} [t] Fonction de traduction optionnelle (repli sur `translateStandalone`)
 * @returns {Array<Object>}
 */
export function getDefaultPublicFormules(hasDanceSection = true, t = null, universeId = '') {
  const tr = typeof t === 'function' ? t : (key) => translateStandalone(key);
  return buildTranslatedFormules(tr, hasDanceSection, universeId);
}

/**
 * Retourne les formules par défaut traduites pour l'éditeur d'administration (`FormulesManager`).
 *
 * @param {Function} t Fonction de traduction active
 * @param {boolean} [hasDanceSection=true] Indique si la section Danse est active
 * @param {string} [universeId=''] Univers culturel de l'association
 * @returns {Array<Object>}
 */
export function buildDefaultAdminFormules(t, hasDanceSection = true, universeId = '') {
  const tr = typeof t === 'function' ? t : (key) => translateStandalone(key);
  return buildTranslatedFormules(tr, hasDanceSection, universeId);
}
