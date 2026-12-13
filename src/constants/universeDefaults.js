/**
 * Référentiel centralisé des Univers Culturels, Instruments par défaut et Vocabulaire métier
 * Écosystème O Girador — Organizador
 */
import { UNIVERSE_TERMINOLOGY } from './universeTerminology.js';
import {
  UNIVERSE_DEFAULT_PUPITRE_SPECIALTIES,
  getUniverseDefaultPupitreSpecialties
} from './universeSpecialtyDefaults.js';

export {
  UNIVERSE_TERMINOLOGY,
  UNIVERSE_DEFAULT_PUPITRE_SPECIALTIES,
  getUniverseDefaultPupitreSpecialties
};

export const UNIVERSE_DEFAULT_INSTRUMENTS = {
  maracatu: [
    'Alfaia',
    'Caixa',
    'Tarol',
    'Gonguê',
    'Agbê',
    'Mineiro',
    'Timbal',
    'Chant',
    'Danse'
  ],
  batucada: [
    'Surdo 1',
    'Surdo 2',
    'Surdo 3',
    'Repique',
    'Caixa',
    'Timba',
    'Chocalho',
    'Tambourin',
    'Agogô',
    'Chant',
    'Danse'
  ],
  sambareggae: [
    'Surdo Fundo',
    'Surdo Dobra',
    'Surdo Resposta',
    'Repique',
    'Timbal',
    'Caixa',
    'Chant',
    'Danse'
  ],
  samba: [
    'Surdo 1 (Primeira)',
    'Surdo 2 (Segunda)',
    'Surdo 3 (Terceira)',
    'Caixa de Guerra',
    'Tarol',
    'Repinique',
    'Tamborim',
    'Chocalho',
    'Cuíca',
    'Agogô',
    'Chant',
    'Passistas'
  ],
  capoeira: [
    'Berimbau Gunga',
    'Berimbau Médio',
    'Berimbau Viola',
    'Pandeiro',
    'Atabaque',
    'Agogô',
    'Chant'
  ]
};

/**
 * Normalise l'identifiant d'univers avec repli strict sur 'maracatu'
 * @param {string} universeId
 * @returns {'maracatu' | 'batucada' | 'sambareggae' | 'samba' | 'capoeira'}
 */
export function normalizeUniverseId(universeId) {
  if (!universeId || typeof universeId !== 'string') return 'maracatu';
  const clean = universeId.trim().toLowerCase().replace(/[\s_-]+/g, '');
  return UNIVERSE_DEFAULT_INSTRUMENTS[clean] ? clean : 'maracatu';
}

/**
 * Récupère la liste des instruments par défaut selon l'univers
 * @param {string} universeId
 * @returns {string[]}
 */
export function getUniverseDefaultInstruments(universeId) {
  const norm = normalizeUniverseId(universeId);
  return [...(UNIVERSE_DEFAULT_INSTRUMENTS[norm] || UNIVERSE_DEFAULT_INSTRUMENTS.maracatu)];
}

/**
 * Récupère le dictionnaire de terminologie selon l'univers
 * @param {string} universeId
 * @returns {typeof UNIVERSE_TERMINOLOGY['maracatu']}
 */
export function getUniverseTerminology(universeId) {
  const norm = normalizeUniverseId(universeId);
  return UNIVERSE_TERMINOLOGY[norm] || UNIVERSE_TERMINOLOGY.maracatu;
}
