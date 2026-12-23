// Garde pure d'édition Dançador depuis Organizador (<= 55 L utiles)
const DANCE_EDITOR_ROLES = new Set(['admin', 'mestre', 'sysadmin', 'super-admin', 'superadmin']);
const DANCE_EDITOR_TAG_KEYWORDS = [
  'maitre de danse',
  'maitresse de danse',
  'mestre de danca',
  'mestra de danca',
  'referent danse',
  'referente danse',
  'referent danca',
  'referente danca',
  'choregraphe',
  'coreografo',
  'coreografa',
  'responsable danse',
  'direction danse',
];

function normalizeToken(value) {
  if (!value) return '';
  return String(value)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Vérifie si l'utilisateur courant peut ouvrir Dançador en mode édition (`Table Chorégraphique`)
 * depuis Organizador (retourne toujours `false` en mode aperçu simulé).
 */
export function canEditDancadorFromOrganizador({
  profileData = null,
  isMestre = false,
  isSimulated = false,
} = {}) {
  if (isSimulated === true || profileData?.isSimulated === true) return false;
  if (isMestre === true) return true;
  if (!profileData || typeof profileData !== 'object') return false;
  if (
    profileData.isSystemAdmin === true ||
    profileData.isMestre === true ||
    profileData.canWriteDansador === true
  ) {
    return true;
  }

  const role = normalizeToken(profileData.role);
  const officialRole = normalizeToken(profileData.roleOfficiel);
  if (DANCE_EDITOR_ROLES.has(role) || DANCE_EDITOR_ROLES.has(officialRole)) return true;

  const rawTags = Array.isArray(profileData.tags) ? profileData.tags : [];
  return rawTags.some((tag) => {
    const candidates = typeof tag === 'string' ? [tag] : [tag?.id, tag?.nomM, tag?.nomF, tag?.name];
    return candidates.some((item) => {
      const normalized = normalizeToken(item);
      return normalized && DANCE_EDITOR_TAG_KEYWORDS.some((kw) => normalized.includes(kw));
    });
  });
}
