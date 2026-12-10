/**
 * Hook de gestion des filtres et options « à la carte » de la modale Partition A4 :
 * sélection des pupitres, raccourcis rapides, mode Condensé/Déplié, Bula, Alfaias Unisson et Gaucher.
 */
import { useState, useMemo, useCallback } from 'react';
import { ALFAIA_INSTRUMENT_IDS } from '../utils/percussion-score/percussionInstrumentConfig';
import { resolveDefaultSelectedPupitres } from '../utils/score-engine/unifiedScorePupitreHelper';

const HANDED_PERC_IDS = new Set(['marcante', 'meiao', 'repique', 'caixa', 'tarol']);

/**
 * Pilote les filtres de pupitres et options solfégiques avec réinitialisation automatique par morceau.
 */
export function useUnifiedScoreFilters({
  requestKey = '',
  availablePupitres = [],
  defaultSelectedPupitres = [],
  userInstrument = '',
  userProfile = null,
}) {
  const [pupitreOverride, setPupitreOverride] = useState({ key: '', ids: null });
  const [bulaOverride, setBulaOverride] = useState({ key: '', value: null });
  const [repeatMode, setRepeatMode] = useState('condensed');
  const [alfaiasMode, setAlfaiasMode] = useState('separate');
  const [isLeftHanded, setIsLeftHanded] = useState(false);

  const availableIds = useMemo(() => availablePupitres.map((p) => p.id), [availablePupitres]);
  const selectedPupitres = useMemo(() => {
    if (pupitreOverride.key === requestKey && Array.isArray(pupitreOverride.ids)) {
      const valid = pupitreOverride.ids.filter((id) => availableIds.includes(id));
      if (valid.length > 0) return valid;
    }
    return defaultSelectedPupitres;
  }, [pupitreOverride, requestKey, availableIds, defaultSelectedPupitres]);

  const selectedSet = useMemo(() => new Set(selectedPupitres), [selectedPupitres]);
  const selectedPercPupitres = useMemo(
    () => availablePupitres.filter((p) => p.kind === 'percussion' && selectedSet.has(p.id)),
    [availablePupitres, selectedSet]
  );

  const selectedHasVocal = availablePupitres.some((p) => p.kind === 'vocal' && selectedSet.has(p.id));
  const selectedHasPercussion = selectedPercPupitres.length > 0;
  const hasMultipleAlfaias = selectedPercPupitres.filter((p) => ALFAIA_INSTRUMENT_IDS.has(p.instrumentId)).length >= 2;
  const hasHandedPercussion = selectedPercPupitres.some((p) => HANDED_PERC_IDS.has(p.instrumentId));

  const hasUserInstrumentMatch = useMemo(() => {
    if (availablePupitres.length === 0) return false;
    const probe = resolveDefaultSelectedPupitres(
      [...availablePupitres, { id: '__probe__', kind: 'percussion', instrumentId: '__probe__' }],
      { userInstrument, userProfile }
    );
    return !probe.includes('__probe__');
  }, [availablePupitres, userInstrument, userProfile]);

  const showBula = useMemo(() => {
    if (!selectedHasPercussion) return false;
    if (bulaOverride.key === requestKey && bulaOverride.value !== null) return bulaOverride.value;
    return true;
  }, [selectedHasPercussion, bulaOverride, requestKey]);

  const setSelectedIds = useCallback((ids) => {
    if (Array.isArray(ids) && ids.length > 0) setPupitreOverride({ key: requestKey, ids });
  }, [requestKey]);

  const togglePupitre = useCallback((id) => {
    const next = selectedSet.has(id)
      ? selectedPupitres.filter((item) => item !== id)
      : availableIds.filter((item) => item === id || selectedSet.has(item));
    if (next.length > 0) setPupitreOverride({ key: requestKey, ids: next });
  }, [selectedSet, selectedPupitres, availableIds, requestKey]);

  const applyPresetAll = useCallback(() => setSelectedIds(availableIds), [setSelectedIds, availableIds]);
  const applyPresetVocalAndMine = useCallback(() => setSelectedIds(defaultSelectedPupitres), [setSelectedIds, defaultSelectedPupitres]);
  const applyPresetPercOnly = useCallback(
    () => setSelectedIds(availablePupitres.filter((p) => p.kind === 'percussion').map((p) => p.id)),
    [setSelectedIds, availablePupitres]
  );
  const applyPresetVocalOnly = useCallback(
    () => setSelectedIds(availablePupitres.filter((p) => p.kind === 'vocal').map((p) => p.id)),
    [setSelectedIds, availablePupitres]
  );

  const setShowBula = useCallback((val) => setBulaOverride({ key: requestKey, value: Boolean(val) }), [requestKey]);

  return {
    selectedPupitres,
    repeatMode,
    setRepeatMode,
    showBula,
    setShowBula,
    alfaiasMode,
    setAlfaiasMode,
    isLeftHanded,
    setIsLeftHanded,
    selectedHasVocal,
    selectedHasPercussion,
    hasMultipleAlfaias,
    hasHandedPercussion,
    hasUserInstrumentMatch,
    togglePupitre,
    applyPresetAll,
    applyPresetVocalAndMine,
    applyPresetPercOnly,
    applyPresetVocalOnly,
  };
}
