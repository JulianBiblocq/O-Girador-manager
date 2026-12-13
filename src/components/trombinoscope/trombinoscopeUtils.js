/**
 * Utilitaires pour le Trombinoscope : Définition des 5 pupitres SaaS,
 * résolution du pupitre principal unique, extraction des badges et isolation des renforts.
 */

import { getTagId } from '../../utils/tagUtils.js';
import { resolveMemberArtisticProfile } from '../../utils/memberArtisticProfileUtils.js';
import { formatMemberLevel, resolveMemberLevel, getEffectiveMemberTags, isInstitutionalTag, getCanonicalTagKey, resolvePedagogicalRoles } from '../../utils/memberUtils.js';
import {
  buildTrombinoscopePupitres as buildMultiUniversePupitres,
  shouldFuseMaracatuSementes,
  matchInstrumentToDynamicPupitre,
  createDynamicFallbackSection
} from '../../utils/trombinoscopeMultiUniverseHelper.js';
import { buildDistributedTrombinoscopeMembers } from '../../utils/trombinoscopeDistributionHelper.js';

export {
  formatMemberLevel,
  resolveMemberLevel,
  getEffectiveMemberTags,
  isInstitutionalTag,
  getCanonicalTagKey,
  resolvePedagogicalRoles,
  shouldFuseMaracatuSementes,
  createDynamicFallbackSection
};

/**
 * Détecte si un tag ou libellé correspond à un titre ou rôle pédagogique (Mestre, Mestra, etc.)
 *
 * @param {string|object} tag Tag brut ou objet
 * @returns {boolean} true s'il s'agit d'un tag pédagogique
 */
export const isPedagogicalTag = (tag) => {
  if (!tag) return false;
  const clean = String(typeof tag === 'object' ? (tag.id || tag.nom || tag.label || '') : tag)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  return (
    clean === 'mestre' ||
    clean === 'mestra' ||
    clean === 'mestre batucada' ||
    clean === 'mestra de danse' ||
    clean === 'mestre de danse' ||
    clean.includes('mestre') ||
    clean.includes('mestra')
  );
};

/**
 * Détecte si un libellé ou un identifiant correspond à un statut générique par défaut
 * (ex: 'adhérent', 'adhérente', 'adherent', 'membre', 'member', 'associado', etc.)
 * qui ne doit pas polluer l'affichage sous forme de badge spécifique.
 *
 * @param {string} val Libellé ou identifiant du tag ou du rôle
 * @returns {boolean} true si c'est un libellé par défaut à exclure
 */
export const isDefaultMemberBadge = (val) => {
  if (!val) return true;
  const clean = String(val)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  return [
    'adherent',
    'adherente',
    'adherents',
    'adherentes',
    'membre',
    'membres',
    'member',
    'members',
    'associado',
    'associada',
    'associados',
    'associadas',
    'membro',
    'membros'
  ].includes(clean);
};

/**
 * Les 5 pupitres SaaS canoniques du Maracatu ordonnés selon la charte
 */
export const FIVE_PUPITRES = [
  {
    id: 'alfaias',
    name: 'Alfaias',
    label: 'Alfaias',
    icon: '/icones/alfaia.svg',
    colorKey: 'Alfaia'
  },
  {
    id: 'caixas',
    name: 'Caixas',
    label: 'Caixas',
    icon: '/icones/caixa.svg',
    colorKey: 'Caixa'
  },
  {
    id: 'gongue',
    name: 'Gonguê',
    label: 'Gonguê',
    icon: '/icones/gongue.svg',
    colorKey: 'Gonguê'
  },
  {
    id: 'sementes',
    name: 'Sementes',
    label: 'Sementes',
    icon: '/icones/agbe.svg',
    colorKey: 'Agbê'
  },
  {
    id: 'danse',
    name: 'Danse',
    label: 'Danse',
    icon: '/icones/danse.svg',
    colorKey: 'Danse'
  }
];

/**
 * Détection inclusive d'un membre pratiquant la danse à titre principal
 */
export const isDanseMember = (m, hasDanceSection = true) => {
  if (!m || !hasDanceSection) return false;
  return resolveMemberArtisticProfile(m, { hasDanceSection }).practicesDance;
};

/**
 * Détecte en priorité si un membre est Mestre (rôle, flag, instrument ou étiquette 'mestre')
 */
export const isMestreMember = (member) => {
  if (!member) return false;
  if (String(member.role || '').toLowerCase().trim() === 'mestre') return true;
  if (member.isMestre === true) return true;
  if (String(member.instrument || '').toLowerCase().trim() === 'mestre') return true;
  if (String(member.instrumentPrincipal || '').toLowerCase().trim() === 'mestre') return true;
  if (Array.isArray(member.tags)) {
    return member.tags.some((t) => {
      const clean = String(getTagId(t) || t).toLowerCase().trim();
      return clean === 'mestre' || clean === 'mestre batucada' || clean === 'mestre de batucada';
    });
  }
  return false;
};

/**
 * Détecte si un membre a le statut, tag ou rôle de renfort / invité extérieur
 */
export const isRenfortMember = (member) => {
  if (!member) return false;
  if (member.statutActuel === 'renfort' || member.statutActuel === 'invite' || member.statutActuel === 'externe') return true;
  if (member.role === 'renfort' || member.role === 'invite') return true;
  if (member.isRenfort === true || member.isGuest === true) return true;
  if (Array.isArray(member.tags)) {
    return member.tags.some((tag) => {
      const tagId = String(getTagId(tag) || tag).toLowerCase().trim();
      return (
        tagId === 'renfort' ||
        tagId.includes('renfort') ||
        tagId === 'invite' ||
        tagId.includes('invité') ||
        tagId.includes('externe')
      );
    });
  }
  return false;
};

/**
 * Détecte si un membre est soliste ou chanteur référent (Puxador)
 */
export const isChantReferent = (member) => {
  if (!member) return false;
  if (member.isLeadChant || member.chanteurReferent || member.isChantLead || member.soliste || member.puxador) {
    return true;
  }
  if (Array.isArray(member.tags)) {
    const hasTag = member.tags.some((t) => {
      const tagStr = String(getTagId(t) || t).toLowerCase().trim();
      return tagStr.includes('chant') || tagStr.includes('soliste') || tagStr.includes('puxador') || tagStr.includes('voix');
    });
    if (hasTag) return true;
  }
  const allInsts = [
    member.instrumentPrincipal,
    member.instrumentSecondaire,
    ...(Array.isArray(member.instrumentsJoues) ? member.instrumentsJoues : [])
  ].filter(Boolean).map((i) => String(i).toLowerCase().trim());

  return allInsts.some(
    (i) =>
      i.includes('soliste') ||
      i.includes('puxador') ||
      (i.includes('chant') && (i.includes('lead') || i.includes('référent') || i.includes('referent')))
  );
};

/** Construit la liste ordonnée des pupitres du Trombinoscope (Maracatu historique ou dynamique multi-univers). */
export const buildTrombinoscopePupitres = (options = {}) => buildMultiUniversePupitres({
  ...options,
  maracatuDefaultSections: FIVE_PUPITRES
});

/** Mappe un libellé d'instrument vers l'un des 5 pupitres Maracatu canoniques. */
const matchMaracatuInstrument = (raw, hasDanceSection) => {
  const lower = String(raw || '').toLowerCase().trim();
  if (!lower) return null;
  if (/(alfaia|surdo|zabumba|marcante|mei[aã]o|repique)/.test(lower)) return 'alfaias';
  if (/(caixa|tarol|snare|caisse)/.test(lower)) return 'caixas';
  if (/(gongu[eê]|cloche|agog[oô])/.test(lower)) return 'gongue';
  if (/(semente|agb[eê]|mineiro|shekere|xequere|ganza|shaker)/.test(lower)) return 'sementes';
  if (hasDanceSection && /(danse|dance)/.test(lower)) return 'danse';
  return null;
};

/**
 * Résout le pupitre principal unique d'un membre (Mestre, pupitre configuré multi-univers ou Maracatu).
 * Accepte soit un booléen `hasDanceSection` (compatibilité historique Maracatu), soit un objet d'options
 * `{ hasDanceSection, universeId, pupitres, instrumentsDisponibles, linkedInstruments }`.
 */
export const resolveMemberPrimaryPupitre = (member, optionsOrHasDance = true) => {
  if (!member) return 'en-orientation';
  const opts = typeof optionsOrHasDance === 'object' && optionsOrHasDance !== null
    ? optionsOrHasDance
    : { hasDanceSection: Boolean(optionsOrHasDance), universeId: 'maracatu' };
  const hasDanceSection = opts.hasDanceSection !== false;
  const isMaracatuMode = !opts.universeId || String(opts.universeId).toLowerCase().trim() === 'maracatu';

  if (isMestreMember(member)) return 'mestre';

  const artistic = resolveMemberArtisticProfile(member, { hasDanceSection });
  if (hasDanceSection && artistic.isPureDancer) return 'danse';

  const rawPrimary = String(member.instrumentPrincipal || member.instrument || '').trim();
  const primary = rawPrimary.toLowerCase();
  const secondaryLower = String(member.instrumentSecondaire || '').toLowerCase().trim();
  const secoursSet = new Set(
    (Array.isArray(member.dispoSecoursInstruments) ? member.dispoSecoursInstruments : [])
      .map((i) => String(i).toLowerCase().trim())
  );
  const rawInstruments = (Array.isArray(member.instrumentsJoues) && member.instrumentsJoues.length > 0)
    ? member.instrumentsJoues.filter((inst) => {
        const clean = String(inst).toLowerCase().trim();
        return clean && clean !== secondaryLower && (!secoursSet.has(clean) || clean === primary);
      })
    : [];
  const isDancer = isDanseMember(member, hasDanceSection);

  if (primary === 'en attente' || primary === 'en_attente') {
    if (hasDanceSection && isDancer && !rawInstruments.some((inst) => !String(inst).toLowerCase().includes('danse'))) {
      return 'danse';
    }
    return 'en-orientation';
  }

  const candidates = [rawPrimary, ...rawInstruments].filter(Boolean);
  if (!isMaracatuMode) {
    const sections = Array.isArray(opts.pupitres) && opts.pupitres.length > 0
      ? opts.pupitres
      : buildTrombinoscopePupitres({
          universeId: opts.universeId,
          instrumentsDisponibles: opts.instrumentsDisponibles,
          linkedInstruments: opts.linkedInstruments,
          hasDanceSection
        });
    for (const candidate of candidates) {
      const matched = matchInstrumentToDynamicPupitre(candidate, sections);
      if (matched) return matched;
    }
    return hasDanceSection && isDancer ? 'danse' : 'en-orientation';
  }

  for (const candidate of candidates) {
    const matched = matchMaracatuInstrument(candidate, hasDanceSection);
    if (matched) return matched;
  }
  if (hasDanceSection && isDancer) return 'danse';
  return 'en-orientation';
};

/**
 * Extrait les badges légers des familles de pupitres secondaires (multi-univers).
 * Ne fusionne Agbê/Mineiro -> Sementes que si l'univers est Maracatu ou Sementes configurée.
 */
export const extractMemberBadges = (member, primaryPupitreId, hasDanceSection = true, options = {}) => {
  const badges = [];
  const fuseSementes = shouldFuseMaracatuSementes(options);
  const allOtherInsts = [
    member.instrumentSecondaire,
    ...(Array.isArray(member.instrumentsJoues) ? member.instrumentsJoues : [])
  ].filter(Boolean);

  allOtherInsts.forEach((rawInst) => {
    const clean = String(rawInst).trim();
    const lower = clean.toLowerCase();
    if (lower.includes('chant') || lower.includes('voix') || lower.includes('vocal')) return;

    if (fuseSementes && primaryPupitreId === 'sementes' && /(agb[eê]|mineiro|semente)/.test(lower)) return;
    if (primaryPupitreId === 'caixas' && /(caixa|tarol)/.test(lower)) return;
    if (primaryPupitreId === 'alfaias' && /(alfaia|marcante|mei[aã]o|repique)/.test(lower)) return;

    let label = clean;
    if (fuseSementes && /(mineiro|agb[eê]|semente)/.test(lower)) label = 'Sementes';
    else if (fuseSementes && /(tarol|caixa)/.test(lower)) label = 'Caixas';
    else if (fuseSementes && /(alfaia|marcante|mei[aã]o|repique)/.test(lower)) label = 'Alfaias';
    else if (fuseSementes && /gongu[eê]/.test(lower)) label = 'Gonguê';
    else if (lower.includes('danse')) {
      if (!hasDanceSection) return;
      label = 'Danse';
    }

    const activeSections = Array.isArray(options.pupitres) && options.pupitres.length > 0 ? options.pupitres : FIVE_PUPITRES;
    const currentPupitreLabel = activeSections.find((p) => p.id === primaryPupitreId)?.label;
    if (label.toLowerCase() === currentPupitreLabel?.toLowerCase() || label.toLowerCase() === String(primaryPupitreId || '').toLowerCase()) return;

    if (!badges.includes(label)) badges.push(label);
  });

  if (hasDanceSection && isDanseMember(member, hasDanceSection) && primaryPupitreId !== 'danse' && !badges.includes('Danse')) {
    badges.push('Danse');
  }
  return badges;
};

/**
 * Détermine le sous-titre officiel et unifié du pupitre/instrument sous la photo.
 * Pour les Sementes, unifie strictement Agbê et Mineiro sous le nom « Sementes ».
 * Pour les Caixas, unifie sous « Caixas ».
 *
 * @param {Object} member Objet membre
 * @returns {string} Nom unifié (ex: "Sementes", "Caixas", "Alfaias", "Gonguê", "Danse")
 */
export const resolveMemberInstrumentSubtitle = (member, t = null) => {
  if (!member) return '';
  const inOrientationLabel = typeof t === 'function' ? t('trombiUi.inOrientation') : "En cours d'orientation";
  const danceLabel = typeof t === 'function' ? t('trombinoscope.dance') : 'Danse';

  const { isMestreBatucada, isMestreDanse, pedagogicalTitle } = resolvePedagogicalRoles(member);

  if (isMestreDanse && pedagogicalTitle) {
    return pedagogicalTitle;
  }

  const pupitreId = member.primaryPupitreId || resolveMemberPrimaryPupitre(member);
  const isMestre = pupitreId === 'mestre' || isMestreMember(member);
  let pupitreLabel = '';

  if (member.primaryPupitreLabel) pupitreLabel = member.primaryPupitreLabel;
  else if (pupitreId === 'en-orientation') pupitreLabel = inOrientationLabel;
  else if (pupitreId === 'sementes') pupitreLabel = 'Sementes';
  else if (pupitreId === 'caixas') pupitreLabel = 'Caixas';
  else if (pupitreId === 'alfaias') pupitreLabel = 'Alfaias';
  else if (pupitreId === 'gongue') pupitreLabel = 'Gonguê';
  else if (pupitreId === 'danse') pupitreLabel = danceLabel;
  else {
    const raw = String(member.instrumentPrincipal || member.instrument || '').trim();
    const lower = raw.toLowerCase();
    if (!isMestre && (lower === 'en attente' || lower === 'en_attente')) {
      pupitreLabel = inOrientationLabel;
    } else if (!isMestre && !isDefaultMemberBadge(raw) && !isPedagogicalTag(raw)) {
      pupitreLabel = raw;
    }
  }

  if (isMestre || (isMestreBatucada && pedagogicalTitle)) {
    const titleLabel = pedagogicalTitle ? pedagogicalTitle.toUpperCase() : 'MESTRE';
    return pupitreLabel && pupitreLabel.toLowerCase() !== 'mestre' && pupitreLabel !== inOrientationLabel
      ? `${titleLabel} • ${pupitreLabel}`
      : 'MESTRE';
  }

  return pupitreLabel || (!isDefaultMemberBadge(member.role) && member.role !== 'mestre' ? member.role : '');
};

const BIRTHDAY_MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const BIRTHDAY_MONTHS_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/**
 * Formate l'anniversaire sous forme courte jour + mois (sans jamais afficher l'année),
 * adapté à la langue active (`fr` ou `pt`).
 */
export const formatBirthdayShort = (dateStr, locale = 'fr') => {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const parts = dateStr.trim().split('T')[0].split(' ')[0].split('-');
  if (parts.length < 3) return null;

  const dayNum = parseInt(parts[2], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  if (isNaN(dayNum) || isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) return null;

  const months = String(locale || '').toLowerCase().startsWith('pt') ? BIRTHDAY_MONTHS_PT : BIRTHDAY_MONTHS_FR;
  const monthName = months[monthIdx] || parts[1];
  return `${dayNum} ${monthName.charAt(0).toUpperCase() + monthName.slice(1)}`;
};

/** Distribue les membres actifs par pupitre multi-univers (façade publique de `trombinoscopeUtils`). */
export const distributeTrombinoscopeMembers = (members = [], options = {}) =>
  buildDistributedTrombinoscopeMembers(members, options, {
    buildPupitres: buildTrombinoscopePupitres,
    isRenfort: isRenfortMember,
    isChantLead: isChantReferent,
    resolvePrimaryPupitre: resolveMemberPrimaryPupitre,
    extractBadges: extractMemberBadges
  });
