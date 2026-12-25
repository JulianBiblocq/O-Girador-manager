/**
 * Point d'entrée unifié du double référentiel de guides interactifs (`Organizador` 16 + `Mostrador` 12).
 * Mode Clair uniquement (`urlLight`).
 */
import {
  ORGANIZADOR_PANORAMA,
  ORGANIZADOR_GUIDE_POLES,
  ORGANIZADOR_ALL_GUIDE_CARDS,
  findOrganizadorGuideCard
} from './organizador/index.js';
import {
  MOSTRADOR_PANORAMA,
  MOSTRADOR_GUIDE_POLES,
  MOSTRADOR_ALL_GUIDE_CARDS,
  findMostradorGuideCard
} from './mostrador/index.js';

export * from './guideHelpers.js';
export {
  ORGANIZADOR_PANORAMA,
  ORGANIZADOR_GUIDE_POLES,
  ORGANIZADOR_ALL_GUIDE_CARDS,
  findOrganizadorGuideCard,
  MOSTRADOR_PANORAMA,
  MOSTRADOR_GUIDE_POLES,
  MOSTRADOR_ALL_GUIDE_CARDS,
  findMostradorGuideCard
};

export const GUIDE_BOOKS = Object.freeze({
  organizador: Object.freeze({
    id: 'organizador',
    label: 'Organizador',
    panorama: ORGANIZADOR_PANORAMA,
    poles: ORGANIZADOR_GUIDE_POLES,
    cards: ORGANIZADOR_ALL_GUIDE_CARDS
  }),
  mostrador: Object.freeze({
    id: 'mostrador',
    label: 'Mostrador',
    panorama: MOSTRADOR_PANORAMA,
    poles: MOSTRADOR_GUIDE_POLES,
    cards: MOSTRADOR_ALL_GUIDE_CARDS
  })
});
