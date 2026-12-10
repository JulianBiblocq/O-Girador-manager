/**
 * Résolution directe des Signes du Mestre depuis `parsedData` (`preRollSettings` et `measureSignals[]`)
 * et ré-export de la détection d'équipement Alfaia et de la structure globale.
 */
export {
  resolveAlfaiaEquipment,
  extractSequencerStructure
} from './sequencerStructureAndEquipment.js';

function resolveLegacyStaticPath(signalId) {
  const str = String(signalId || '').trim();
  if (!str) return null;
  if (/^Pictures\/sign-.*\.png$/i.test(str)) return str;
  if (/^sign-[a-z0-9_-]+(?:\.png)?$/i.test(str)) {
    return `Pictures/${str.endsWith('.png') ? str : `${str}.png`}`;
  }
  return null;
}

function humanizeLegacySignName(pathOrId) {
  const cleaned = String(pathOrId || '')
    .replace(/^Pictures\//i, '')
    .replace(/\.png$/i, '')
    .replace(/^sign[-_]/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : '';
}

function lookupSignalEntry(rawEntry, sources) {
  const isObj = rawEntry && typeof rawEntry === 'object';
  const sid = String(isObj ? (rawEntry.signalId || rawEntry.id || '') : (rawEntry || '')).trim();
  if (!sid) return null;

  let matched = null;
  for (const list of sources) {
    if (!Array.isArray(list) || list.length === 0) continue;
    matched = list.find(
      (item) => item && (String(item.id || '') === sid || String(item.signalId || '') === sid)
    );
    if (matched) break;
  }

  const base = matched || (isObj ? rawEntry : null);
  const rawImg =
    base?.imageUrl ||
    base?.vignetteUrl ||
    base?.iconUrl ||
    base?.image ||
    base?.img ||
    base?.path ||
    resolveLegacyStaticPath(sid) ||
    null;

  const rawName = String(base?.name || base?.nom || base?.label || '').trim();
  const name =
    rawName || (rawImg && /Pictures\/sign-/i.test(rawImg) ? humanizeLegacySignName(rawImg) : sid);
  const description = String(base?.description || base?.consigne || base?.action || '').trim();

  return {
    id: base?.id || sid,
    signalId: sid,
    name,
    nom: name,
    type: base?.type || base?.gestureType || 'signal',
    description,
    consigne: description,
    imageUrl: rawImg
  };
}

/**
 * Résout directement les Signes du Mestre depuis `preRollSettings` et `measureSignals[]`
 * selon la priorité : `mestreSignals[]` > `metadata.rhythmSignals[]` > `signalsCatalog` > `Pictures/sign-*.png`.
 *
 * @param {Object|null} presetOrParsedData - Preset ou `parsedData` Sequenciador
 * @param {Array} [signalsCatalog=[]] - Catalogue Firestore `/mestre_signals`
 * @returns {Array<Object>} Liste normalisée compatible Organizador
 */
export function resolveSequencerSignalsFromPreset(presetOrParsedData, signalsCatalog = []) {
  const data = presetOrParsedData?.parsedData || presetOrParsedData;
  if (!data || typeof data !== 'object') return [];

  const lookupSources = [data.mestreSignals, data.metadata?.rhythmSignals, signalsCatalog];
  const resolved = [];

  // 1. Signaux d'appel de pré-roll
  const preRoll = data.preRollSettings;
  if (preRoll && preRoll.enabled) {
    const measuresCount = Number(preRoll.measuresCount) || (preRoll.startSignalMeasure2Id ? 2 : 1);
    const preRollEntries = [
      { id: preRoll.startSignalMeasure1Id, preRollMeasure: 1 },
      measuresCount >= 2 ? { id: preRoll.startSignalMeasure2Id, preRollMeasure: 2 } : null
    ].filter((entry) => entry && entry.id);

    for (const entry of preRollEntries) {
      const sig = lookupSignalEntry(entry.id, lookupSources);
      if (sig) {
        resolved.push({
          ...sig,
          mesure: 0,
          isPreRoll: true,
          preRollMeasure: entry.preRollMeasure,
          type: sig.type === 'signal' ? 'preroll' : sig.type
        });
      }
    }
  }

  // 2. Signaux par mesure (`measureSignals[]`, 0-indexé -> `mesure` 1-indexé)
  const rawMeasureSignals = data.measureSignals;
  if (Array.isArray(rawMeasureSignals)) {
    rawMeasureSignals.forEach((entry, mIdx) => {
      if (!entry) return;
      const sig = lookupSignalEntry(entry, lookupSources);
      if (sig) resolved.push({ ...sig, mesure: mIdx + 1, isPreRoll: false, preRollMeasure: null });
    });
  } else if (rawMeasureSignals && typeof rawMeasureSignals === 'object') {
    Object.keys(rawMeasureSignals)
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 0)
      .sort((a, b) => a - b)
      .forEach((mIdx) => {
        const entry = rawMeasureSignals[mIdx] ?? rawMeasureSignals[String(mIdx)];
        if (!entry) return;
        const sig = lookupSignalEntry(entry, lookupSources);
        if (sig) resolved.push({ ...sig, mesure: mIdx + 1, isPreRoll: false, preRollMeasure: null });
      });
  }

  return resolved;
}
