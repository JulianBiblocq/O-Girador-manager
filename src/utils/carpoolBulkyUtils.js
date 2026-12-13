/**
 * Utilitaires centralisés pour la terminologie multi-univers du fût volumineux
 * et la rétrocompatibilité des champs Firestore de covoiturage / profil véhicule.
 */

import { UNIVERSE_TERMINOLOGY } from '../constants/universeDefaults.js';

/**
 * Résout l'identifiant d'univers à partir d'une liste ordonnée de candidats.
 *
 * @param {...(string|undefined|null)} candidates Sources possibles d'identifiant d'univers
 * @returns {string} Identifiant d'univers normalisé (repli sur `'maracatu'`)
 */
export function resolveBulkyUniverseId(...candidates) {
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim().toLowerCase();
    }
  }
  return 'maracatu';
}

/**
 * Convertit une valeur brute en entier positif ou nul, ou retourne `fallback`.
 *
 * @param {*} raw Valeur lue depuis Firestore ou un état de formulaire
 * @param {number} fallback Valeur de repli si absente ou invalide
 * @returns {number} Nombre fini >= 0
 */
function toNonNegativeNumber(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
}

/**
 * Retourne la terminologie bilingue (FR / PT-BR) du gros instrument transportable
 * en coffre selon l'univers culturel actif.
 *
 * @param {string} [universeId='maracatu'] Identifiant de l'univers culturel
 * @param {string} [locale='fr'] Code langue actif (`'fr'` ou `'pt'`)
 * @returns {Object} Dictionnaire complet des libellés et placeholders
 */
export function getCarpoolBulkyTerminology(universeId, locale = 'fr') {
  const hasExplicit = universeId !== undefined && universeId !== null && String(universeId).trim() !== '';
  const norm = hasExplicit ? String(universeId).trim().toLowerCase().replace(/[\s_-]+/g, '') : 'maracatu';
  const isPt = String(locale || 'fr').toLowerCase().startsWith('pt');
  const entry = UNIVERSE_TERMINOLOGY[norm];

  const singular = entry
    ? entry.bulkyInstrumentSingular
    : (isPt ? 'Tambor grande' : 'Gros fût');
  const plural = entry
    ? entry.bulkyInstrumentPlural
    : (isPt ? 'Tambores grandes' : 'Gros fûts');

  const isFemininePt = norm === 'maracatu';
  const startsWithVowelFr = norm === 'maracatu' || norm === 'capoeira';
  const frPartitive = startsWithVowelFr ? "d'" : 'de ';
  const transportedFr = isFemininePt ? 'transportées' : 'transportés';
  const transportedPt = isFemininePt ? 'transportadas' : 'transportados';
  const possessivePt = isFemininePt ? 'minha' : 'meu';
  const trunkLabel = isPt ? `Porta-malas (${plural})` : `Coffre (${plural})`;

  return {
    universe: norm,
    locale: isPt ? 'pt' : 'fr',
    instrumentSingular: singular,
    instrumentName: plural,
    trunkLabel,
    trunkVolumeLabel: trunkLabel,
    transportedLabel: isPt ? `${plural} ${transportedPt}:` : `${plural} ${transportedFr} :`,
    carCardBadge: isPt ? `${plural}:` : `${plural} :`,
    placeholder: isPt
      ? `Ex.: Levo 2 ${plural}, meu porta-malas fica cheio...`
      : `Ex : Je prends 2 ${plural}, mon coffre est plein...`,
    seatsExplanation: isPt
      ? `Quantidade de ${plural} que cabem no porta-malas sem ocupar os bancos.`
      : `Nombre ${frPartitive}${plural} logeables dans le coffre sans encombrer les sièges.`,
    rsvpTransportNotice: isPt
      ? `Preciso de transporte para ${possessivePt} ${singular} / instrumento volumoso no comboio`
      : `J'ai besoin qu'on transporte mon ${singular} / instrument encombrant dans le convoi`,
    rsvpTransportDesc: isPt
      ? `Marque esta opção se você for por meios próprios ou procurar vaga, mas precisar enviar um instrumento volumoso (${singular}) no comboio.`
      : `Cochez cette case si vous vous déplacez par vos propres moyens ou cherchez une place mais devez confier un instrument volumineux (${singular}) au convoi.`
  };
}

/**
 * Formate l'unité instrumentale en minuscules selon la quantité (singulier / pluriel).
 *
 * @param {Object} term Objet issu de `getCarpoolBulkyTerminology`
 * @param {number} count Quantité numérique
 * @returns {string} Libellé accordé
 */
export function formatBulkyUnit(term, count) {
  const safeTerm = term || getCarpoolBulkyTerminology('maracatu');
  return (Number(count) > 1 ? safeTerm.instrumentName : safeTerm.instrumentSingular).toLowerCase();
}

/**
 * Lit la capacité coffre d'un véhicule d'événement (`trunkBulkyCapacity ?? trunkAlfayaCapacity`).
 */
export function readCarTrunkBulkyCapacity(car, fallback = 0) {
  return toNonNegativeNumber(car?.trunkBulkyCapacity ?? car?.trunkAlfayaCapacity, fallback);
}

/**
 * Lit le nombre de gros instruments déclarés par un passager (`bulkyCount ?? alfayasCount`).
 */
export function readPassengerBulkyCount(passenger, fallback = 0) {
  return toNonNegativeNumber(passenger?.bulkyCount ?? passenger?.alfayasCount, fallback);
}

/**
 * Lit la capacité coffre par défaut d'un profil membre (`defaultTrunkBulkyCapacity ?? defaultTrunkCapacity`).
 */
export function readProfileTrunkBulkyCapacity(profile, fallback = 1) {
  const raw =
    profile?.defaultTrunkBulkyCapacity ??
    profile?.defaultTrunkCapacity ??
    profile?.trunkBulkyCapacity ??
    profile?.trunkAlfayaCapacity;
  return toNonNegativeNumber(raw, fallback);
}

/**
 * Construit les deux clés synchronisées de capacité coffre sur un véhicule d'événement.
 */
export function buildCarTrunkCapacityFields(value) {
  const count = Math.max(0, parseInt(value, 10) || 0);
  return { trunkBulkyCapacity: count, trunkAlfayaCapacity: count };
}

/**
 * Construit les deux clés synchronisées d'instruments transportés pour un passager.
 */
export function buildPassengerBulkyCountFields(value) {
  const count = Math.max(0, parseInt(value, 10) || 0);
  return { bulkyCount: count, alfayasCount: count };
}

/**
 * Construit les deux clés synchronisées de capacité coffre sur le profil membre.
 */
export function buildProfileTrunkCapacityFields(value) {
  const count = Math.max(0, parseInt(value, 10) || 0);
  return { defaultTrunkBulkyCapacity: count, defaultTrunkCapacity: count };
}

/**
 * Construit le sous-objet véhicule normalisé pour l'état ou la sauvegarde d'un profil membre.
 */
export function buildProfileVehicleFields(source, fallbackProfile = null) {
  const hasVehicle = Boolean(source?.hasVehicle);
  const seatsRaw = hasVehicle
    ? source?.defaultPassengerSeats
    : (fallbackProfile?.defaultPassengerSeats ?? source?.defaultPassengerSeats);
  const trunkSource = hasVehicle ? source : (fallbackProfile || source);
  const trunkDefault = hasVehicle ? 0 : 1;
  return {
    hasVehicle,
    vehicleType: (hasVehicle ? source?.vehicleType : fallbackProfile?.vehicleType) || 'Berline',
    defaultPassengerSeats: seatsRaw !== undefined ? (parseInt(seatsRaw, 10) || 0) : 3,
    ...buildProfileTrunkCapacityFields(readProfileTrunkBulkyCapacity(trunkSource, trunkDefault)),
    hasRoofBars: hasVehicle ? Boolean(source?.hasRoofBars) : false,
    hasTowHitch: hasVehicle ? Boolean(source?.hasTowHitch) : false
  };
}
