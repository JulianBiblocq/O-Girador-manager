/**
 * scoreCreatorAccessHelper.js
 * Arbitrage pur du mode créateur (`creatorMode`) pour la Partition A4 / Tablature 4 Étages :
 * réserve la Tablature 4 Étages, les notations techniques (C D E / Do Ré Mi / Degrés) et le
 * sélecteur de Clé exclusivement aux profils Mestre / Admin / Pédagogie sur leurs écrans dédiés.
 */

const CREATOR_ROLES = new Set(['mestre', 'mestri', 'admin', 'super-admin']);
const CREATOR_TAG_KEYWORDS = [
  'mestre',
  'mestria',
  'pédagogie',
  'pedagogie',
  'admin',
  'administrateur',
  'administratrice',
  'direction',
  'artistique',
  'chef de pupitre',
];

function extractNormalizedTagLabels(tags = []) {
  if (!Array.isArray(tags)) return [];
  const out = [];
  for (const tag of tags) {
    if (!tag) continue;
    if (typeof tag === 'string') {
      out.push(tag.toLowerCase().trim());
    } else if (typeof tag === 'object') {
      for (const field of [tag.id, tag.nomM, tag.nomF, tag.name]) {
        if (field) out.push(String(field).toLowerCase().trim());
      }
    }
  }
  return out.filter(Boolean);
}

/**
 * Vérifie si un profil utilisateur dispose des droits Mestre / Admin / Pédagogie / Cantador Studio.
 * Respecte strictement le simulateur de vue (`isSimulated === true`).
 */
export function hasScoreCreatorRights(profileData = null, canWrite = false) {
  if (profileData && typeof profileData === 'object') {
    const isSimulated = profileData.isSimulated === true;
    const role = String(profileData.role || profileData.dbRole || '').toLowerCase().trim();
    if (CREATOR_ROLES.has(role)) return true;
    if (!isSimulated && profileData.isSystemAdmin === true) return true;
    if (profileData.canWriteCantador === true || profileData.canWriteVocal === true) return true;
    const tagLabels = extractNormalizedTagLabels(profileData.tags);
    if (tagLabels.some((lbl) => CREATOR_TAG_KEYWORDS.some((kw) => lbl === kw || lbl.includes(kw)))) {
      return true;
    }
    return isSimulated ? false : Boolean(canWrite);
  }
  return Boolean(canWrite);
}

/**
 * Résout le booléen strict `creatorMode` en combinant l'écran d'origine ET les droits utilisateur.
 * Côté Élève / Vue Membre (`isCreatorContext === false` ou `creatorMode === false`), retourne toujours `false`.
 */
export function resolveScoreCreatorMode({
  isCreatorContext = false,
  profileData = null,
  canWrite = false,
  creatorMode = undefined,
} = {}) {
  if (creatorMode === false) return false;
  if (!isCreatorContext && creatorMode !== true) return false;
  if (profileData && typeof profileData === 'object') {
    return hasScoreCreatorRights(profileData, canWrite);
  }
  return Boolean(canWrite || creatorMode === true);
}

/**
 * Calcule l'état d'affichage effectif de `ToadaScoreSheetModal` selon `creatorMode` :
 * ouvre les filtres de pupitres, la légende Bula, les options Condensé/Déplié,
 * Alfaias Unisson, Gaucher, l'impression A4 et l'export MuseScore à TOUS les utilisateurs,
 * tout en réservant la Tablature 4 Étages (`tab_4e`) et les réglages créateur à `creatorMode = true`.
 */
export function resolveScoreModalDisplayState({
  creatorMode = false,
  viewMode = 'two_staves',
  clefMode = 'auto',
  hasVocal = true,
} = {}) {
  const sharedOpenFlags = {
    showPupitreSelector: true,
    showRepeatModeToggle: true,
    showBulaToggle: true,
    showAlfaiaUnisonToggle: true,
    showLeftHandedToggle: true,
    canPrint: true,
    canExportMusicXml: true,
  };

  if (!creatorMode) {
    return {
      creatorMode: false,
      ...sharedOpenFlags,
      effectiveViewMode: 'two_staves',
      effectiveClefMode: 'auto',
      showModeSwitcher: false,
      showClefSelector: false,
      showNotationSelector: false,
      titleKey: 'repertoire.scoreModalTitleStudent',
      tooltipKey: 'repertoire.tooltipScoreSheetStudent',
    };
  }
  const effectiveViewMode = hasVocal && viewMode === 'tab_4e' ? 'tab_4e' : 'two_staves';
  return {
    creatorMode: true,
    ...sharedOpenFlags,
    effectiveViewMode,
    effectiveClefMode: clefMode || 'auto',
    showModeSwitcher: Boolean(hasVocal),
    showClefSelector: Boolean(hasVocal) && effectiveViewMode === 'two_staves',
    showNotationSelector: Boolean(hasVocal) && effectiveViewMode === 'tab_4e',
    titleKey: 'repertoire.scoreModalTitle',
    tooltipKey: 'repertoire.tooltipScoreSheet',
  };
}
