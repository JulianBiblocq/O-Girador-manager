/**
 * Primitives de normalisation des clés canoniques de pupitres et des sous-rôles.
 * Module socle sans dépendance cyclique partagé par pupitreSpecialtiesUtils
 * et memberPupitreRolesUtils.
 */

const PUPITRE_FAMILY_ALIASES = {
  alfaia: 'alfaias',
  alfaias: 'alfaias',
  caixa: 'caixas',
  caixas: 'caixas',
  caixa_tarol: 'caixas',
  caixas_tarol: 'caixas',
  caixa_de_guerra: 'caixas',
  surdo: 'surdos',
  surdos: 'surdos',
  repinique: 'repiniques',
  repiniques: 'repiniques',
  repique: 'repiniques',
  repiques: 'repiniques',
  berimbau: 'berimbaus',
  berimbaus: 'berimbaus'
};

/**
 * Supprime les diacritiques, espaces parasites et met en minuscules.
 * @param {string} value
 * @returns {string}
 */
export function stripAccentsLower(value) {
  return String(value || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Retourne la clé canonique d'un pupitre (insensible à la casse et aux accents,
 * avec unification singulier/pluriel des familles d'instruments connues).
 * @param {string} name
 * @returns {string}
 */
export function normalizePupitreKey(name) {
  if (!name || typeof name !== 'string') return '';
  const slug = stripAccentsLower(name)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!slug) return '';
  return PUPITRE_FAMILY_ALIASES[slug] || slug;
}

/**
 * Génère automatiquement une abréviation courte (4 lettres + point si plus long).
 * @param {string} label
 * @returns {string}
 */
export function buildRoleAbbr(label) {
  const clean = String(label || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 4)}.`;
}

/**
 * Génère un identifiant stable unique pour un nouveau sous-rôle ajouté par l'admin.
 * @param {string} label
 * @param {string[]} existingIds
 * @returns {string}
 */
export function slugifyRoleId(label, existingIds = []) {
  const base = stripAccentsLower(label)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'role';
  const taken = new Set((existingIds || []).map((id) => stripAccentsLower(id)));
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

/**
 * Fait correspondre un identifiant ou libellé brut à l'id canonique d'un sous-rôle
 * (avec tolérance 'meiao' <-> 'meião' et insensibilité à la casse/accents).
 * @param {string} rawId
 * @param {Array<{ id: string, label: string }>} roles
 * @returns {string | null}
 */
export function matchRoleId(rawId, roles = []) {
  const cleaned = String(rawId || '').trim();
  if (!cleaned) return null;
  const cleanedNorm = stripAccentsLower(cleaned);
  if (Array.isArray(roles) && roles.length > 0) {
    const exact = roles.find((role) => role.id === cleaned);
    if (exact) return exact.id;
    const byNorm = roles.find(
      (role) => stripAccentsLower(role.id) === cleanedNorm || stripAccentsLower(role.label) === cleanedNorm
    );
    return byNorm ? byNorm.id : null;
  }
  if (cleanedNorm === 'meiao') return 'meião';
  return cleanedNorm;
}

/**
 * Filtre, normalise et déduplique une liste de sous-rôles candidats.
 * @param {string[]} rawValues
 * @param {Array<{ id: string, label: string }>} roles
 * @returns {string[]}
 */
export function dedupeMatchedRoles(rawValues, roles = []) {
  const out = [];
  (rawValues || []).forEach((val) => {
    const matched = matchRoleId(val, roles);
    if (matched && !out.includes(matched)) {
      out.push(matched);
    }
  });
  return out;
}
