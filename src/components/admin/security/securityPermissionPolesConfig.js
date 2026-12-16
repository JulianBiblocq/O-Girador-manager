/**
 * Agrégateur statique des 11 pôles RBAC et utilitaires associés pour `TabSecurity.jsx`.
 */

import { ORG_PERMISSION_POLES } from './securityPolesOrgConfig';
import { LOGISTICS_PERMISSION_POLES } from './securityPolesLogisticsConfig';
import { ATELIER_PERMISSION_POLES } from './securityPolesAtelierConfig';
import { STUDIO_MESTRIA_PERMISSION_POLES } from './securityPolesStudioMestriaConfig';

export const SYSTEM_PERMISSION_POLES = [
  {
    id: "vitrine",
    label: "🌐 Vitrine Publique",
    labelKey: "settings.security.tabSecurity.vitrinePublique",
    desc: "Autorisations de prévisualisation en mode brouillon et d'administration de la vitrine",
    descKey: "settings.security.tabSecurity.autorisationsDePrevisualisationEnMode",
    tabs: [
      {
        id: "vitrine-preview",
        label: "Vitrine — Prévisualisation (Mode Brouillon)",
        labelKey: "settings.security.tabSecurity.vitrinePrevisualisationModeBrouillon",
        desc: "Permet d'accéder à la vitrine lorsque isPublished est à false (mode en construction)",
        descKey: "settings.security.tabSecurity.permetDAccederALa"
      },
      {
        id: "vitrine-edit",
        label: "Vitrine — Édition & Configuration",
        labelKey: "settings.security.tabSecurity.vitrineEditionConfiguration",
        desc: "Permet d'accéder au pôle d'administration de la Vitrine (textes, formules, images, SEO, etc.)",
        descKey: "settings.security.tabSecurity.permetDAccederAuPole"
      }
    ]
  },
  {
    id: "config",
    label: "⚙️ Configuration",
    labelKey: "settings.security.tabSecurity.configuration",
    desc: "Paramètres institutionnels de l'association, identité, sécurité, modules et profils",
    descKey: "settings.security.tabSecurity.parametresInstitutionnelsDeLAssociation",
    tabs: [
      {
        id: "config-identity",
        label: "Identité légale & Juridique",
        labelKey: "settings.security.tabSecurity.identiteLegaleJuridique",
        desc: "SIRET, RNA, siège social, signatures et coordonnées bancaires",
        descKey: "settings.security.tabSecurity.siretRnaSiegeSocialSignatures"
      },
      {
        id: "config-profile",
        label: "Inscription, Profils & Pupitres",
        labelKey: "settings.security.tabSecurity.inscriptionProfilsLieuxAgenda",
        desc: "Formulaire d'inscription, cycles annuels et nomenclature des pupitres",
        descKey: "settings.security.tabSecurity.formulaireDInscriptionCyclesAnnuels"
      },
      {
        id: "config-agenda",
        label: "Agenda & Lieux",
        labelKey: "poles.tabConfigAgenda",
        desc: "Catégories d'événements, lieux habituels et options d'agenda"
      },
      {
        id: "config-badges",
        label: "Badges",
        labelKey: "poles.tabConfigBadges",
        desc: "Création, édition, héritage et audit des badges de l'association",
        descKey: "settings.security.tabSecurity.configBadgesDesc"
      },
      {
        id: "config-security",
        label: "Droits d'accès & Sécurité",
        labelKey: "poles.tabConfigSecurity",
        desc: "Droits d'accès par badge sur chaque pôle et onglet",
        descKey: "settings.security.tabSecurity.matriceRbacDesRolesEt"
      },
      {
        id: "config-comms",
        label: "Communication, E-mails & Automatisations",
        labelKey: "settings.security.tabSecurity.communicationEMailsAutomatisations",
        desc: "Configuration expéditeur, API Brevo, DNS et règles de relance automatique",
        descKey: "settings.security.tabSecurity.configurationExpediteurApiBrevoDns"
      },
      {
        id: "config-modules",
        label: "Modules, Apparence & Médias",
        labelKey: "settings.security.tabSecurity.modulesSaasApparenceMedias",
        desc: "Activation des pôles, nomenclature des tambours, logo et playlists",
        descKey: "settings.security.tabSecurity.activationDesPolesNomenclatureDes"
      }
    ]
  }
];

export const PERMISSION_POLES = [
  ...ORG_PERMISSION_POLES,
  ...LOGISTICS_PERMISSION_POLES,
  ...ATELIER_PERMISSION_POLES,
  ...STUDIO_MESTRIA_PERMISSION_POLES,
  ...SYSTEM_PERMISSION_POLES
];

/**
 * Construit la carte d'ouverture/fermeture des accordéons de pôles.
 */
export function buildInitialOpenPolesMap(defaultOpen = false) {
  const map = {};
  PERMISSION_POLES.forEach((pole) => {
    map[pole.id] = Boolean(defaultOpen);
  });
  return map;
}

/**
 * Résout les identifiants de badges prioritaires de Gouvernance (CA, Bureau, Présidence, Direction)
 * en évitant tout faux positif (ex. « Caixa »).
 */
export function resolveDefaultGovernanceTagIds(tagsDisponibles = [], getTagId) {
  return (tagsDisponibles || [])
    .filter((tag) => {
      const rawName = (typeof tag === 'string' ? tag : (tag.nomM || tag.label || tag.id || ''))
        .toLowerCase()
        .trim();
      const normName = rawName.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return (
        ['ca', 'c.a', 'c.a.', "conseil d'administration", 'conseil'].includes(normName) ||
        normName.includes('bureau') ||
        normName.includes('presid') ||
        normName.includes('direction')
      );
    })
    .map((tag) => getTagId(tag));
}

/**
 * Calcule le résumé des permissions assignées pour un pôle (global + par onglet/action).
 */
export function countAssignedTabsInPole(pole, permissionsMatrice = {}) {
  const poleAssigned = permissionsMatrice[pole.id] || [];
  const poleAssignedCount = Array.isArray(poleAssigned) ? poleAssigned.length : 0;

  let tabRestrictedCount = 0;
  (pole.tabs || []).forEach((tab) => {
    const tabAssigned = permissionsMatrice[tab.id] || [];
    if (Array.isArray(tabAssigned) && tabAssigned.length > 0) {
      tabRestrictedCount++;
    }
  });

  return { poleAssignedCount, tabRestrictedCount };
}

/**
 * Résout une clé de traduction RBAC sans double préfixe (`settings.`, `security.`, `poles.`).
 */
export function resolveSecurityTabText(tFunc, key, fallback) {
  if (!key) return fallback || '';
  const hasKnownPrefix =
    key.startsWith('settings.') ||
    key.startsWith('security.') ||
    key.startsWith('poles.');
  const fullKey = hasKnownPrefix ? key : `poles.${key}`;
  const translated = tFunc(fullKey);
  if (!translated || translated === fullKey) {
    return fallback || '';
  }
  return translated;
}
