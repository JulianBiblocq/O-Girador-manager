/**
 * En-têtes SVG de portée percussive : clé de percussion, chiffre indicateur de mesure,
 * libellé du pupitre à gauche et résolution du texte d'équipement Alfaia.
 * Module pur (0 dépendance React/DOM).
 */
import { ALFAIA_INSTRUMENT_IDS } from '../percussion-score/percussionInstrumentConfig.js';
import { getAlfaiaEquipmentLabel } from '../percussion-score/percussionBulaLabels.js';
import { escXml } from '../vocal-score/twoStaffSvgPrimitives.js';

/**
 * Largeur horizontale réservée à la clé de percussion et au chiffre indicateur.
 */
export function measurePercussionHeaderWidth(showTimeSig = false) {
  return showTimeSig ? 42 : 24;
}

/**
 * Dessine la clé de percussion et l'éventuel chiffre indicateur de mesure.
 */
export function renderPercussionClefAndTimeSvg(x0, topY, staffLines, ls, showTimeSig, beats, beatType) {
  const cy = staffLines === 5 ? topY + 2 * ls : topY;
  let out = `<rect x="${(x0 + 7).toFixed(2)}" y="${(cy - 6).toFixed(2)}" width="2.4" height="12" fill="#000"/>`;
  out += `<rect x="${(x0 + 11.5).toFixed(2)}" y="${(cy - 6).toFixed(2)}" width="2.4" height="12" fill="#000"/>`;
  if (showTimeSig) {
    const tx = x0 + 26;
    const topNumY = staffLines === 5 ? topY + ls * 1.85 : cy - 1.5;
    const botNumY = staffLines === 5 ? topY + ls * 3.85 : cy + 9.5;
    out += `<text x="${tx}" y="${topNumY.toFixed(2)}" text-anchor="middle" font-family="serif" font-weight="900" font-size="12" fill="#000">${beats}</text>`;
    out += `<text x="${tx}" y="${botNumY.toFixed(2)}" text-anchor="middle" font-family="serif" font-weight="900" font-size="12" fill="#000">${beatType}</text>`;
  }
  return out;
}

/**
 * Dessine le nom complet (1er système) ou abrégé (systèmes suivants) à gauche de la portée.
 */
export function renderPercussionPartLabelSvg(leftM, centerY, part, isVeryFirstSys) {
  const label = isVeryFirstSys ? (part.displayName || part.abbreviation) : (part.abbreviation || part.displayName);
  if (isVeryFirstSys && label.length > 11 && label.includes(' ')) {
    const idx = label.indexOf(' ');
    const l1 = label.slice(0, idx);
    const l2 = label.slice(idx + 1);
    return `<text x="${leftM - 8}" y="${(centerY - 2).toFixed(2)}" text-anchor="end" font-family="monospace" font-size="8.5" font-weight="900" fill="#000">${escXml(l1)}</text><text x="${leftM - 8}" y="${(centerY + 8).toFixed(2)}" text-anchor="end" font-family="monospace" font-size="8.5" font-weight="900" fill="#000">${escXml(l2)}</text>`;
  }
  return `<text x="${leftM - 8}" y="${(centerY + 3).toFixed(2)}" text-anchor="end" font-family="monospace" font-size="9" font-weight="900" fill="#000">${escXml(label)}</text>`;
}

/**
 * Résout l'indication d'équipement Alfaia à afficher en italique sur la Mesure 1.
 */
export function resolveAlfaiaEquipmentText(part, scoreIR, lang) {
  if (!ALFAIA_INSTRUMENT_IDS.has(part.instrumentId) && !part.isUnisonGroup) return '';
  const eq =
    scoreIR.alfaiaEquipment?.byTrackId?.[part.trackId]?.equipment ||
    scoreIR.alfaiaEquipment?.byRole?.[part.instrumentId] ||
    scoreIR.alfaiaEquipment?.global ||
    'macaneta';
  return getAlfaiaEquipmentLabel(eq, lang);
}
