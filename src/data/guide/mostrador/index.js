/**
 * Agrégateur du Manuel Interactif de Mostrador (Panorama + 4 pôles / 12 fiches `mo-01`..`mo-12`).
 */
import { MOSTRADOR_PANORAMA, MOSTRADOR_POLE_0_PANORAMA } from './pole0Panorama.js';
import { MOSTRADOR_POLE_1 } from './pole1IdentiteSeo.js';
import { MOSTRADOR_POLE_2 } from './pole2HistoireMedias.js';
import { MOSTRADOR_POLE_3 } from './pole3AgendaBooking.js';
import { MOSTRADOR_POLE_4 } from './pole4BenevolesPonts.js';

export {
  MOSTRADOR_PANORAMA,
  MOSTRADOR_POLE_0_PANORAMA,
  MOSTRADOR_POLE_1,
  MOSTRADOR_POLE_2,
  MOSTRADOR_POLE_3,
  MOSTRADOR_POLE_4
};

export const MOSTRADOR_GUIDE_POLES = Object.freeze([
  MOSTRADOR_POLE_0_PANORAMA,
  MOSTRADOR_POLE_1,
  MOSTRADOR_POLE_2,
  MOSTRADOR_POLE_3,
  MOSTRADOR_POLE_4
]);

export const MOSTRADOR_ALL_GUIDE_CARDS = Object.freeze(
  MOSTRADOR_GUIDE_POLES.flatMap((pole) => pole.cards)
);

export function findMostradorGuideCard(cardId) {
  if (!cardId) return null;
  const norm = String(cardId).trim().toLowerCase();
  return MOSTRADOR_ALL_GUIDE_CARDS.find((card) => card.id.toLowerCase() === norm) || null;
}
