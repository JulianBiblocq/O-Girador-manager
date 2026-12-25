/**
 * Agrégateur du Manuel Interactif d'Organizador (Panorama + 5 pôles / 16 fiches `or-01`..`or-16`).
 */
import { ORGANIZADOR_PANORAMA, ORGANIZADOR_POLE_0_PANORAMA } from './pole0Panorama.js';
import { ORGANIZADOR_POLE_1 } from './pole1TroupeAgenda.js';
import { ORGANIZADOR_POLE_2 } from './pole2RepertoireBula.js';
import { ORGANIZADOR_POLE_3 } from './pole3LutherieCostumes.js';
import { ORGANIZADOR_POLE_4 } from './pole4BureauDiffusion.js';
import { ORGANIZADOR_POLE_5_PART_1 } from './pole5EcosystemBridges.js';
import { ORGANIZADOR_POLE_5_PART_2, ORGANIZADOR_POLE_5 as POLE_5_META } from './pole5EcosystemBridgesExtra.js';

export const ORGANIZADOR_POLE_5 = Object.freeze({
  ...POLE_5_META,
  cards: Object.freeze([...ORGANIZADOR_POLE_5_PART_1, ...ORGANIZADOR_POLE_5_PART_2])
});

export {
  ORGANIZADOR_PANORAMA,
  ORGANIZADOR_POLE_0_PANORAMA,
  ORGANIZADOR_POLE_1,
  ORGANIZADOR_POLE_2,
  ORGANIZADOR_POLE_3,
  ORGANIZADOR_POLE_4
};

export const ORGANIZADOR_GUIDE_POLES = Object.freeze([
  ORGANIZADOR_POLE_0_PANORAMA,
  ORGANIZADOR_POLE_1,
  ORGANIZADOR_POLE_2,
  ORGANIZADOR_POLE_3,
  ORGANIZADOR_POLE_4,
  ORGANIZADOR_POLE_5
]);

export const ORGANIZADOR_ALL_GUIDE_CARDS = Object.freeze(
  ORGANIZADOR_GUIDE_POLES.flatMap((pole) => pole.cards)
);

export function findOrganizadorGuideCard(cardId) {
  if (!cardId) return null;
  const norm = String(cardId).trim().toLowerCase();
  return ORGANIZADOR_ALL_GUIDE_CARDS.find((card) => card.id.toLowerCase() === norm) || null;
}
