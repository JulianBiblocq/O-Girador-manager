/**
 * Hook de filtrage et compteurs rapides du carnet CRM Diffusion
 * (recherche texte, type de structure, croisement `gigs_pipeline` et filtres rapides).
 */

import { useMemo } from 'react';
import { sortContactsByRelancePriority } from '../utils/diffusionContactUtils';
import {
  buildContactPipelineIndex,
  getCurrentMonthCode,
  isContactScheduled,
  matchesQuickProspectFilter,
  resolveContactPipelineState
} from '../utils/diffusionProspectUtils';
import { PROSPECT_QUICK_FILTERS } from '../components/diffusion/diffusionUiTokens';

export function useDiffusionFilteredContacts({
  contacts = [],
  gigs = [],
  searchQuery = '',
  filterType = 'all',
  quickFilter = 'all'
}) {
  const pipelineIndex = useMemo(() => buildContactPipelineIndex(gigs), [gigs]);
  const currentMonth = useMemo(() => getCurrentMonthCode(), []);

  const quickFilterCounts = useMemo(() => {
    const counts = Object.fromEntries(PROSPECT_QUICK_FILTERS.map((key) => [key, 0]));
    for (const c of contacts) {
      const state = resolveContactPipelineState(c, pipelineIndex);
      for (const key of PROSPECT_QUICK_FILTERS) {
        if (matchesQuickProspectFilter(c, key, { pipelineState: state, currentMonth })) counts[key]++;
      }
    }
    return counts;
  }, [contacts, pipelineIndex, currentMonth]);

  const filteredContacts = useMemo(() => {
    const needle = searchQuery.toLowerCase();
    return sortContactsByRelancePriority(contacts).filter((c) => {
      const matchesSearch = [c.nom_structure, c.nom_contact, c.email, c.ville]
        .some((v) => (v || '').toLowerCase().includes(needle))
        || (c.telephone || '').includes(searchQuery);
      const matchesType = filterType === 'all' || c.type === filterType;
      const state = resolveContactPipelineState(c, pipelineIndex);
      const matchesQuick = matchesQuickProspectFilter(c, quickFilter, { pipelineState: state, currentMonth });
      return matchesSearch && matchesType && matchesQuick;
    });
  }, [contacts, searchQuery, filterType, quickFilter, pipelineIndex, currentMonth]);

  const hasPendingCampaigns = useMemo(
    () => contacts.some((c) => isContactScheduled(c) && String(c.envoi_programme_campagne_id || '').trim()),
    [contacts]
  );

  return {
    pipelineIndex,
    quickFilterCounts,
    filteredContacts,
    hasPendingCampaigns
  };
}
