import { useMemo } from 'react';
import { useDancadorChoreographies, useDancadorSteps } from '../../../hooks/useDancadorData';
import { useSequencerFirestoreData } from '../../../hooks/useSequencerFirestoreData';
import { useRepertoireVaralDocs } from '../../../hooks/useRepertoireVaralDocs';
import { useCantadorToadas } from '../../../hooks/useCantadorToadas';
import { useGroupRepertoirePieces } from '../../../hooks/useGroupRepertoirePieces';
import { buildResolutionDictionaries } from '../../../utils/repertoireMatcher';
export { getDisciplineBadges, getSetlistResourceCues } from './revisionBadgeUtils';

/**
 * Hook de chargement et de résolution des données transversales pour EventRevisionProgram.
 */
export function useEventRevisionData({ event, groupId }) {
  const isEventDanse = useMemo(() => {
    if (!event) return false;
    if (event.isDanceOnly) return true;
    if (event.includesDance && event.includesPercussion === false) return true;
    const typeStr = String(event.type || '').toLowerCase();
    const specStr = String(event.specialiteAtelier || event.specialite || '').toLowerCase();
    const titleStr = String(event.titre || event.title || '').toLowerCase();
    if (['danse', 'cours_danse', 'stage_danse'].includes(typeStr)) return true;
    if (specStr.includes('danse') || specStr.includes('dance')) return true;
    if ((titleStr.includes('cours de danse') || titleStr.includes('atelier danse') || titleStr.includes('stage danse')) && !titleStr.includes('percu')) return true;
    return false;
  }, [event]);

  const { toadasList, cultureDocsList } = useRepertoireVaralDocs(groupId);
  const { pieces: repertoirePieces, activePieces: activeRepertoirePieces, loading: loadingRepertoire } = useGroupRepertoirePieces(groupId);
  const { rhythms: allSequencerRhythms } = useSequencerFirestoreData(groupId);
  const { choreographies: allChoreographies, loading: loadingChoreos } = useDancadorChoreographies(groupId);
  const { steps: allSteps, loading: loadingSteps } = useDancadorSteps(groupId);
  const { toadaPacks } = useCantadorToadas(groupId);

  const resolutionDicts = useMemo(() => buildResolutionDictionaries({
    catalogRhythms: allSequencerRhythms || [],
    toadasList: toadasList || [],
    cultureDocsList: cultureDocsList || [],
    choreographies: allChoreographies || [],
    toadaPacks: toadaPacks || []
  }), [allSequencerRhythms, toadasList, cultureDocsList, allChoreographies, toadaPacks]);

  return {
    isEventDanse,
    repertoirePieces,
    activeRepertoirePieces,
    loadingRepertoire,
    allSequencerRhythms,
    allChoreographies,
    loadingChoreos,
    allSteps,
    loadingSteps,
    resolutionDicts
  };
}
