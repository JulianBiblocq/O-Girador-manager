/**
 * Hook dédié à la résolution paresseuse et mémoïsée du pack vocal Cantador + preset Sequenciador,
 * à la construction du `ScoreDocumentIR` filtré et au rendu unifié SVG A4 + export MuseScore 4.
 */
import { useState, useEffect, useMemo, useCallback } from 'react';
import { fetchToadaScorePackOnDemand } from '../utils/toadaScorePackFetcher';
import { resolveSequencerPresetOnDemand } from '../utils/sequencerPresetOnDemandLoader';
import { decodeSequencerPresetForScore } from '../utils/sequencer-decoder/index';
import {
  listAvailableScorePupitres,
  resolveDefaultSelectedPupitres,
} from '../utils/score-engine/unifiedScorePupitreHelper';
import { buildUnifiedScoreIR } from '../utils/score-engine/unifiedScoreModelBuilder';
import {
  serializeScoreIRToMusicXml,
  triggerUnifiedMusicXmlDownload,
} from '../utils/score-engine/unifiedMusicXmlExporter';
import { renderUnifiedScoreSvgPages } from '../utils/score-svg/unifiedScoreSvgRenderer';
import { useUnifiedScoreFilters } from './useUnifiedScoreFilters';

const EMPTY_VOCAL = { pack: null, hasMelodicPack: false, hasRhythmFallback: false };

/**
 * Charge, filtre et assemble les données vocales et percussives d'un morceau
 * pour l'aperçu SVG A4 unifié et l'export MuseScore 4 (`.musicxml`).
 */
export function useUnifiedScoreSheet({
  isOpen,
  piece = null,
  toadaDoc = null,
  groupId = null,
  signalsCatalog = [],
  userInstrument = '',
  userProfile = null,
  locale = 'fr',
  clefMode = 'auto',
  onPackLoaded = null,
}) {
  const requestKey = isOpen
    ? `${piece?.id || ''}:${piece?.sequenceurId || ''}:${toadaDoc?.id || ''}:${groupId || ''}`
    : '';
  const [loaded, setLoaded] = useState({ key: '', scoreState: EMPTY_VOCAL, presetDoc: piece?.preset || null });

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    Promise.all([
      fetchToadaScorePackOnDemand({ piece, toadaDoc, groupId }),
      resolveSequencerPresetOnDemand(piece, signalsCatalog),
    ]).then(([vocalRes, resolvedPreset]) => {
      if (cancelled) return;
      setLoaded({ key: requestKey, scoreState: vocalRes, presetDoc: resolvedPreset });
      if (onPackLoaded) onPackLoaded(vocalRes);
    });
    return () => { cancelled = true; };
  }, [isOpen, requestKey, piece, toadaDoc, groupId, signalsCatalog, onPackLoaded]);

  const loading = Boolean(isOpen && loaded.key !== requestKey);
  const scoreState = loaded.scoreState;
  const presetDoc = loaded.presetDoc || piece?.preset || null;
  const lang = locale === 'pt' ? 'pt' : 'fr';
  const hasVocalPatterns = Boolean(Array.isArray(scoreState.pack?.patterns) && scoreState.pack.patterns.length > 0);
  const decodedPreset = useMemo(
    () => (presetDoc ? decodeSequencerPresetForScore(presetDoc, { signalsCatalog }) : null),
    [presetDoc, signalsCatalog]
  );
  const hasPercussionScore = Boolean(decodedPreset?.hasPercussionScore || piece?.hasPercussionScore);
  const availablePupitres = useMemo(
    () => listAvailableScorePupitres({ vocalPack: hasVocalPatterns ? scoreState.pack : null, decodedPreset, lang }),
    [hasVocalPatterns, scoreState.pack, decodedPreset, lang]
  );
  const resolvedUserInstrument = userInstrument || userProfile?.instrumentPrincipal || userProfile?.instrument || '';
  const defaultSelectedPupitres = useMemo(
    () => resolveDefaultSelectedPupitres(availablePupitres, { userInstrument: resolvedUserInstrument, userProfile }),
    [availablePupitres, resolvedUserInstrument, userProfile]
  );

  const filters = useUnifiedScoreFilters({
    requestKey,
    availablePupitres,
    defaultSelectedPupitres,
    userInstrument: resolvedUserInstrument,
    userProfile,
  });

  const canRenderUnifiedScore = hasVocalPatterns || Boolean(decodedPreset?.hasPercussionScore);
  const title = toadaDoc?.titre || piece?.titre || scoreState.pack?.title || decodedPreset?.metadata?.title || 'Toada';

  const scoreIR = useMemo(() => {
    if (!canRenderUnifiedScore || filters.selectedPupitres.length === 0) return null;
    return buildUnifiedScoreIR({
      vocalPack: hasVocalPatterns ? scoreState.pack : null,
      decodedPreset,
      presetDoc,
      title,
      piece,
      signalsCatalog,
      options: {
        selectedPupitres: filters.selectedPupitres,
        repeatMode: filters.repeatMode,
        alfaiasMode: filters.alfaiasMode,
        isLeftHanded: filters.isLeftHanded,
        clefMode,
        lang,
        userInstrument: resolvedUserInstrument,
        userProfile,
      },
    });
  }, [
    canRenderUnifiedScore, filters.selectedPupitres, filters.repeatMode, filters.alfaiasMode,
    filters.isLeftHanded, hasVocalPatterns, scoreState.pack, decodedPreset, presetDoc,
    title, piece, signalsCatalog, clefMode, lang, resolvedUserInstrument, userProfile,
  ]);

  const unifiedPreviewHtml = useMemo(() => {
    if (!scoreIR) return '';
    return renderUnifiedScoreSvgPages(scoreIR, { showBula: filters.showBula, lang }).fullHtml;
  }, [scoreIR, filters.showBula, lang]);

  const exportScoreMusicXml = useCallback(
    ({ title: overrideTitle = title } = {}) => {
      if (!scoreIR) return;
      const xml = serializeScoreIRToMusicXml(scoreIR, { lang });
      triggerUnifiedMusicXmlDownload(xml, overrideTitle);
    },
    [scoreIR, lang, title]
  );

  return {
    loading,
    scoreState,
    decodedPreset,
    scoreIR,
    unifiedPreviewHtml,
    hasVocalPatterns,
    hasPercussionScore,
    canExportMusicXml: Boolean(scoreIR),
    availablePupitres,
    defaultSelectedPupitres,
    resolvedUserInstrument,
    filters,
    exportScoreMusicXml,
  };
}
