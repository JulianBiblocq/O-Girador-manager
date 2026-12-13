/**
 * Distribution dynamique multi-univers des membres du Trombinoscope par pupitre (Lot 7.2).
 * Extrait dans un module dédié (<= 100 L utiles) pour alléger `Trombinoscope.jsx` et `trombinoscopeUtils.js`.
 */

import { getTagId } from './tagUtils.js';
import { isMemberArchived, getEffectiveMemberTags } from './memberUtils.js';
import { createDynamicFallbackSection } from './trombinoscopeMultiUniverseHelper.js';

/**
 * Filtre et répartit les membres actifs dans les sections de pupitres dynamiques multi-univers
 * (ou les 5 pupitres Maracatu historiques) tout en isolant les renforts extérieurs.
 */
export function buildDistributedTrombinoscopeMembers(members = [], options = {}, helpers = {}) {
  const {
    searchQuery = '',
    filterInstrument = 'all',
    filterTag = 'all',
    hasDanceSection = true,
    universeId = 'maracatu',
    instrumentsDisponibles = [],
    linkedInstruments = []
  } = options;

  const {
    buildPupitres,
    isRenfort,
    isChantLead,
    resolvePrimaryPupitre,
    extractBadges
  } = helpers;

  const queryStr = String(searchQuery || '').trim().toLowerCase();
  const dynamicSections = buildPupitres({
    universeId,
    instrumentsDisponibles,
    linkedInstruments,
    hasDanceSection
  });
  const byPupitre = { mestre: [], 'en-orientation': [] };
  dynamicSections.forEach((sec) => {
    byPupitre[sec.id] = [];
  });

  const resolveOpts = {
    hasDanceSection,
    universeId,
    pupitres: dynamicSections,
    instrumentsDisponibles,
    linkedInstruments
  };
  const renforts = [];
  let count = 0;

  (members || []).forEach((member) => {
    if (isMemberArchived(member)) return;
    const effectiveTags = getEffectiveMemberTags(member);
    const fullName = `${member.prenom || ''} ${member.nom || ''} ${member.surnom || ''} ${member.adresseVille || ''}`.toLowerCase();
    if (queryStr && !fullName.includes(queryStr)) return;

    if (filterTag !== 'all') {
      const cleanFilter = String(filterTag).toLowerCase().replace(/\./g, '').trim();
      const hasTag = effectiveTags.some((tg) => {
        const rawTag = String(getTagId(tg) || tg).toLowerCase().trim();
        const cleanTag = rawTag.replace(/\./g, '');
        return (
          rawTag === cleanFilter ||
          cleanTag === cleanFilter ||
          (cleanFilter === 'ca' && (cleanTag === 'ca' || cleanTag.includes('conseil'))) ||
          (cleanFilter === 'bureau' && cleanTag === 'bureau')
        );
      });
      if (!hasTag) return;
    }

    const memberIsRenfort = isRenfort(member);
    const primaryPupitreId = resolvePrimaryPupitre(member, resolveOpts);
    if (!memberIsRenfort && !byPupitre[primaryPupitreId]) {
      const dynamicSec = createDynamicFallbackSection(
        member.instrumentPrincipal || member.instrument || primaryPupitreId
      );
      dynamicSec.id = primaryPupitreId;
      dynamicSections.push(dynamicSec);
      byPupitre[primaryPupitreId] = [];
    }

    const matchedSection = dynamicSections.find((s) => s.id === primaryPupitreId);
    const badges = extractBadges(member, memberIsRenfort ? 'renfort' : primaryPupitreId, hasDanceSection, resolveOpts);
    const enrichedMember = {
      ...member,
      tags: effectiveTags,
      primaryPupitreId: memberIsRenfort ? 'renfort' : primaryPupitreId,
      primaryPupitreLabel: matchedSection?.label || '',
      secondaryBadges: badges,
      isLeadSinger: isChantLead(member),
      isGhost: false
    };

    if (memberIsRenfort) {
      if (filterInstrument === 'all' || filterInstrument === 'renforts') {
        renforts.push(enrichedMember);
        count += 1;
      }
    } else if (filterInstrument !== 'renforts' && (filterInstrument === 'all' || filterInstrument === primaryPupitreId)) {
      byPupitre[primaryPupitreId].push(enrichedMember);
      count += 1;
    }
  });

  return {
    pupitreSections: dynamicSections,
    regularByPupitre: byPupitre,
    renfortsList: renforts,
    totalFilteredCount: count
  };
}
