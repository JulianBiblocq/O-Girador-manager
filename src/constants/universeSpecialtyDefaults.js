/**
 * Préréglages initiaux des sous-rôles / spécialités par pupitre selon l'univers culturel.
 * Alignés sur UNIVERSE_DEFAULT_INSTRUMENTS sans altérer l'Inventaire ni Sequenciador.
 */

function createPresetEntry(roles, options = {}) {
  return {
    enabled: options.enabled !== false,
    allowNeutralOnStage: options.allowNeutralOnStage !== false,
    defaultOnValidate: options.defaultOnValidate ?? null,
    roles
  };
}

const REPINIQUES_DEFAULT = createPresetEntry([
  { id: 'repinique', label: 'Repinique', abbr: 'Rep.' },
  { id: 'chamada', label: '1ª (Appel)', abbr: '1ª' },
  { id: 'mor', label: 'Mor', abbr: 'Mor' }
]);

export const UNIVERSE_DEFAULT_PUPITRE_SPECIALTIES = {
  maracatu: {
    alfaias: createPresetEntry(
      [
        { id: 'marcante', label: 'Marcante', abbr: 'Marc.' },
        { id: 'meião', label: 'Meião', abbr: 'Meio.' },
        { id: 'repique', label: 'Repique', abbr: 'Rep.' }
      ],
      { allowNeutralOnStage: false, defaultOnValidate: 'marcante' }
    ),
    caixas: createPresetEntry([
      { id: 'caixa', label: 'Caixa', abbr: 'Cx.' },
      { id: 'tarol', label: 'Tarol', abbr: 'Tar.' }
    ])
  },
  batucada: {
    surdos: createPresetEntry([
      { id: 'surdo_1', label: 'Surdo 1', abbr: 'S1' },
      { id: 'surdo_2', label: 'Surdo 2', abbr: 'S2' },
      { id: 'surdo_3', label: 'Surdo 3', abbr: 'S3' }
    ]),
    repiniques: REPINIQUES_DEFAULT
  },
  samba: {
    surdos: createPresetEntry([
      { id: 'surdo_1', label: 'Surdo 1 (Primeira)', abbr: 'S1' },
      { id: 'surdo_2', label: 'Surdo 2 (Segunda)', abbr: 'S2' },
      { id: 'surdo_3', label: 'Surdo 3 (Terceira)', abbr: 'S3' }
    ]),
    repiniques: REPINIQUES_DEFAULT,
    caixas: createPresetEntry([
      { id: 'caixa', label: 'Caixa de Guerra', abbr: 'Cx.' },
      { id: 'tarol', label: 'Tarol', abbr: 'Tar.' }
    ])
  },
  sambareggae: {
    surdos: createPresetEntry([
      { id: 'fundo', label: 'Surdo Fundo', abbr: 'Fnd.' },
      { id: 'dobra', label: 'Surdo Dobra', abbr: 'Dob.' },
      { id: 'resposta', label: 'Surdo Resposta', abbr: 'Resp.' }
    ]),
    repiniques: REPINIQUES_DEFAULT
  },
  capoeira: {
    berimbaus: createPresetEntry([
      { id: 'gunga', label: 'Gunga', abbr: 'Gung.' },
      { id: 'medio', label: 'Médio', abbr: 'Méd.' },
      { id: 'viola', label: 'Viola', abbr: 'Viol.' }
    ])
  }
};

/**
 * Clone profondément une carte de spécialités par pupitre pour éviter toute mutation partagée.
 * @param {Record<string, Object>} sourceMap
 * @returns {Record<string, Object>}
 */
function cloneSpecialtiesMap(sourceMap) {
  const cloned = {};
  Object.entries(sourceMap || {}).forEach(([key, entry]) => {
    cloned[key] = {
      enabled: Boolean(entry.enabled),
      allowNeutralOnStage: Boolean(entry.allowNeutralOnStage),
      defaultOnValidate: entry.defaultOnValidate ?? null,
      roles: (entry.roles || []).map((role) => ({
        id: role.id,
        label: role.label,
        abbr: role.abbr
      }))
    };
  });
  return cloned;
}

/**
 * Retourne les préréglages initiaux des sous-rôles par pupitre pour un univers donné.
 * @param {string} universeId
 * @returns {Record<string, Object>}
 */
export function getUniverseDefaultPupitreSpecialties(universeId) {
  const clean = typeof universeId === 'string'
    ? universeId.trim().toLowerCase().replace(/[\s_-]+/g, '')
    : 'maracatu';
  const preset = UNIVERSE_DEFAULT_PUPITRE_SPECIALTIES[clean]
    || UNIVERSE_DEFAULT_PUPITRE_SPECIALTIES.maracatu;
  return cloneSpecialtiesMap(preset);
}
