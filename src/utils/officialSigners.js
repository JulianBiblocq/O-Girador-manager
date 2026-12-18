/**
 * Détection souple des titulaires de signatures officielles (Présidence / Trésorerie),
 * lecture des métadonnées publiques `officialSignaturesMeta` et résolution des candidats.
 */

export const SIGNER_ROLES = ['president', 'tresorier'];

/** Normalise une chaîne (sans accents, minuscules, espaces réduits). */
export function normalizeSignerText(value) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const PRESIDENT_PATTERN = /(?:^|[\s\-_/.,;()])(?:co[\s-]?)?presiden(?:t|te|ce)(?:$|[\s\-_/.,;()])/;
const TRESORIER_PATTERN = /(?:^|[\s\-_/.,;()])(?:co[\s-]?)?tresor(?:ier|iere|erie)(?:$|[\s\-_/.,;()])/;

/** Indique si un libellé de rôle, badge ou fonction correspond à la Présidence. */
export function matchesPresidentLabel(value) {
  const norm = normalizeSignerText(value);
  if (!norm || norm.includes('vice')) return false;
  return PRESIDENT_PATTERN.test(norm);
}

/** Indique si un libellé de rôle, badge ou fonction correspond à la Trésorerie. */
export function matchesTresorierLabel(value) {
  const norm = normalizeSignerText(value);
  if (!norm) return false;
  return TRESORIER_PATTERN.test(norm);
}

/** Extrait toutes les étiquettes textuelles liées au profil (rôle, fonction officielle, badges). */
function extractUserRoleTokens(userProfile = {}, associationData = {}) {
  const tokens = [];
  if (userProfile?.role) tokens.push(String(userProfile.role));
  if (userProfile?.roleOfficiel) tokens.push(String(userProfile.roleOfficiel));
  if (userProfile?.fonction) tokens.push(String(userProfile.fonction));

  const assocTags = Array.isArray(associationData?.tagsDisponibles) ? associationData.tagsDisponibles : [];
  const rawTags = [
    ...(Array.isArray(userProfile?.tags) ? userProfile.tags : []),
    ...(Array.isArray(userProfile?.userTags) ? userProfile.userTags : [])
  ];

  rawTags.forEach((tag) => {
    if (typeof tag === 'string') {
      tokens.push(tag);
      const found = assocTags.find((item) => item && (item.id === tag || item.nom === tag || item.nomM === tag || item.nomF === tag));
      if (found) {
        if (found.nom) tokens.push(found.nom);
        if (found.nomM) tokens.push(found.nomM);
        if (found.nomF) tokens.push(found.nomF);
      }
    } else if (tag && typeof tag === 'object') {
      [tag.id, tag.nom, tag.name, tag.label, tag.nomM, tag.nomF].filter(Boolean).forEach((v) => tokens.push(String(v)));
    }
  });

  return tokens;
}

/** Vérifie si l'utilisateur apparaît dans `associationData.bureauMembres` avec une fonction éligible. */
function extractBureauRolesForUser(userProfile = {}, associationData = {}) {
  const bureau = Array.isArray(associationData?.bureauMembres) ? associationData.bureauMembres : [];
  if (bureau.length === 0) return [];

  const uid = String(userProfile?.uid || userProfile?.id || '').trim();
  const fullName = normalizeSignerText(`${userProfile?.prenom || ''} ${userProfile?.nom || ''}`);
  const reverseName = normalizeSignerText(`${userProfile?.nom || ''} ${userProfile?.prenom || ''}`);
  const roles = [];

  bureau.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const entryUid = String(entry.uid || entry.userId || '').trim();
    const entryName = normalizeSignerText(entry.nom || entry.name || '');
    const isSamePerson = (uid && entryUid && uid === entryUid)
      || (fullName && entryName && (entryName === fullName || entryName === reverseName));
    if (!isSamePerson) return;

    const label = String(entry.role || entry.fonction || '');
    if (matchesPresidentLabel(label) && !roles.includes('president')) roles.push('president');
    if (matchesTresorierLabel(label) && !roles.includes('tresorier')) roles.push('tresorier');
  });

  return roles;
}

/**
 * Identifie les rôles officiels de signature (`'president'`, `'tresorier'`) détenus par un utilisateur
 * via ses rôles, ses badges (insensible à la casse et aux accents) ou sa déclaration au Bureau.
 */
export function getUserOfficialSignerRoles(userProfile = null, associationData = null) {
  if (!userProfile || typeof userProfile !== 'object') return [];
  const roles = new Set();
  const tokens = extractUserRoleTokens(userProfile, associationData || {});

  tokens.forEach((token) => {
    if (matchesPresidentLabel(token)) roles.add('president');
    if (matchesTresorierLabel(token)) roles.add('tresorier');
  });

  extractBureauRolesForUser(userProfile, associationData || {}).forEach((r) => roles.add(r));
  return SIGNER_ROLES.filter((r) => roles.has(r));
}

/** Retourne les rôles dont l'utilisateur est encore enregistré comme `holderUid` actif (ex. dirigeant sortant). */
export function getUserActiveHeldSignatureRoles(userUid, associationData = null) {
  const uid = String(userUid || '').trim();
  if (!uid) return [];
  const meta = associationData?.officialSignaturesMeta || {};
  return SIGNER_ROLES.filter((roleKey) => meta?.[roleKey]?.isConfigured && meta?.[roleKey]?.holderUid === uid);
}

/** Lit les métadonnées publiques normalisées d'un poste (`president` ou `tresorier`). */
export function getOfficialSignatureMeta(associationData = null, roleKey = 'president') {
  const raw = associationData?.officialSignaturesMeta?.[roleKey];
  if (!raw || typeof raw !== 'object') {
    return { isConfigured: false, holderUid: null, holderName: null, holderTitle: null, updatedAt: null };
  }
  return {
    isConfigured: Boolean(raw.isConfigured && raw.holderUid),
    holderUid: raw.holderUid || null,
    holderName: raw.holderName || null,
    holderTitle: raw.holderTitle || null,
    updatedAt: raw.updatedAt || null
  };
}

/** Détermine le poste signataire par défaut selon le type de document officiel. */
export function getDefaultSignerRoleForDocType(docType = 'facture', associationData = null) {
  const preferred = docType === 'contrat' ? 'president' : 'tresorier';
  const fallback = preferred === 'president' ? 'tresorier' : 'president';
  if (getOfficialSignatureMeta(associationData, preferred).isConfigured) return preferred;
  if (getOfficialSignatureMeta(associationData, fallback).isConfigured) return fallback;
  return preferred;
}

/** Vérifie si l'utilisateur peut réinitialiser une signature lors d'un changement de bureau. */
export function canResetBureauSignature(userProfile = null, role = '', isSystemAdmin = false) {
  if (isSystemAdmin || userProfile?.isSystemAdmin === true) return true;
  const normRole = normalizeSignerText(role || userProfile?.role || '');
  if (['super-admin', 'superadmin', 'admin', 'mestre', 'bureau'].includes(normRole)) return true;
  return matchesPresidentLabel(normRole);
}

/** Retourne les UIDs des membres actifs éligibles à un poste signataire (pour l'invitation). */
export function findOfficialSignerCandidateUids(members = [], roleKey = 'president', associationData = null) {
  return (Array.isArray(members) ? members : [])
    .filter((member) => getUserOfficialSignerRoles(member, associationData).includes(roleKey))
    .map((member) => member.id || member.uid)
    .filter(Boolean);
}

/** Libellé lisible d'un poste signataire (`Présidence` / `Trésorerie`). */
export function formatSignerRoleLabel(roleKey, t = null) {
  if (roleKey === 'president') {
    return typeof t === 'function' ? t('signaturesVault.rolePresident') : 'Présidence';
  }
  return typeof t === 'function' ? t('signaturesVault.roleTresorier') : 'Trésorerie';
}
