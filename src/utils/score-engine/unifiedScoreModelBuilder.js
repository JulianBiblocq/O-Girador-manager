/**
 * Assembleur pur du modèle solfégique canonique unifié (`ScoreDocumentIR`, base `divisions = 144`)
 * couvrant Chant + Percussions, Chant seul et Percussions seules. Module pur (0 dépendance React/DOM).
 */
import { decodeSequencerPresetForScore } from '../sequencer-decoder/index.js';
import { DIVISIONS_PER_QUARTER } from '../sequencer-decoder/sequencerBarGeometry.js';
import { formatDiapasonLabel, sanitizePitchHz } from '../pitchHzContract.js';
import { buildTwoStaffMeasures } from '../vocal-score/stepsToTwoStaffMeasures.js';
import { compressScoreRepeats } from '../percussion-score/scoreRepeatCompressor.js';
import { buildScoreBulaModel } from '../percussion-score/percussionBulaBuilder.js';
import {
  listAvailableScorePupitres,
  resolveDefaultSelectedPupitres,
  resolveAlfaiaUnisonGrouping,
} from './unifiedScorePupitreHelper.js';
import { buildAlignedMeasureMetas } from './unifiedPartMeasureBuilder.js';
import { assembleUnifiedScoreParts } from './unifiedScorePartsAssembler.js';

export const SCORE_DIVISIONS = DIVISIONS_PER_QUARTER;

/**
 * Construit le `ScoreDocumentIR` unifié (`divisions: 144`) prêt pour MusicXML 4.0 et le graveur SVG A4.
 */
export function buildUnifiedScoreIR({
  vocalPack = null,
  decodedPreset = null,
  presetDoc = null,
  title = '',
  piece = null,
  signalsCatalog = [],
  options = {},
} = {}) {
  const lang = options.lang === 'pt' || options.lang === 'br' ? 'pt' : 'fr';
  const decoded =
    decodedPreset ||
    (presetDoc ? decodeSequencerPresetForScore(presetDoc, { signalsCatalog }) : null);
  const availablePupitres = listAvailableScorePupitres({ vocalPack, decodedPreset: decoded, lang });
  const selectedPupitres = Array.isArray(options.selectedPupitres)
    ? options.selectedPupitres
    : resolveDefaultSelectedPupitres(availablePupitres, {
        userInstrument: options.userInstrument || '',
        userProfile: options.userProfile || null,
      });

  const selectedSet = new Set(selectedPupitres);
  const includeVocal = selectedSet.has('vocal') && availablePupitres.some((p) => p.id === 'vocal');
  const rawPercPupitres = availablePupitres.filter((p) => p.kind === 'percussion' && selectedSet.has(p.id));
  const percPupitres = resolveAlfaiaUnisonGrouping(
    rawPercPupitres,
    decoded?.measures || [],
    options.alfaiasMode || 'separate'
  );

  const vocalModel = includeVocal
    ? buildTwoStaffMeasures(vocalPack, {
        clefMode: options.clefMode || 'auto',
        officialBpm: options.officialBpm,
        officialTonality: options.officialTonality,
        referencePitchHz: options.referencePitchHz,
        lang,
      })
    : null;

  const baseBpm = Number(options.officialBpm || vocalModel?.bpm || decoded?.baseBpm || 100);
  const baseTimeSig = vocalModel
    ? `${vocalModel.beatsPerMeasure}/${vocalModel.beatType}`
    : (decoded?.baseTimeSig || '4/4');
  const preRollEnabled = Boolean((presetDoc?.parsedData || presetDoc)?.preRollSettings?.enabled);

  const { measureMetas, hasPickup } = buildAlignedMeasureMetas({
    vocalModel,
    decoded,
    piece,
    baseBpm,
    baseTimeSig,
    hasPercussion: percPupitres.length > 0,
  });

  const parts = assembleUnifiedScoreParts({
    vocalModel,
    percPupitres,
    hasPickup,
    measureMetas,
    decoded,
    isLeftHanded: Boolean(options.isLeftHanded),
    preRollEnabled,
  });

  const referencePitchHz = sanitizePitchHz(
    options.referencePitchHz ??
      vocalPack?.referencePitchHz ??
      vocalModel?.referencePitchHz ??
      piece?.referencePitchHz ??
      440
  );
  const rawIR = {
    divisions: SCORE_DIVISIONS,
    title: String(title || piece?.titre || vocalModel?.title || decoded?.metadata?.title || 'Partition O Girador').trim(),
    bpm: baseBpm,
    baseTimeSig,
    referencePitchHz,
    diapasonLabel: formatDiapasonLabel(referencePitchHz, lang),
    keySig: vocalModel?.keySig || { fifths: 0, mode: 'major', label: '' },
    troupeKeyLabel: vocalModel?.troupeKeyLabel || '',
    alfaiaEquipment: decoded?.alfaiaEquipment || null,
    loopRegion: decoded?.loopRegion || null,
    availablePupitres,
    selectedPupitres,
    alfaiasMode: options.alfaiasMode || 'separate',
    isLeftHanded: Boolean(options.isLeftHanded),
    hasVocal: Boolean(vocalModel),
    isRhythmFallbackOnly: Boolean(vocalPack?.isRhythmFallbackOnly || vocalModel?.isRhythmFallbackOnly),
    hasPercussion: percPupitres.length > 0,
    measureMetas,
    parts,
  };

  const compressed = compressScoreRepeats(rawIR, { repeatMode: options.repeatMode || 'condensed' });
  return {
    ...compressed,
    bula: buildScoreBulaModel(compressed, { lang }),
  };
}
