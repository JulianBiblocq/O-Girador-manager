/**
 * Micro-presse-papier lutherie (scopé `sessionStorage` par `groupId` avec repli mémoire)
 * et helper de duplication rapide d'instrument.
 */
import { normalizePhysicalInstrumentFamily } from '../../constants/physicalInstrumentFamilies.js';
import { normalizeLutherieSpec } from '../../utils/lutherieSpecUtils.js';

const LUTHERIE_CLIPBOARD_MEMORY = new Map();

const RESET_CAUTION_FIELDS = Object.freeze({
  montant: 150,
  statut: 'non_requise',
  type: 'cheque',
  referencePiece: '',
  dateReception: null,
  dateRestitution: null,
  encaisse: false
});

function getClipboardStorageKey(groupId) {
  return `ogirador_lutherie_clip_${String(groupId || 'default').trim().toLowerCase()}`;
}

/** Extrait uniquement les spécifications lutherie réutilisables (`type`, `modelId`, `lutherieSpec`). */
export function extractLutherieClipboard(formData = {}) {
  const rawSpec = formData?.lutherieSpec;
  return {
    type: formData?.type || '',
    modelId: formData?.modelId || '',
    lutherieSpec: rawSpec && typeof rawSpec === 'object' ? { ...rawSpec } : null
  };
}

/** Sauvegarde les specs lutherie dans `sessionStorage` scopé par `groupId` (avec repli mémoire). */
export function saveLutherieClipboard(groupId, payload) {
  const key = getClipboardStorageKey(groupId);
  const clean = extractLutherieClipboard(payload);
  LUTHERIE_CLIPBOARD_MEMORY.set(key, clean);
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, JSON.stringify(clean));
  } catch {
    // Repli silencieux en mémoire si sessionStorage est indisponible
  }
  return clean;
}

/** Lit les specs lutherie copiées pour un `groupId` donné. */
export function readLutherieClipboard(groupId) {
  const key = getClipboardStorageKey(groupId);
  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    }
  } catch {
    // Repli sur la Map en mémoire
  }
  return LUTHERIE_CLIPBOARD_MEMORY.get(key) || null;
}

/**
 * Applique `{ type, modelId, lutherieSpec }` depuis le presse-papier sans toucher au nom,
 * à l'état, au propriétaire, à l'emprunteur, aux assignations, à l'historique ni à la caution.
 */
export function applyLutherieClipboard(currentFormData = {}, clipboardPayload = null) {
  if (!clipboardPayload || typeof clipboardPayload !== 'object') return currentFormData;
  const nextType = clipboardPayload.type || currentFormData.type || '';
  const prevFamily = normalizePhysicalInstrumentFamily(currentFormData.type).toLowerCase();
  const nextFamily = normalizePhysicalInstrumentFamily(nextType).toLowerCase();
  const copiedSpec = clipboardPayload.lutherieSpec && typeof clipboardPayload.lutherieSpec === 'object'
    ? { ...clipboardPayload.lutherieSpec }
    : null;
  if (copiedSpec) delete copiedSpec.sectionId;
  const prevSectionId = currentFormData?.lutherieSpec?.sectionId;
  const keepSectionId = prevSectionId && prevFamily && prevFamily === nextFamily ? prevSectionId : '';
  let nextSpec = copiedSpec;
  if (keepSectionId) nextSpec = { ...(nextSpec || {}), sectionId: keepSectionId };
  return {
    ...currentFormData,
    type: nextType,
    modelId: clipboardPayload.modelId ?? currentFormData.modelId ?? '',
    lutherieSpec: normalizeLutherieSpec(nextSpec, null, { instrumentType: nextType })
  };
}

/**
 * Prépare un nouveau formulaire dupliqué à partir de l'instrument créé :
 * incrémente `#N` → `#(N+1)` (sinon `''`), retire `sectionId` et réinitialise prêt/kit/caution.
 */
export function buildDuplicatedInstrumentFormData(formData = {}) {
  const rawName = String(formData.nom || '');
  const match = rawName.match(/^(.*?#\s*)(\d+)(\s*)$/);
  const nextNom = match
    ? `${match[1]}${String(Number(match[2]) + 1).padStart(match[2].length, '0')}${match[3]}`
    : '';
  const nextSpec = formData.lutherieSpec && typeof formData.lutherieSpec === 'object'
    ? { ...formData.lutherieSpec }
    : null;
  if (nextSpec) delete nextSpec.sectionId;
  const isCautionReq = Boolean(formData.cautionRequise);
  const srcCaution = formData.caution || {};
  return {
    ...formData,
    nom: nextNom,
    status: 'En stock',
    borrowedBy: '',
    assignations: [],
    historiqueMouvements: [],
    kitChecklist: [],
    nomenclature: [],
    lutherieSpec: nextSpec,
    caution: {
      ...RESET_CAUTION_FIELDS,
      montant: srcCaution.montant ?? RESET_CAUTION_FIELDS.montant,
      type: srcCaution.type || RESET_CAUTION_FIELDS.type,
      statut: isCautionReq ? 'en_attente' : 'non_requise'
    }
  };
}

/** Calcule les deltas de consommables à appliquer lors de la sauvegarde d'un instrument. */
export function computeInventorySupplyDeltas(oldChecklist = [], newChecklist = [], supplies = []) {
  if (!Array.isArray(supplies) || supplies.length === 0) return [];
  const deltas = [];
  newChecklist.filter((id) => !oldChecklist.includes(id)).forEach((supplyId) => {
    if (supplies.some((s) => s.id === supplyId)) deltas.push({ supplyId, delta: -1 });
  });
  oldChecklist.filter((id) => !newChecklist.includes(id)).forEach((supplyId) => {
    if (supplies.some((s) => s.id === supplyId)) deltas.push({ supplyId, delta: 1 });
  });
  return deltas;
}
