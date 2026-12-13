/**
 * Résolution multi-univers des sections et pupitres du Trombinoscope (Lot 7.2).
 * - Pour `maracatu` : préserve à 100 % le regroupement historique (Alfaias, Caixas, Gonguê, Sementes, Danse).
 * - Pour tout autre univers (`batucada`, `sambareggae`, `samba`, `capoeira`) : construit les sections
 *   dynamiquement depuis `instrumentsDisponibles` / `linkedInstruments` / `universeDefaults` sans fusionner
 *   en `Sementes` ni faire tomber les musiciens en « En cours d'orientation ».
 */

import {
  normalizeUniverseId,
  getUniverseDefaultInstruments
} from '../constants/universeDefaults.js';
import { getInstrumentIconPath } from './instrumentUtils.js';
import { filterPublicPercussionInstruments, computePupitresList } from './tagUtils.js';

/** Normalise une chaîne pour comparaison robuste (minuscules, sans accents). */
export function normalizePupitreKey(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/** Génère un identifiant de section stable à partir d'un nom de pupitre. */
export function slugifyPupitreId(label) {
  return normalizePupitreKey(label)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'autre';
}

/** Indique si la famille `Sementes` doit être appliquée (univers Maracatu ou configurée). */
export function shouldFuseMaracatuSementes({
  universeId = 'maracatu',
  instrumentsDisponibles = [],
  linkedInstruments = []
} = {}) {
  if (normalizeUniverseId(universeId) === 'maracatu') return true;
  const hasExplicitSementes = (instrumentsDisponibles || []).some(
    (inst) => normalizePupitreKey(inst).includes('semente')
  );
  if (hasExplicitSementes) return true;
  return (linkedInstruments || []).some(
    (group) => normalizePupitreKey(group?.name || '').includes('semente')
  );
}

/**
 * Construit la liste ordonnée des sections de pupitres du Trombinoscope selon l'univers actif.
 */
export function buildTrombinoscopePupitres({
  universeId = 'maracatu',
  instrumentsDisponibles = [],
  linkedInstruments = [],
  hasDanceSection = true,
  maracatuDefaultSections = []
} = {}) {
  const normUniverse = normalizeUniverseId(universeId);
  if (normUniverse === 'maracatu' && maracatuDefaultSections.length > 0) {
    return hasDanceSection
      ? [...maracatuDefaultSections]
      : maracatuDefaultSections.filter((p) => p.id !== 'danse');
  }

  const rawSource = Array.isArray(instrumentsDisponibles) && instrumentsDisponibles.length > 0
    ? instrumentsDisponibles
    : getUniverseDefaultInstruments(normUniverse);

  const percussionList = filterPublicPercussionInstruments(rawSource).filter((inst) => {
    const k = normalizePupitreKey(inst);
    return k && !k.includes('chant') && !k.includes('vocal') && !k.includes('voix');
  });
  const consolidated = computePupitresList(percussionList, linkedInstruments);

  const sections = [];
  const seenIds = new Set();
  for (const label of consolidated) {
    const id = slugifyPupitreId(label);
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);
    const matchingLink = (linkedInstruments || []).find(
      (g) => normalizePupitreKey(g?.name || '') === normalizePupitreKey(label)
    );
    const linkMembers = Array.isArray(matchingLink?.instruments) ? matchingLink.instruments : [];
    sections.push({
      id,
      name: label,
      label,
      icon: getInstrumentIconPath(linkMembers[0] || label),
      colorKey: label,
      aliases: [label, ...linkMembers].map(normalizePupitreKey).filter(Boolean)
    });
  }

  if (hasDanceSection && !seenIds.has('danse')) {
    sections.push({
      id: 'danse',
      name: 'Danse',
      label: 'Danse',
      icon: '/icones/danse.svg',
      colorKey: 'Danse',
      aliases: ['danse', 'dance', 'passistas']
    });
  }
  return sections;
}

/**
 * Fait correspondre un libellé d'instrument à l'identifiant d'une section dynamique multi-univers.
 */
export function matchInstrumentToDynamicPupitre(rawInstrument, sections = []) {
  const normInst = normalizePupitreKey(rawInstrument);
  if (!normInst || normInst === 'en attente' || normInst === 'en_attente') return null;

  // 1. Correspondance exacte sur id, label ou alias
  for (const sec of sections) {
    const aliases = Array.isArray(sec.aliases) ? sec.aliases : [normalizePupitreKey(sec.label || sec.name)];
    if (sec.id === normInst || aliases.includes(normInst)) {
      return sec.id;
    }
  }

  // 2. Correspondance par inclusion / famille (ex: 'Surdo 1' <-> 'Surdo')
  for (const sec of sections) {
    const aliases = Array.isArray(sec.aliases) ? sec.aliases : [normalizePupitreKey(sec.label || sec.name)];
    if (aliases.some((alias) => alias && (normInst.includes(alias) || alias.includes(normInst)))) {
      return sec.id;
    }
  }

  // 3. Instrument réel non encore listé dans la config : section dynamique dédiée plutôt qu'orientation
  if (normInst.includes('chant') || normInst.includes('voix') || normInst.includes('vocal')) {
    return null;
  }
  return slugifyPupitreId(rawInstrument);
}

/** Crée une définition de section de secours pour un instrument dynamique rencontré chez un membre. */
export function createDynamicFallbackSection(rawInstrument) {
  const label = String(rawInstrument || '').trim();
  return {
    id: slugifyPupitreId(label),
    name: label,
    label,
    icon: getInstrumentIconPath(label),
    colorKey: label,
    aliases: [normalizePupitreKey(label)]
  };
}

/**
 * Résout le nom consolidé d'un pupitre à partir des liaisons configurées et des règles Maracatu.
 *
 * @param {string} inst Libellé brut d'instrument
 * @param {Object} [options] Contexte d'univers et instruments liés
 * @returns {string|null} Nom du pupitre consolidé ou null
 */
export function resolvePupitreDisplayName(inst, { linkedInstruments = [], universeId = 'maracatu', instrumentsDisponibles = [] } = {}) {
  if (!inst) return null;
  const cleanInst = String(inst).trim();
  const parts = cleanInst.split(' + ').map((p) => p.trim());

  const match = linkedInstruments.find((group) => {
    const groupInsts = group.instruments || (Array.isArray(group) ? group : [group.inst1, group.inst2].filter(Boolean));
    if (groupInsts.length !== parts.length) return false;
    const sortedGroup = [...groupInsts].map((s) => String(s).toLowerCase().trim()).sort();
    const sortedParts = [...parts].map((s) => String(s).toLowerCase().trim()).sort();
    return sortedGroup.every((val, idx) => val === sortedParts[idx]);
  });
  if (match && match.name && match.name.trim()) return match.name.trim();

  const lowerClean = cleanInst.toLowerCase();
  const containingGroup = linkedInstruments.find((group) => {
    const groupInsts = (group.instruments || (Array.isArray(group) ? group : [group.inst1, group.inst2].filter(Boolean)))
      .map((i) => String(i).toLowerCase().trim());
    return groupInsts.includes(lowerClean) || (group.name && group.name.toLowerCase().trim() === lowerClean);
  });
  if (containingGroup && containingGroup.name && containingGroup.name.trim()) {
    return containingGroup.name.trim();
  }

  if (shouldFuseMaracatuSementes({ universeId, instrumentsDisponibles, linkedInstruments })) {
    if (lowerClean.includes('agbe') || lowerClean.includes('agbê') || lowerClean.includes('mineiro') || lowerClean.includes('semente')) {
      return 'Sementes';
    }
    if (lowerClean.includes('caixa') || lowerClean.includes('tarol')) {
      return 'Caixas';
    }
  }
  return null;
}
