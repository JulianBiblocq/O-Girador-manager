/**
 * Construit le document `/inventory` créé lors du baptême d'un chantier d'atelier,
 * en propageant le modèle lié, le diamètre en pouces et `lutherieSpec`.
 */
import { getPhysicalInventoryFamilies, getDefaultInstrumentType } from './inventoryConstants.js';
import { normalizeLutherieSpec } from '../../utils/lutherieSpecUtils.js';

/** Parse un diamètre optionnel en pouces dans les bornes `[4..36]`. */
function parseValidDiameter(raw) {
  if (raw === '' || raw === null || raw === undefined) return null;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 4 && num <= 36 ? Number(num.toFixed(2)) : null;
}

/** Construit le payload instrument complet pour `baptizeProjectInstrument`. */
export function buildBaptizedInstrumentPayload({ groupId, model, formData = {}, settingsData = {} }) {
  const effectiveUniverse = settingsData?.universeId || settingsData?.universe;
  const type = model?.type || getDefaultInstrumentType(getPhysicalInventoryFamilies(effectiveUniverse)) || model?.nom || '';
  const kitChecklist = formData.kitAccessoires
    ? formData.kitAccessoires.split(',').map((s) => s.trim()).filter(Boolean).map((nom, idx) => ({ id: Date.now() + idx, nom, checked: true }))
    : [];
  const rawDiam = formData.diameterInches !== undefined && formData.diameterInches !== ''
    ? formData.diameterInches
    : (model?.diameterInches ?? model?.lutherieSpec?.diameterInches);
  const validDiam = parseValidDiameter(rawDiam);
  const lutherieSpec = normalizeLutherieSpec(
    { ...(model?.lutherieSpec || {}), ...(validDiam !== null ? { diameterInches: validDiam } : {}) },
    null,
    { instrumentType: type }
  );

  return {
    groupId,
    nom: formData.nom,
    type,
    modelId: model?.id || '',
    etat: 'Neuf',
    proprietaire: formData.proprietaire || 'Association',
    localisationPhysique: formData.localisationPhysique || 'Local',
    status: 'En stock',
    assignations: [],
    kitChecklist,
    ...(validDiam !== null ? { diameterInches: validDiam } : {}),
    lutherieSpec
  };
}
