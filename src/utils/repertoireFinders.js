/**
 * Utilitaires purs de normalisation et d'appariement des ressources du Répertoire
 * (presets Sequenciador, toadas, fiches culturelles, chorégraphies Dançador et packs Cantador).
 */

import {
  getChoreoRepertoirePieceId,
  getChoreoTitle,
} from './dancadorChoreoNormalizer.js';

const isRecord = (value) => typeof value === 'object' && value !== null;

/**
 * Normalise une chaîne de caractères pour une comparaison souple et tolérante :
 * minuscules, suppression des accents (diacritiques), ponctuation et espaces superflus.
 *
 * @param {string|any} str Chaîne brute
 * @returns {string} Chaîne normalisée épurée
 */
export const normalizeString = (str) => {
  if (!str) return '';
  return str
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
};

/**
 * Recherche le meilleur preset ou rythme correspondant dans le catalogue Sequenciador.
 * Priorité : identifiant exact (`id`, `presetId`, `sequenceurId`, `jsonUrl`, `fileName`), puis titre normalisé.
 */
export function findMatchingPreset(pieceOrTitle, catalogRhythms = []) {
  if (!Array.isArray(catalogRhythms) || catalogRhythms.length === 0) return null;
  const isObj = isRecord(pieceOrTitle);
  const seqId = isObj ? (pieceOrTitle.sequenceurId || pieceOrTitle.sequenceurFileUrl) : null;
  const normTitle = normalizeString(isObj ? pieceOrTitle.titre : pieceOrTitle);

  if (seqId) {
    const directMatch = catalogRhythms.find(
      (r) =>
        r.id === seqId ||
        r.presetId === seqId ||
        r.jsonUrl === seqId ||
        (r.fileName && r.fileName === seqId)
    );
    if (directMatch) return directMatch;
  }

  return normTitle
    ? catalogRhythms.find((r) => normalizeString(r.titre || r.name || r.displayTitle) === normTitle) || null
    : null;
}

/**
 * Recherche la toada correspondante dans les documents de type 'song' du Varal.
 */
export function findMatchingToada(pieceOrTitle, toadasList = []) {
  if (!Array.isArray(toadasList) || toadasList.length === 0) return null;
  const isObj = isRecord(pieceOrTitle);
  const toadaId = isObj ? pieceOrTitle.toadaDocId : null;
  const normTitle = normalizeString(isObj ? pieceOrTitle.titre : pieceOrTitle);

  if (toadaId) {
    const directMatch = toadasList.find((t) => t.id === toadaId);
    if (directMatch) return directMatch;
  }

  return normTitle ? toadasList.find((t) => normalizeString(t.titre) === normTitle) || null : null;
}

/**
 * Recherche la fiche culturelle correspondante dans les documents du Varal.
 */
export function findMatchingCultureDoc(pieceOrTitle, cultureDocsList = []) {
  if (!Array.isArray(cultureDocsList) || cultureDocsList.length === 0) return null;
  const isObj = isRecord(pieceOrTitle);
  const cultureId = isObj
    ? (Array.isArray(pieceOrTitle.cultureDocIds) && pieceOrTitle.cultureDocIds.length > 0
        ? pieceOrTitle.cultureDocIds[0]
        : pieceOrTitle.cultureDocId)
    : null;
  const normTitle = normalizeString(isObj ? pieceOrTitle.titre : pieceOrTitle);

  if (cultureId) {
    const directMatch = cultureDocsList.find((c) => c.id === cultureId);
    if (directMatch) return directMatch;
  }

  return normTitle
    ? cultureDocsList.find((c) => normalizeString(c.titre || c.name) === normTitle) || null
    : null;
}

/**
 * Recherche la chorégraphie Dançador correspondante.
 * Priorité : `dancadorChoreoId`, puis référence Sequenciador, puis titre normalisé.
 */
export function findMatchingChoreography(pieceOrTitle, choreographies = []) {
  if (!Array.isArray(choreographies) || choreographies.length === 0) return null;
  const isObj = isRecord(pieceOrTitle);
  const choreoId = isObj ? pieceOrTitle.dancadorChoreoId : null;
  const seqId = isObj ? pieceOrTitle.sequenceurId : null;
  const normTitle = normalizeString(isObj ? pieceOrTitle.titre : pieceOrTitle);

  if (choreoId) {
    const direct = choreographies.find((c) => c.id === choreoId);
    if (direct) return direct;
  }

  if (seqId) {
    const seqMatch = choreographies.find(
      (c) =>
        c.sequenceurId === seqId ||
        c.presetId === seqId ||
        c.audioMasterId === seqId ||
        c.audioId === seqId
    );
    if (seqMatch) return seqMatch;
  }

  const pieceId = isObj ? pieceOrTitle.id : null;
  if (pieceId) {
    const pieceMatch = choreographies.find((c) => getChoreoRepertoirePieceId(c) === pieceId);
    if (pieceMatch) return pieceMatch;
  }

  return normTitle
    ? choreographies.find((c) => normalizeString(getChoreoTitle(c)) === normTitle) || null
    : null;
}

/**
 * Vérifie strictement si un chant ou morceau est validé et prêt dans Cantador
 * pour autoriser l'affichage du bouton d'entraînement aux adhérents.
 */
export function isCantadorValidated(item, activeCantadorPack = null) {
  if (!item && !activeCantadorPack) return false;
  if (
    item?.cantadorValidated === true ||
    item?.cantadorStatus === 'valide' ||
    item?.activeToada?.cantadorValidated === true ||
    item?.activeToada?.cantadorStatus === 'valide'
  ) {
    return true;
  }

  const pack = activeCantadorPack || item?.activeCantadorPack || null;
  return Boolean(
    pack &&
      (pack.status === 'valide' ||
        pack.status === 'publie' ||
        pack.cantadorValidated === true)
  );
}

/**
 * Recherche le pack Cantador correspondant dans le catalogue des `toada_packs`.
 */
export function findMatchingCantadorPack(pieceOrTitleOrId, toadaPacks = []) {
  if (!Array.isArray(toadaPacks) || toadaPacks.length === 0) return null;
  const isObj = isRecord(pieceOrTitleOrId);
  const targetId = isObj
    ? (pieceOrTitleOrId.cantadorToadaId || pieceOrTitleOrId.toadaId || pieceOrTitleOrId.id)
    : pieceOrTitleOrId;
  const rawTitle = isObj
    ? (pieceOrTitleOrId.titre || pieceOrTitleOrId.title || pieceOrTitleOrId.nom)
    : pieceOrTitleOrId;
  const normTitle = normalizeString(rawTitle);

  if (targetId) {
    const directMatch = toadaPacks.find((p) => p.id === targetId);
    if (directMatch) return directMatch;
  }

  if (!normTitle) return null;
  return (
    toadaPacks.find((p) => {
      const pTitle = normalizeString(
        p.title || p.titre || p.nom || p.metadata?.title || p.metadata?.toada || p.project?.title
      );
      return pTitle && pTitle === normTitle;
    }) || null
  );
}
