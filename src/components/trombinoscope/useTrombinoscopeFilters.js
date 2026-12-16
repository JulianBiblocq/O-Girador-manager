import { useState, useMemo } from 'react';
import {
  distributeTrombinoscopeMembers,
  isRenfortMember
} from '../../utils/trombinoscopeUtils';
import { isActiveMember } from '../../utils/memberUtils';
import { filterMembersForStudio } from './trombiStudioHelpers';

/**
 * Hook de gestion des filtres et de la répartition par pupitre du Trombinoscope.
 */
export function useTrombinoscopeFilters(
  members,
  { hasDanceSection, universeId, instrumentsDisponibles, linkedInstruments, studioMode = false, onlyMissingPhotos = false }
) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterInstrument, setFilterInstrument] = useState('all');
  const [filterTag, setFilterTag] = useState('all');

  const studioFilteredMembers = useMemo(
    () => filterMembersForStudio(members, { studioMode, onlyMissingPhotos }),
    [members, studioMode, onlyMissingPhotos]
  );

  const distribution = useMemo(
    () => distributeTrombinoscopeMembers(studioFilteredMembers, {
      searchQuery,
      filterInstrument,
      filterTag,
      hasDanceSection,
      universeId,
      instrumentsDisponibles,
      linkedInstruments
    }),
    [studioFilteredMembers, searchQuery, filterInstrument, filterTag, hasDanceSection, universeId, instrumentsDisponibles, linkedInstruments]
  );

  const hasRenforts = useMemo(
    () => (members || []).some((m) => isActiveMember(m) && isRenfortMember(m)),
    [members]
  );
  const hasEnOrientation = useMemo(
    () => (distribution.regularByPupitre['en-orientation'] || []).length > 0,
    [distribution.regularByPupitre]
  );
  const hasActiveFilter = Boolean(searchQuery.trim() || filterInstrument !== 'all' || filterTag !== 'all');

  return {
    searchQuery,
    filterInstrument,
    filterTag,
    ...distribution,
    hasRenforts,
    hasEnOrientation,
    hasActiveFilter,
    filterBarProps: {
      searchQuery,
      setSearchQuery,
      filterInstrument,
      setFilterInstrument,
      filterTag,
      setFilterTag,
      fivePupitres: distribution.pupitreSections,
      hasEnOrientation,
      hasRenforts,
      hasActiveFilter,
      totalFilteredCount: distribution.totalFilteredCount
    }
  };
}
