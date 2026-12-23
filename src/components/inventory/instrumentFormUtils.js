/**
 * Helpers purs pour initialiser, normaliser et construire les payloads du formulaire d'inventaire.
 */
import {
  getPhysicalInventoryFamilies,
  normalizeInstrumentAttribution
} from './inventoryConstants.js';
import { normalizeLutherieSpec } from '../../utils/lutherieSpecUtils.js';

export {
  extractLutherieClipboard,
  saveLutherieClipboard,
  readLutherieClipboard,
  applyLutherieClipboard,
  buildDuplicatedInstrumentFormData,
  computeInventorySupplyDeltas
} from './instrumentClipboardUtils.js';

const DEFAULT_CAUTION = Object.freeze({
  montant: 150,
  statut: 'non_requise',
  type: 'cheque',
  referencePiece: '',
  dateReception: null,
  encaisse: false
});

/** Retourne l'état initial vierge du formulaire d'ajout d'instrument. */
export function createEmptyInstrumentFormData(defaultInstrumentType = '') {
  return {
    nom: '',
    type: defaultInstrumentType || '',
    etat: 'Bon',
    proprietaire: 'Association',
    localisationPhysique: 'Local',
    assignations: [],
    status: 'En stock',
    borrowedBy: '',
    etuiFourni: false,
    kit: '',
    modelId: '',
    nomenclature: [],
    kitChecklist: [],
    lutherieSpec: null,
    regimeMiseADisposition: 'pret_gratuit',
    cautionRequise: false,
    caution: { ...DEFAULT_CAUTION }
  };
}

/** Convertit un document `/inventory` existant en état de formulaire d'édition. */
export function mapInstrumentToFormData(inst) {
  const attr = normalizeInstrumentAttribution(inst);
  return {
    nom: inst.nom || '',
    type: inst.type || '',
    etat: inst.etat || 'Bon',
    proprietaire: inst.proprietaire || 'Association',
    localisationPhysique: inst.localisationPhysique || 'Local',
    assignations: inst.assignations || [],
    status: inst.status || 'En stock',
    borrowedBy: inst.borrowedBy || '',
    etuiFourni: inst.etuiFourni || false,
    kit: inst.kit || '',
    modelId: inst.modelId || '',
    nomenclature: inst.nomenclature || [],
    kitChecklist: inst.kitChecklist || [],
    historiqueMouvements: inst.historiqueMouvements || [],
    lutherieSpec: inst.lutherieSpec ? { ...inst.lutherieSpec } : null,
    regimeMiseADisposition: attr.regimeMiseADisposition,
    cautionRequise: attr.cautionRequise,
    caution: attr.caution
  };
}

/** Construit le payload Firestore normalisé tout en préservant `lutherieSpec.sectionId`. */
export function buildInstrumentPayload(formData, targetGroupId, existingInst = null) {
  const isCautionReq = Boolean(formData.cautionRequise);
  const cautionData = formData.caution || {};
  const cautionStatut = isCautionReq
    ? (cautionData.statut && cautionData.statut !== 'non_requise' ? cautionData.statut : 'en_attente')
    : 'non_requise';
  const refPiece = cautionData.referencePiece || cautionData.reference || '';
  const typeGarantie = cautionData.type || cautionData.typeGarantie || 'cheque';
  const nextSpec = formData.lutherieSpec === undefined
    ? existingInst?.lutherieSpec || null
    : normalizeLutherieSpec(formData.lutherieSpec, existingInst?.lutherieSpec || null, { instrumentType: formData.type });

  return {
    nom: formData.nom.trim(),
    type: formData.type,
    etat: formData.etat,
    proprietaire: formData.proprietaire,
    localisationPhysique: formData.localisationPhysique,
    assignations: formData.assignations || [],
    status: formData.status || 'En stock',
    borrowedBy: formData.status === 'Emprunté' ? (formData.borrowedBy || null) : null,
    etuiFourni: formData.etuiFourni || false,
    kit: formData.kit || '',
    modelId: formData.modelId || '',
    nomenclature: formData.nomenclature || [],
    kitChecklist: formData.kitChecklist || [],
    lutherieSpec: nextSpec,
    regimeMiseADisposition: formData.regimeMiseADisposition || 'pret_gratuit',
    cautionRequise: isCautionReq,
    caution: {
      montant: cautionData.montant !== undefined && cautionData.montant !== '' ? Number(cautionData.montant) : 150,
      statut: cautionStatut,
      type: typeGarantie,
      typeGarantie,
      referencePiece: refPiece,
      reference: refPiece,
      dateReception: cautionData.dateReception || null,
      dateRestitution: cautionData.dateRestitution || null,
      encaisse: Boolean(cautionData.encaisse)
    },
    groupId: targetGroupId
  };
}

/** Résout la liste des familles physiques proposées dans la modale d'édition d'instrument. */
export function resolveModalInstrumentTypes(propAvailableTypes, associationData, universeId, currentType) {
  const effectiveUniverse = universeId || associationData?.universeId || associationData?.universe;
  const list = Array.isArray(propAvailableTypes) && propAvailableTypes.length > 0
    ? [...propAvailableTypes]
    : getPhysicalInventoryFamilies(effectiveUniverse, currentType);
  if (currentType && !list.some((tOpt) => tOpt.toLowerCase() === currentType.toLowerCase())) {
    const autreIdx = list.indexOf('Autre');
    if (autreIdx !== -1) list.splice(autreIdx, 0, currentType);
    else list.push(currentType);
  }
  return list;
}

/** Classe Tailwind du sélecteur d'état physique dans la table d'inventaire. */
export function getInventoryEtatSelectClass(etat) {
  if (etat === 'À réparer' || etat === 'Para consertar') {
    return 'bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 border-red-400 font-black';
  }
  if (etat === 'Neuf') {
    return 'bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400 border-green-400';
  }
  return 'bg-cordel-bg-light/90 text-cordel-wood border-encre-noire/20';
}

/** Classe Tailwind du sélecteur de statut d'usage dans la table d'inventaire. */
export function getInventoryStatusSelectClass(status) {
  if (status === 'Emprunté') {
    return 'bg-amber-100 dark:bg-amber-950/30 border-amber-400 text-amber-800 dark:text-amber-300';
  }
  if (status === 'En réparation') {
    return 'bg-red-100 dark:bg-red-950/30 border-red-400 text-red-800 dark:text-red-300';
  }
  return 'bg-green-100 dark:bg-green-950/30 border-green-400 text-green-800 dark:text-green-300';
}
