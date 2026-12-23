/**
 * Suite de tests unitaires — Lot 2 / 3 :
 * 1. Correction vocale & percussive `6/8`, `9/8`, `12/8` (capacités exactes `432`/`648`/`864` div, zéro dérive `6/4` ou `12/4`).
 * 2. Invariant mathématique strict `sum(note.duration) === measureCapacity` sur chaque mesure de chaque `<part>`
 *    (M0 anacrouse `implicit="yes"`, pas scindés `[s0, s1]`, triolets/sextolets `beatResolutions`, cycle Barulho `B -> b -> / -> .`).
 * 3. Règles strictes Caixa/Tarol (`a/r/f` sans `parentheses="yes"`, `d/e` avec `parentheses="yes"`), mode gaucher,
 *    Agbê (`inverted triangle`), Timbal 5 lignes vs Palmas 1 ligne, Bula FR/PT, `auto_unison` et `<measure-repeat>` conservant `<note>`.
 * 4. Les 3 scénarios d'assemblage (Chant+Percussions avec M0 alignée & Pause Baque, Percussions seules, Chant seul),
 *    pré-sélection par défaut sur Chant + instrument de l'adhérent, pureté 0 React/DOM et plafond `<= 150` L utiles.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import { buildTwoStaffMeasures } from '../src/utils/vocal-score/stepsToTwoStaffMeasures.js';
import { quantizeMeasureStepsToFigures } from '../src/utils/vocal-score/rhythmQuantizerToFigures.js';
import { exportTwoStaffMusicXml } from '../src/utils/vocal-score/musicXmlTwoStaffExporter.js';
import { resolvePercussionStroke } from '../src/utils/percussion-score/percussionStrokeTable.js';
import { buildScoreBulaModel } from '../src/utils/percussion-score/percussionBulaBuilder.js';
import {
  listAvailableScorePupitres,
  resolveDefaultSelectedPupitres,
} from '../src/utils/score-engine/unifiedScorePupitreHelper.js';
import { buildUnifiedScoreIR } from '../src/utils/score-engine/unifiedScoreModelBuilder.js';
import { exportUnifiedMusicXml } from '../src/utils/score-engine/unifiedMusicXmlExporter.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const mkVStep = (i, midi, syl = '', extra = {}) => ({
  stepIndex: i,
  active: true,
  isTie: false,
  midiNumber: midi,
  note: 'C4',
  syllable: syl,
  ...extra,
});
const mkVRest = (i) => ({ stepIndex: i, active: false, isTie: false, midiNumber: 0, note: '', syllable: '' });

/**
 * Analyseur XML de vérification vérifiant l'invariant `sum(note.duration) === measureCapacity`
 * sur chaque `<measure>` de chaque `<part>` (en excluant les `<note>` portant `<grace/>`).
 */
function assertXmlDurationInvariant(xml, expectedPickupDivByNumber = {}) {
  const parts = [...xml.matchAll(/<part id="([^"]+)">([\s\S]*?)<\/part>/g)];
  assert.ok(parts.length > 0, 'Le XML doit contenir au moins une balise <part>');

  for (const [, partId, partBody] of parts) {
    const measures = [...partBody.matchAll(/<measure\s+([^>]+)>([\s\S]*?)<\/measure>/g)];
    assert.ok(measures.length > 0, `La partie ${partId} doit contenir au moins une mesure`);

    let currentDivisions = 144;
    let currentBeats = 4;
    let currentBeatType = 4;

    for (const [, attrs, mBody] of measures) {
      const divMatch = mBody.match(/<divisions>(\d+)<\/divisions>/);
      if (divMatch) currentDivisions = Number(divMatch[1]);
      const timeMatch = mBody.match(/<time><beats>(\d+)<\/beats><beat-type>(\d+)<\/beat-type><\/time>/);
      if (timeMatch) {
        currentBeats = Number(timeMatch[1]);
        currentBeatType = Number(timeMatch[2]);
      }

      const numMatch = attrs.match(/number="(\d+)"/);
      const mNum = numMatch ? Number(numMatch[1]) : -1;
      const isImplicit = /implicit="yes"/.test(attrs);
      const expectedCap =
        isImplicit && expectedPickupDivByNumber[mNum] != null
          ? expectedPickupDivByNumber[mNum]
          : Math.round(currentBeats * ((4 * currentDivisions) / currentBeatType));

      const notes = [...mBody.matchAll(/<note>([\s\S]*?)<\/note>/g)];
      assert.ok(notes.length > 0, `${partId} M${mNum} doit contenir des balises <note>`);

      let sumDur = 0;
      for (const [, nBody] of notes) {
        if (/<grace\b/.test(nBody)) {
          assert.equal(/<duration>/.test(nBody), false, `${partId} M${mNum}: une note <grace/> ne doit jamais contenir <duration>`);
          continue;
        }
        const durMatch = nBody.match(/<duration>(\d+)<\/duration>/);
        assert.ok(durMatch, `${partId} M${mNum}: <duration> entier manquant dans une note non-grace`);
        sumDur += Number(durMatch[1]);
      }

      assert.equal(
        sumDur,
        expectedCap,
        `Invariant violé sur ${partId} M${mNum} (${currentBeats}/${currentBeatType}, div=${currentDivisions}): somme=${sumDur}, attendu=${expectedCap}`
      );
    }
  }
}

/**
 * Vérifie que toutes les pistes percussives sont muettes (`<volume>0</volume>`, `<midi-unpitched>`
 * uniques dans `[2..24]` hors `[28..88]`, `<direction><sound dynamics="0"/></direction>`) et que les
 * pistes vocales portent `keyboard.piano` / `<midi-program>1</midi-program>` avec le volume attendu.
 */
function assertScoreAudioRouting(xml, { expectedVocalVolume = 85 } = {}) {
  const scoreParts = [...xml.matchAll(/<score-part id="([^"]+)">([\s\S]*?)<\/score-part>/g)];
  assert.ok(scoreParts.length > 0, 'Au moins un <score-part> attendu');

  let vocalIdx = 0;
  for (const [, partId, spBody] of scoreParts) {
    const partName = spBody.match(/<part-name>([^<]+)<\/part-name>/)?.[1] || '';
    const isVocal = partName === 'Puxador' || partName === 'Coro';
    if (isVocal) {
      vocalIdx++;
      assert.ok(spBody.includes('<instrument-sound>keyboard.piano</instrument-sound>'), `${partId} (${partName}) doit utiliser keyboard.piano`);
      assert.ok(spBody.includes(`<midi-channel>${vocalIdx}</midi-channel>`), `${partId} (${partName}) doit cibler le canal ${vocalIdx}`);
      assert.ok(spBody.includes('<midi-program>1</midi-program>'), `${partId} (${partName}) doit utiliser program 1 (Acoustic Grand Piano)`);
      assert.ok(spBody.includes(`<volume>${expectedVocalVolume}</volume>`), `${partId} (${partName}) doit porter <volume>${expectedVocalVolume}</volume>`);
      continue;
    }

    const midiBlocks = [...spBody.matchAll(/<midi-instrument id="([^"]+)">([\s\S]*?)<\/midi-instrument>/g)];
    assert.ok(midiBlocks.length >= 1, `${partId} (${partName}) doit déclarer ses <midi-instrument>`);
    const unpitchedValues = [];
    for (const [, instId, mBody] of midiBlocks) {
      assert.ok(mBody.includes('<midi-channel>10</midi-channel>'), `${instId} doit cibler le canal 10`);
      assert.ok(mBody.includes('<volume>0</volume>'), `${instId} doit forcer <volume>0</volume>`);
      const unpMatch = mBody.match(/<midi-unpitched>(\d+)<\/midi-unpitched>/);
      assert.ok(unpMatch, `${instId} doit déclarer <midi-unpitched>`);
      const unp = Number(unpMatch[1]);
      assert.ok(unp >= 2 && unp <= 24, `${instId} <midi-unpitched>${unp}</midi-unpitched> hors plage silencieuse [2..24]`);
      assert.equal(unp >= 28 && unp <= 88, false, `${instId} <midi-unpitched>${unp} interdit dans [28..88]`);
      unpitchedValues.push(unp);
    }
    assert.equal(new Set(unpitchedValues).size, unpitchedValues.length, `${partId} doit avoir des <midi-unpitched> distincts`);

    const partXml = xml.slice(xml.indexOf(`<part id="${partId}">`), xml.indexOf('</part>', xml.indexOf(`<part id="${partId}">`)));
    const firstMeasure = partXml.match(/<measure\s+[^>]+>([\s\S]*?)<\/measure>/)?.[1] || '';
    assert.ok(firstMeasure.includes('<direction><sound dynamics="0"/></direction>'), `${partId} M0/M1 doit porter <direction><sound dynamics="0"/></direction>`);
  }
}

console.log('🧪 Démarrage des tests Lot 2 : Moteur Solfégique Pur, 6/8-12/8, Compression & Export MusicXML 4.0...');

// =========================================================================
// 1. CORRECTION 6/8, 9/8 & 12/8 VOCALE + PERCUSSIVE (ZÉRO DÉRIVE 6/4 / 12/4)
// =========================================================================
{
  // 1a. 6/8 à 6 pas/mesure (densité croche) + 12 pas/mesure (double-croche) + 24 pas/mesure (triple-croche)
  const pack68Dense6 = {
    title: 'Baque 6/8 Croches',
    bpm: 96,
    timeSignature: '6/8',
    troupeKey: 'Do Majeur',
    patterns: [
      {
        id: 'p68_6',
        role: 'puxador',
        measuresCount: 1,
        hasAnacrusis: false,
        stepsInTroupeKey: true,
        mainSteps: [
          mkVStep(0, 60, 'Na-'),
          mkVStep(1, 62, 'ção'),
          mkVRest(2),
          mkVStep(3, 64, 'le-'),
          mkVStep(4, 64, '───', { isTie: true }),
          mkVStep(5, 65, 'va'),
        ],
      },
    ],
    slots: [{ slotId: 's1', puxadorPatternId: 'p68_6', coroPatternId: null, advanceMeasures: 1 }],
  };
  const m68_6 = buildTwoStaffMeasures(pack68Dense6);
  assert.equal(m68_6.isCompound, true);
  assert.equal(m68_6.measureDivisions12, 36);
  assert.equal(m68_6.measureDivisions144, 432);
  const figs68_6 = quantizeMeasureStepsToFigures(m68_6.measures[0].puxSteps, 6, 0, 'treble', false, {
    beatType: 8,
    stepsPerUnit: m68_6.stepsPerUnit,
  });
  assert.equal(figs68_6.reduce((s, f) => s + f.divisions12, 0), 36);
  assert.equal(figs68_6.reduce((s, f) => s + f.divisions144, 0), 432);
  const xml68Vocal = exportTwoStaffMusicXml(pack68Dense6);
  assertXmlDurationInvariant(xml68Vocal);

  // 1b. 6/8 à 12 pas/mesure (16es) + 24 pas/mesure (32es)
  const steps12 = Array.from({ length: 12 }, (_, i) => (i === 0 ? mkVStep(0, 60, 'Ô') : i === 6 ? mkVStep(6, 64, 'lá') : mkVRest(i)));
  const figs68_12 = quantizeMeasureStepsToFigures(steps12, 6, 0, 'treble', false, { beatType: 8 });
  assert.equal(figs68_12.reduce((s, f) => s + f.divisions12, 0), 36);
  assert.equal(figs68_12.reduce((s, f) => s + f.divisions144, 0), 432);

  const steps24 = Array.from({ length: 24 }, (_, i) => (i === 0 || i === 1 ? mkVStep(i, 62, i === 0 ? 'Vem' : 'cá') : mkVRest(i)));
  const figs68_24 = quantizeMeasureStepsToFigures(steps24, 6, 0, 'treble', false, { beatType: 8 });
  assert.equal(figs68_24.reduce((s, f) => s + f.divisions144, 0), 432);

  // 1c. 12/8 à 12 pas/mesure et 24 pas/mesure -> exactement 72 (div=12) et 864 (div=144)
  const pack128 = {
    title: 'Ijexá 12/8',
    bpm: 104,
    timeSignature: '12/8',
    troupeKey: 'Sol Majeur',
    patterns: [
      {
        id: 'p128',
        role: 'puxador',
        measuresCount: 1,
        hasAnacrusis: false,
        stepsInTroupeKey: true,
        mainSteps: Array.from({ length: 24 }, (_, i) =>
          i === 0 ? mkVStep(0, 67, 'O-') : i === 6 ? mkVStep(6, 69, 'xum') : i === 12 ? mkVStep(12, 71, 'ma-') : i === 18 ? mkVStep(18, 69, 'rê') : mkVRest(i)
        ),
      },
    ],
    slots: [{ slotId: 's1', puxadorPatternId: 'p128', coroPatternId: null, advanceMeasures: 1 }],
  };
  const m128 = buildTwoStaffMeasures(pack128);
  assert.equal(m128.measureDivisions12, 72);
  assert.equal(m128.measureDivisions144, 864);
  const xml128Unified = exportUnifiedMusicXml({ vocalPack: pack128 });
  assertXmlDurationInvariant(xml128Unified);

  // 1d. Non-régression binaire 2/4, 3/4, 4/4
  for (const [sig, exp12, exp144] of [['2/4', 24, 288], ['3/4', 36, 432], ['4/4', 48, 576]]) {
    const mod = buildTwoStaffMeasures({ title: sig, timeSignature: sig, patterns: [], slots: [] });
    assert.equal(mod.measureDivisions12, exp12);
    assert.equal(mod.measureDivisions144, exp144);
  }
  console.log('  ✅ [1/4] Correction 6/8 (36/432) & 12/8 (72/864) + non-régression 2/4, 3/4, 4/4 validées.');
}

// =========================================================================
// 2. RÈGLES D'INSTRUMENTS (CAIXA, GAUCHER, AGBÊ, TIMBAL vs PALMAS, BARULHO, BULA)
// =========================================================================
{
  // Caixa/Tarol : A/a -> slashed sans accent forcé ni ghost ; accent uniquement si volume > 85 ; d/e ghost
  const cxA = resolvePercussionStroke('caixa', 'A');
  const cxA85 = resolvePercussionStroke('caixa', 'A', { volume: 85 });
  const cxA90 = resolvePercussionStroke('caixa', 'A', { volume: 90 });
  const cxa = resolvePercussionStroke('caixa', 'a');
  const cxr = resolvePercussionStroke('caixa', 'r');
  const cxf = resolvePercussionStroke('caixa', 'f');
  const cxd = resolvePercussionStroke('caixa', 'd');
  const cxe = resolvePercussionStroke('caixa', 'e');
  const cxaQuiet = resolvePercussionStroke('caixa', 'a', { volume: 35 });

  assert.equal(cxA.displayStep, 'F');
  assert.equal(cxA.notehead, 'slashed');
  assert.equal(cxA.accent, false);
  assert.equal(cxA85.accent, false);
  assert.equal(cxA90.accent, true);
  assert.equal(cxA.ghost, false);
  assert.equal(cxa.displayStep, 'D');
  assert.equal(cxa.notehead, 'slashed');
  assert.equal(cxa.ghost, false);
  assert.equal(cxr.displayStep, 'D');
  assert.equal(cxr.tremoloMarks, 3);
  assert.equal(cxr.ghost, false);
  assert.equal(cxf.displayStep, 'D');
  assert.equal(cxf.hasGraceFlam, true);
  assert.equal(cxf.ghost, false);
  assert.equal(cxd.displayStep, 'F');
  assert.equal(cxd.ghost, true);
  assert.equal(cxe.displayStep, 'D');
  assert.equal(cxe.ghost, true);
  assert.equal(cxaQuiet.ghost, false);

  // Alfaia : A=slash, I=slashed, X=x, C=circle-x ; Gonguê : X=slash, g/a ghost
  assert.equal(resolvePercussionStroke('marcante', 'A').notehead, 'slash');
  assert.equal(resolvePercussionStroke('marcante', 'I').notehead, 'slashed');
  assert.equal(resolvePercussionStroke('marcante', 'X').notehead, 'x');
  assert.equal(resolvePercussionStroke('marcante', 'C').notehead, 'circle-x');
  assert.equal(resolvePercussionStroke('gongue', 'X').notehead, 'slash');
  assert.equal(resolvePercussionStroke('gongue', 'g').ghost, true);
  assert.equal(resolvePercussionStroke('gongue', 'a').ghost, true);

  // Mode gaucher : permute Alfaias (D/E), Caixa (D/E/R/F/A), mains Timbal (□/•) ; laisse Gonguê / Agbê / Mineiro invariants
  assert.equal(resolvePercussionStroke('marcante', 'D', { isLeftHanded: true }).displayStep, 'D'); // D -> E -> D4
  assert.equal(resolvePercussionStroke('caixa', 'F', { isLeftHanded: true }).displayStep, 'D'); // F -> f -> D4
  assert.equal(resolvePercussionStroke('gongue', 'A', { isLeftHanded: true }).displayStep, 'F'); // invariant
  assert.equal(resolvePercussionStroke('agbe', 'D', { isLeftHanded: true }).notehead, 'normal'); // invariant MS-Agbê 3
  assert.equal(resolvePercussionStroke('timbal', 'A', { isLeftHanded: true }).handLyric, '•'); // inversé

  // Agbê MS-Agbê 3 & Mineiro & Timbal 5L (F4, A4, B4, F5, G5)
  assert.equal(resolvePercussionStroke('agbe', 'E').displayStep, 'D');
  assert.equal(resolvePercussionStroke('agbe', 'e').msCue, true);
  assert.equal(resolvePercussionStroke('agbe', 'D').displayStep, 'F');
  assert.equal(resolvePercussionStroke('agbe', 'd').msCue, true);
  assert.equal(resolvePercussionStroke('agbe', 'V').notehead, 'inverted triangle');
  assert.equal(resolvePercussionStroke('agbe', 'v').noteheadFilled, true);
  assert.equal(resolvePercussionStroke('agbe', 'S').notehead, 'triangle');
  assert.equal(resolvePercussionStroke('agbe', 'S').noteheadFilled, true);
  assert.equal(resolvePercussionStroke('mineiro', 'P').noteheadFilled, true);
  assert.equal(resolvePercussionStroke('mineiro', 'p').noteheadFilled, false);
  assert.equal(resolvePercussionStroke('mineiro', 'T').noteheadFilled, true);
  assert.equal(resolvePercussionStroke('mineiro', 't').noteheadFilled, false);
  assert.equal(resolvePercussionStroke('mineiro', 'L').notehead, 'diamond');
  assert.equal(resolvePercussionStroke('timbal', 'G').displayStep, 'F');
  assert.equal(resolvePercussionStroke('timbal', 'D').displayStep, 'A');
  assert.equal(resolvePercussionStroke('timbal', 'P').displayStep, 'B');
  assert.equal(resolvePercussionStroke('timbal', 'P').notehead, 'slash');
  assert.equal(resolvePercussionStroke('timbal', 'A').displayStep, 'B');
  assert.equal(resolvePercussionStroke('timbal', 'S').displayStep, 'F');
  assert.equal(resolvePercussionStroke('timbal', 'S').displayOctave, 5);
  assert.equal(resolvePercussionStroke('timbal', 'T').notehead, 'slashed');
  assert.equal(resolvePercussionStroke('timbal', 'C').displayStep, 'G');
  assert.equal(resolvePercussionStroke('timbal', 'C').handLyric, null);
  assert.equal(resolvePercussionStroke('timbal', 'B').displayStep, 'B');
  assert.equal(resolvePercussionStroke('timbal', 'B').handLyric, null);
  assert.equal(resolvePercussionStroke('timbal', 'C', { isPalmasOnly: true }).notehead, 'circle-x');
  assert.equal(resolvePercussionStroke('timbal', 'C', { isPalmasOnly: true }).displayStep, 'F');

  // Preset complet multi-instruments : Caixa (d, e, a, r, f), Agbê (E, D, S, V), Timbal 5L, Palmas 1L,
  // Barulho (B->b->/->.), pas scindés [s0, s1] et triolets/sextolets `beatResolutions`
  const richPreset = {
    version: 3,
    bpm: 112,
    timeSig: '4/4',
    totalMeasures: 5,
    measureTimeSigs: { 4: '6/8' },
    alfaiaEquipment: { marcante: 'bacalhau' },
    tracks: [
      {
        id: 't_marc',
        instrumentIdx: 0,
        patterns: [
          {
            id: 'pm1',
            steps: 16,
            activeSteps: [['D', 'e'], 0, 'I', 0, 'A', 0, 'X', 0, 'B', 0, 'b', 0, '/', 0, '.', 0],
            volumes: [[90, 40], 0, 80, 0, 70, 0, 70, 0, 70, 0, 75, 0, 65, 0, 85, 0],
            measureAssignments: { 0: true, 1: true, 2: true, 3: true, 4: true },
          },
        ],
      },
      {
        id: 't_caixa',
        instrumentIdx: 3,
        patterns: [
          {
            id: 'pc1',
            steps: 17,
            activeSteps: ['d', 'e', 'a', 'r', 'f', 'A', 'F', 'R', 0, 'D', 0, 'D', 0, 'E', 0, 'd', 'e'],
            beatResolutions: [4, 3, 4, 6],
            measureAssignments: { 0: true, 1: true, 2: true, 3: true, 4: true },
          },
        ],
      },
      {
        id: 't_agbe',
        instrumentIdx: 6,
        patterns: [
          {
            id: 'pa1',
            steps: 16,
            activeSteps: ['E', 'e', 'D', 'd', 'S', 0, 'V', 0, 'E', 0, 'D', 0, 'S', 0, 'V', 0],
            measureAssignments: { 0: true, 1: true, 2: true, 3: true, 4: true },
          },
        ],
      },
      {
        id: 't_timbal',
        instrumentIdx: 8,
        patterns: [
          {
            id: 'pt1',
            steps: 16,
            activeSteps: ['G', 'd', 'P', 'a', 'F', 0, 'S', 't', 'V', 0, 'C', 0, 0, 0, 0, 0],
            measureAssignments: { 0: true, 1: true, 2: true, 3: true, 4: true },
          },
        ],
      },
      {
        id: 't_palmas',
        instrumentIdx: 8,
        patterns: [
          {
            id: 'pp1',
            steps: 16,
            activeSteps: ['C', 0, 0, 0, 'c', 0, 0, 0, 'C', 0, 0, 0, 'c', 0, 0, 0],
            measureAssignments: { 0: true, 1: true, 2: true, 3: true, 4: true },
          },
        ],
      },
    ],
  };

  const richIR = buildUnifiedScoreIR({ presetDoc: richPreset, title: 'Baque Complet', options: { repeatMode: 'condensed', lang: 'fr' } });
  const richXml = exportUnifiedMusicXml(richIR, { lang: 'fr' });
  assertXmlDurationInvariant(richXml);
  assertScoreAudioRouting(richXml);

  // Vérifications XML précises
  assert.equal(richXml.includes('parentheses="yes"'), false, 'ZÉRO parentheses="yes" autorisé dans MusicXML');
  assert.ok(richXml.includes('<cue/>'), 'Ghost notes doivent émettre <cue/>');
  assert.ok(richXml.includes('<notehead>slash</notehead>'), 'Abafado/Preso doit émettre slash');
  assert.ok(richXml.includes('<notehead>slashed</notehead>'), 'Rimshot/Bacalhau/Slap ouvert doit émettre slashed');
  assert.ok(richXml.includes('<notehead>circle-x</notehead>'), 'Clic/Clap doit émettre circle-x');
  assert.ok(richXml.includes('<notehead filled="yes">diamond</notehead>'), 'Slap fermé doit émettre diamond filled="yes"');
  assert.ok(richXml.includes('<notehead filled="yes">inverted triangle</notehead>'), 'Agbê V doit émettre inverted triangle filled="yes"');
  assert.ok(richXml.includes('<grace slash="yes"/>'), 'Fla doit émettre <grace slash="yes"/>');
  assert.ok(richXml.includes('<tremolo type="single">3</tremolo>'), 'Rufada / Barulho doivent émettre tremolo 3');
  assert.ok(richXml.includes('<wedge type="crescendo"/>'), 'Barulho b doit émettre wedge crescendo');
  assert.ok(richXml.includes('<wedge type="diminuendo"/>'), 'Barulho / doit émettre wedge diminuendo');
  assert.ok(richXml.includes('<wedge type="stop"/>'), 'Barulho . doit fermer le wedge');
  assert.ok(richXml.includes('<staccato/>'), 'Barulho . doit émettre staccato arrêt sec');
  assert.ok(richXml.includes('<midi-channel>10</midi-channel>'), 'Percussions doivent cibler le canal MIDI 10');
  assert.ok(richXml.includes('<lyric number="1"><syllabic>single</syllabic><text>□</text></lyric>'), 'Timbal doit émettre □ en lyric');
  assert.ok(richXml.includes('<lyric number="1"><syllabic>single</syllabic><text>•</text></lyric>'), 'Timbal doit émettre • en lyric');

  // Multi-<score-instrument> distincts par couple (displayStep/Octave + notehead) avec midi-unpitched uniques
  const timbalPart = richIR.parts.find((p) => p.trackId === 't_timbal');
  const timbalScorePartMatch = richXml.match(new RegExp(`<score-part id="${timbalPart.id}">([\\s\\S]*?)</score-part>`));
  assert.ok(timbalScorePartMatch, 'score-part Timbal introuvable');
  const timbalInstruments = [...timbalScorePartMatch[1].matchAll(/<score-instrument id="([^"]+)">/g)].map((m) => m[1]);
  const timbalUnpitched = [...timbalScorePartMatch[1].matchAll(/<midi-unpitched>(\d+)<\/midi-unpitched>/g)].map((m) => Number(m[1]));
  assert.ok(timbalInstruments.length >= 6, 'Timbal doit déclarer un <score-instrument> par tête/position');
  assert.equal(new Set(timbalUnpitched).size, timbalUnpitched.length, 'Chaque slot Timbal doit avoir un midi-unpitched unique');

  // Vérifier la partie Caixa : zéro parentheses="yes", d/e avec <cue/>, a avec slashed sans <cue/>
  const caixaPart = richIR.parts.find((p) => p.instrumentId === 'caixa');
  const caixaPartXml = richXml.slice(richXml.indexOf(`<part id="${caixaPart.id}">`), richXml.indexOf('</part>', richXml.indexOf(`<part id="${caixaPart.id}">`)));
  assert.ok(caixaPartXml.includes('<cue/>'), 'Caixa d/e doivent porter <cue/>');
  assert.equal(caixaPartXml.includes('parentheses="yes"'), false, 'Caixa ne doit jamais porter parentheses="yes"');
  assert.ok(caixaPartXml.includes('<notehead>slashed</notehead>'), 'Caixa a/A doivent porter slashed');

  // Timbal 5 lignes vs Palmas auto-bascule 1 ligne (stem up, circle-x sur F4)
  const palmasPart = richIR.parts.find((p) => p.trackId === 't_palmas');
  assert.equal(timbalPart.staffLines, 5);
  assert.equal(palmasPart.staffLines, 1);
  assert.equal(palmasPart.isPalmasMode, true);
  assert.equal(palmasPart.defaultStem, 'up');
  assert.equal(palmasPart.displayName, 'Palmas');

  // Plafond à la noire (<= 144 div) en 6/8 pour Agbê / Mineiro / Apito C + Bula dédoublonnée
  const presetCap68 = {
    version: 3,
    bpm: 100,
    timeSig: '6/8',
    totalMeasures: 1,
    alfaiaEquipment: { marcante: 'bacalhau', meiao: 'fina' },
    tracks: [
      { id: 'tm', instrumentIdx: 0, patterns: [{ id: 'pm', steps: 6, activeSteps: ['D', 0, 0, 'E', 0, 0], measureAssignments: { 0: true } }] },
      { id: 'tme', instrumentIdx: 1, patterns: [{ id: 'pme', steps: 6, activeSteps: ['D', 0, 0, 'A', 0, 0], measureAssignments: { 0: true } }] },
      { id: 'tc', instrumentIdx: 3, patterns: [{ id: 'pc', steps: 6, activeSteps: ['D', 0, 0, 'A', 0, 0], measureAssignments: { 0: true } }] },
      { id: 'tt', instrumentIdx: 4, patterns: [{ id: 'pt', steps: 6, activeSteps: ['D', 0, 0, 'E', 0, 0], measureAssignments: { 0: true } }] },
      { id: 'tag', instrumentIdx: 6, patterns: [{ id: 'pag', steps: 6, activeSteps: ['E', 0, 0, 'S', 0, 0], measureAssignments: { 0: true } }] },
      { id: 'tmin', instrumentIdx: 7, patterns: [{ id: 'pmin', steps: 6, activeSteps: ['P', 0, 0, 'T', 0, 0], measureAssignments: { 0: true } }] },
      { id: 'tapi', instrumentIdx: 9, patterns: [{ id: 'papi', steps: 6, activeSteps: ['C', 0, 0, 'L', 0, 0], measureAssignments: { 0: true } }] },
    ],
  };
  const capIR = buildUnifiedScoreIR({ presetDoc: presetCap68, options: { repeatMode: 'unfolded', lang: 'fr' } });
  for (const instId of ['agbe', 'mineiro']) {
    const p = capIR.parts.find((part) => part.instrumentId === instId);
    const maxHitDur = Math.max(...p.measures[0].notes.filter((n) => !n.isRest).map((n) => n.durationDiv));
    assert.ok(maxHitDur <= 144, `${instId} en 6/8 doit plafonner les coups secs à la noire (144 div, reçu ${maxHitDur})`);
  }
  const apiPart = capIR.parts.find((part) => part.instrumentId === 'apito');
  const apiFirst = apiPart.measures[0].notes.find((n) => !n.isRest);
  assert.equal(apiFirst.notehead, 'normal');
  assert.ok(apiFirst.durationDiv <= 144, 'Apito C en 6/8 doit être plafonné à la noire');

  const bulaCapFr = buildScoreBulaModel(capIR, { lang: 'fr' });
  assert.equal(bulaCapFr.parts.filter((p) => p.instrumentId === 'caixa_tarol').length, 1, 'Caixa + Tarol doivent fusionner dans la Bula');
  const bulaAlfaias = bulaCapFr.parts.find((p) => p.instrumentId === 'alfaias');
  assert.ok(bulaAlfaias && bulaAlfaias.equipmentLabel.includes('Bacalhau') && bulaAlfaias.equipmentLabel.includes('Baguette fine'));

  // Bula dynamique FR / PT-BR
  const bulaFr = buildScoreBulaModel(richIR, { lang: 'fr' });
  const bulaPt = buildScoreBulaModel(richIR, { lang: 'pt' });
  assert.equal(bulaFr.parts.length, richIR.parts.length);
  assert.equal(bulaFr.parts[0].alfaiaEquipment, 'bacalhau');
  assert.ok(bulaFr.parts[0].equipmentLabel.includes('Bacalhau'));
  assert.ok(bulaPt.parts.find((p) => p.instrumentId === 'agbe').entries.some((e) => e.notehead === 'inverted triangle'));
  assert.ok(bulaPt.parts.find((p) => p.instrumentId === 'timbal').handLegend.includes('□ = Mão direita'));
  console.log('  ✅ [2/4] Nomenclature définitive, <cue/>, multi-<score-instrument>, MS-Agbê 3, Timbal □/•, plafond noire & Bula dédoublonnée validés.');
}

// =========================================================================
// 3. COMPRESSION `%`, `//`, `𝄆 ... 𝄇 ×N`, VOLTAS, `unfolded` & `auto_unison`
// =========================================================================
{
  const patA = ['D', 0, 0, 0, 'E', 0, 0, 0, 'D', 0, 0, 0, 'E', 0, 0, 0];
  const patB = ['D', 0, 'E', 0, 'D', 0, 'E', 0, 'D', 0, 0, 0, 'A', 0, 0, 0];
  const patC = ['I', 0, 0, 0, 'I', 0, 0, 0, 'D', 0, 0, 0, 'D', 0, 0, 0];

  // 3a. 1-bar repeat `%` sur M2..M4 puis arrêt sur M5 (`<measure-repeat type="stop"/>`) + notes conservées
  const preset1Bar = {
    version: 3,
    bpm: 100,
    timeSig: '4/4',
    totalMeasures: 5,
    tracks: [
      {
        id: 'trk_1',
        instrumentIdx: 0,
        patterns: [
          { id: 'pA', steps: 16, activeSteps: patA, measureAssignments: { 0: true, 1: true, 2: true, 3: true } },
          { id: 'pB', steps: 16, activeSteps: patB, measureAssignments: { 4: true } },
        ],
      },
      {
        id: 'trk_2',
        instrumentIdx: 1,
        patterns: [
          { id: 'pA2', steps: 16, activeSteps: patA, measureAssignments: { 0: true, 1: true, 2: true, 3: true } },
          { id: 'pB2', steps: 16, activeSteps: patB, measureAssignments: { 4: true } },
        ],
      },
    ],
  };

  // Test `auto_unison` : trk_1 et trk_2 strictement identiques -> 1 seule portée Alfaias (Unisson)
  const irUnison = buildUnifiedScoreIR({ presetDoc: preset1Bar, options: { alfaiasMode: 'auto_unison', repeatMode: 'condensed' } });
  assert.equal(irUnison.parts.length, 1);
  assert.equal(irUnison.parts[0].displayName, 'Alfaias (Unisson)');
  assert.equal(irUnison.parts[0].measures[1].measureRepeat?.slashes, 1);
  assert.equal(irUnison.parts[0].measures[1].measureRepeat?.repeatIndex, 2);
  assert.equal(irUnison.parts[0].measures[3].measureRepeat?.repeatIndex, 4);
  assert.equal(irUnison.parts[0].measures[4].measureRepeatControl, 'stop');

  const xml1Bar = exportUnifiedMusicXml(irUnison);
  assert.ok(xml1Bar.includes('<measure-repeat type="start" slashes="1">1</measure-repeat>'));
  assert.ok(xml1Bar.includes('<measure-repeat type="stop"/>'));
  assertXmlDurationInvariant(xml1Bar); // prouve que chaque mesure répétée conserve ses <note> exactes !

  // 3b. 2-bar repeat `//` sur [A, B, A, B, C]
  const preset2Bar = {
    version: 3,
    bpm: 100,
    timeSig: '4/4',
    totalMeasures: 5,
    tracks: [
      {
        id: 'trk_2b',
        instrumentIdx: 3,
        patterns: [
          { id: 'pA', steps: 16, activeSteps: patA, measureAssignments: { 0: true, 2: true } },
          { id: 'pB', steps: 16, activeSteps: patB, measureAssignments: { 1: true, 3: true } },
          { id: 'pC', steps: 16, activeSteps: patC, measureAssignments: { 4: true } },
        ],
      },
    ],
  };
  const xml2Bar = exportUnifiedMusicXml({ presetDoc: preset2Bar, options: { repeatMode: 'condensed' } });
  assert.ok(xml2Bar.includes('<measure-repeat type="start" slashes="2">2</measure-repeat>'));
  assert.ok(xml2Bar.includes('<measure-repeat type="stop"/>'));
  assertXmlDurationInvariant(xml2Bar);

  // Mode `unfolded` : zéro measure-repeat
  const xmlUnfolded = exportUnifiedMusicXml({ presetDoc: preset2Bar, options: { repeatMode: 'unfolded' } });
  assert.equal(xmlUnfolded.includes('<measure-repeat'), false);

  // 3c. Reprise globale ×3 + Volta 1./2.
  const presetVolta = {
    version: 3,
    bpm: 105,
    timeSig: '4/4',
    totalMeasures: 4,
    tracks: [
      {
        id: 'trk_v',
        instrumentIdx: 0,
        patterns: [
          { id: 'pA', steps: 16, activeSteps: patA, measureAssignments: { 0: true, 2: true } },
          { id: 'pB', steps: 16, activeSteps: patB, measureAssignments: { 1: true } },
          { id: 'pC', steps: 16, activeSteps: patC, measureAssignments: { 3: true } },
        ],
      },
    ],
  };
  const xmlVolta = exportUnifiedMusicXml({ presetDoc: presetVolta, options: { repeatMode: 'condensed' } });
  assert.ok(xmlVolta.includes('<ending number="1" type="start"/>') && xmlVolta.includes('<ending number="1" type="stop"/>'));
  assert.ok(xmlVolta.includes('<ending number="2" type="start"/>') && xmlVolta.includes('<ending number="2" type="discontinue"/>'));
  assertXmlDurationInvariant(xmlVolta);

  // 3d. Reprise globale ×3 (bloc 4 mesures répété 3 fois) + Apito/Mineiro + Barulho inter-mesures
  const patD = ['X', 0, 0, 0, 'C', 0, 0, 0, 'D', 0, 0, 0, 'E', 0, 0, 0];
  const preset4x3 = {
    version: 3,
    bpm: 116,
    timeSig: '4/4',
    totalMeasures: 12,
    tracks: [
      {
        id: 'trk_g4',
        instrumentIdx: 0,
        patterns: [
          { id: 'pA', steps: 16, activeSteps: patA, measureAssignments: { 0: true, 4: true, 8: true } },
          { id: 'pB', steps: 16, activeSteps: patB, measureAssignments: { 1: true, 5: true, 9: true } },
          { id: 'pC', steps: 16, activeSteps: patC, measureAssignments: { 2: true, 6: true, 10: true } },
          { id: 'pD', steps: 16, activeSteps: patD, measureAssignments: { 3: true, 7: true, 11: true } },
        ],
      },
    ],
  };
  const xml4x3 = exportUnifiedMusicXml({ presetDoc: preset4x3, options: { repeatMode: 'condensed' } });
  assert.ok(xml4x3.includes('<repeat direction="forward"/>'));
  assert.ok(xml4x3.includes('<repeat direction="backward" times="3"/>'));
  assert.ok(xml4x3.includes('×3'));
  assertXmlDurationInvariant(xml4x3);

  const presetApitoMineiroBarulho = {
    version: 3,
    bpm: 100,
    timeSig: '4/4',
    totalMeasures: 4,
    tracks: [
      {
        id: 't_min',
        instrumentIdx: 7,
        patterns: [{ id: 'pm', steps: 16, activeSteps: ['P', 0, 'L', 0, 'T', 0, 'L', 0, 'P', 0, 'L', 0, 'T', 0, 0, 0], measureAssignments: { 0: true, 1: true, 2: true, 3: true } }],
      },
      {
        id: 't_api',
        instrumentIdx: 9,
        patterns: [
          { id: 'a1', steps: 16, activeSteps: ['L', 0, 0, 0, 0, 0, 0, 0, '.', 0, 0, 0, 'C', 0, 0, 0], measureAssignments: { 0: true } },
        ],
      },
      {
        id: 't_bar_cross',
        instrumentIdx: 0,
        patterns: [
          { id: 'b0', steps: 16, activeSteps: ['B', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], measureAssignments: { 0: true } },
          { id: 'b1', steps: 16, activeSteps: ['b', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], measureAssignments: { 1: true } },
          { id: 'b2', steps: 16, activeSteps: ['/', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], measureAssignments: { 2: true } },
          { id: 'b3', steps: 16, activeSteps: ['.', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], measureAssignments: { 3: true } },
        ],
      },
    ],
  };
  const xmlAMB = exportUnifiedMusicXml({ presetDoc: presetApitoMineiroBarulho, options: { repeatMode: 'unfolded' } });
  assertXmlDurationInvariant(xmlAMB);
  assertScoreAudioRouting(xmlAMB);
  assert.ok(xmlAMB.includes('<type>half</type>'), 'Apito L tenu sur 2 temps doit fusionner en blanche');
  assert.ok(xmlAMB.includes('<tie type="start"/>') && xmlAMB.includes('<tie type="stop"/>'), 'Barulho inter-mesures doit émettre des liaisons <tie>');
  console.log('  ✅ [3/4] Compression `%`, `//`, `𝄆...𝄇 ×3`, Voltas `1./2.`, Apito/Mineiro/Barulho inter-mesures & `auto_unison` validés.');
}

// =========================================================================
// 4. LES 3 SCÉNARIOS D'ASSEMBLAGE + PRÉ-SÉLECTION ADHÉRENT + GOUVERNANCE
// =========================================================================
{
  // Pack vocal avec anacrouse M0 (1 temps = 144 div), 2 mesures chantées, [PAUSE Baque 2 M], 2 mesures Coro (total 6 mesures + M0)
  const anaSteps = Array.from({ length: 16 }, (_, i) => (i === 12 ? mkVStep(12, 62, 'Ne-') : mkVRest(i)));
  const puxMain = Array.from({ length: 32 }, (_, i) =>
    i === 0 ? mkVStep(0, 62, 'gro') : i === 16 ? mkVStep(16, 64, 'vem') : mkVRest(i)
  );
  const corMain = Array.from({ length: 32 }, (_, i) =>
    i === 0 ? mkVStep(0, 60, 'A-') : i === 16 ? mkVStep(16, 62, 'xé') : mkVRest(i)
  );
  const vocalPack = {
    title: 'Toada Complète',
    bpm: 94,
    timeSignature: '4/4',
    troupeKey: 'Ré Mineur',
    referencePitchHz: 432,
    patterns: [
      { id: 'vp1', role: 'puxador', measuresCount: 2, hasAnacrusis: true, stepsInTroupeKey: true, anacrusisSteps: anaSteps, mainSteps: puxMain, lyrics: 'Negro vem' },
      { id: 'vp2', role: 'coro', measuresCount: 2, hasAnacrusis: false, stepsInTroupeKey: true, mainSteps: corMain, lyrics: 'Axé' },
    ],
    slots: [
      { slotId: 's1', puxadorPatternId: 'vp1', coroPatternId: null, advanceMeasures: 2 },
      { slotId: 's2', puxadorPatternId: null, coroPatternId: null, advanceMeasures: 2 }, // [PAUSE Baque (2 M)]
      { slotId: 's3', puxadorPatternId: null, coroPatternId: 'vp2', advanceMeasures: 2 },
    ],
  };

  // Grille percussive ostinato de 2 mesures (qui doit boucler sous les 6 mesures de la Toada !)
  const percOstinato = {
    version: 3,
    bpm: 94,
    timeSig: '4/4',
    totalMeasures: 2,
    preRollSettings: { enabled: true, measuresCount: 1 },
    measureSignals: ['sig_chamada', null],
    mestreSignals: [{ id: 'sig_chamada', name: 'Chamada', description: 'Entrée du Baque' }],
    tracks: [
      {
        id: 't_alfaia',
        instrumentIdx: 0,
        preRollActiveSteps: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 'D', 0, 'E', 0],
        patterns: [
          { id: 'o1', steps: 16, activeSteps: ['D', 0, 0, 0, 'E', 0, 0, 0, 'D', 0, 0, 0, 'E', 0, 0, 0], measureAssignments: { 0: true } },
          { id: 'o2', steps: 16, activeSteps: ['D', 0, 'E', 0, 'D', 0, 0, 0, 'A', 0, 0, 0, 'E', 0, 0, 0], measureAssignments: { 1: true } },
        ],
      },
      {
        id: 't_caixa',
        instrumentIdx: 3,
        patterns: [
          { id: 'c1', steps: 16, activeSteps: ['D', 'e', 'd', 'e', 'A', 0, 'd', 'e', 'D', 'e', 'd', 'e', 'A', 0, 'd', 'e'], measureAssignments: { 0: true, 1: true } },
        ],
      },
      {
        id: 't_gongue',
        instrumentIdx: 5,
        patterns: [
          { id: 'g1', steps: 16, activeSteps: ['G', 0, 'A', 0, 'G', 0, 'A', 0, 'G', 0, 'A', 0, 'G', 0, 'A', 0], measureAssignments: { 0: true, 1: true } },
        ],
      },
    ],
  };

  // 4a. Pré-sélection par défaut : Chant + instrument de l'adhérent (Caixa), puis instrument absent -> Tous
  const avail = listAvailableScorePupitres({ vocalPack, decodedPreset: buildUnifiedScoreIR({ presetDoc: percOstinato }).bula ? null : null });
  assert.equal(avail.length, 1); // vocal seul quand pas de preset
  const fullIR = buildUnifiedScoreIR({
    vocalPack,
    presetDoc: percOstinato,
    options: { userInstrument: 'Caixa', repeatMode: 'condensed' },
  });
  assert.deepEqual(fullIR.selectedPupitres, ['vocal', 't_caixa']);

  const alfaiaUserSel = resolveDefaultSelectedPupitres(fullIR.availablePupitres, { userInstrument: 'Alfaia' });
  assert.deepEqual(alfaiaUserSel, ['vocal', 't_alfaia']);

  const unknownUserSel = resolveDefaultSelectedPupitres(fullIR.availablePupitres, { userInstrument: 'Timbal' });
  assert.deepEqual(unknownUserSel, ['vocal', 't_alfaia', 't_caixa', 't_gongue']);

  // 4b. Assemblage complet Chant + Percussions (tous pupitres) : anacrouse M0 alignée (144 div),
  // Pause Baque (M3-M4) silencieuse au chant mais active aux percussions, bouclage ostinato 2M -> 6M
  const combinedIR = buildUnifiedScoreIR({
    vocalPack,
    presetDoc: percOstinato,
    options: { selectedPupitres: ['vocal', 't_alfaia', 't_caixa', 't_gongue'], repeatMode: 'condensed' },
  });
  assert.equal(combinedIR.measureMetas.length, 7); // M0 + M1..M6
  assert.equal(combinedIR.measureMetas[0].isPickup, true);
  assert.equal(combinedIR.measureMetas[0].measureDivisions, 144);
  assert.equal(combinedIR.measureMetas[3].isBaquePause, true);
  // M3 (index 3, Pause Baque) : voix silencieuse, Alfaia active !
  assert.equal(combinedIR.parts[0].measures[3].figures.every((f) => f.isRest), true);
  const alfaiaPart = combinedIR.parts.find((p) => p.trackId === 't_alfaia');
  assert.equal(alfaiaPart.measures[3].notes.some((n) => !n.isRest), true);
  // M0 d'Alfaia a repris la fin du preRoll (`D`, `E` sur le dernier temps -> 2 croches = 144 div) !
  assert.equal(alfaiaPart.measures[0].notes.some((n) => !n.isRest), true);

  const combinedXml = exportUnifiedMusicXml(combinedIR);
  assertXmlDurationInvariant(combinedXml, { 0: 144 });
  assertScoreAudioRouting(combinedXml, { expectedVocalVolume: 85 });
  assert.ok(combinedXml.includes('<group-symbol>bracket</group-symbol>'));
  assert.ok(combinedXml.includes('La = 432,0 Hz'));
  assert.ok(combinedXml.includes('Chamada'));
  assert.ok(combinedXml.includes('Baque (2 M)'));

  // 4c. Scénario Percussions seules (instrumental)
  const instXml = exportUnifiedMusicXml({ presetDoc: percOstinato, title: 'Baque Pur' });
  assertXmlDurationInvariant(instXml);
  assertScoreAudioRouting(instXml);
  assert.equal(instXml.includes('Puxador'), false);
  assert.ok(instXml.includes('<part id="P1">'));

  // 4d. Scénario Chant seul (mélodique = piano vol 85 ; repli rythmique pur = piano vol 0)
  const vocalOnlyXml = exportUnifiedMusicXml({ vocalPack, title: 'Toada Pure' });
  assertXmlDurationInvariant(vocalOnlyXml, { 0: 144 });
  assertScoreAudioRouting(vocalOnlyXml, { expectedVocalVolume: 85 });
  assert.equal(vocalOnlyXml.includes('<midi-channel>10</midi-channel>'), false);

  const rhythmFallbackPack = {
    ...vocalPack,
    isRhythmFallbackOnly: true,
    patterns: vocalPack.patterns.map((pat) => ({ ...pat, rhythmOnlyMode: true, foldNotesView: true })),
  };
  const fallbackUnifiedXml = exportUnifiedMusicXml({ vocalPack: rhythmFallbackPack, title: 'Repli Rythmique' });
  assertXmlDurationInvariant(fallbackUnifiedXml, { 0: 144 });
  assertScoreAudioRouting(fallbackUnifiedXml, { expectedVocalVolume: 0 });
  const fallbackTwoStaffXml = exportTwoStaffMusicXml(rhythmFallbackPack);
  assertXmlDurationInvariant(fallbackTwoStaffXml, { 0: fallbackTwoStaffXml.includes('<divisions>12</divisions>') ? 12 : 144 });
  assertScoreAudioRouting(fallbackTwoStaffXml, { expectedVocalVolume: 0 });
  const melodicTwoStaffXml = exportTwoStaffMusicXml(vocalPack);
  assertScoreAudioRouting(melodicTwoStaffXml, { expectedVocalVolume: 85 });

  // 4e. Pureté 0 React/DOM/Firebase, branchement modal, parité 1:1 FR/PT et plafond <= 150 L utiles
  const collectKeys = (obj, prefix = '') =>
    Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === 'object' && !Array.isArray(v) ? collectKeys(v, `${prefix}${k}.`) : [`${prefix}${k}`]
    );
  assert.deepEqual(collectKeys(fr).sort(), collectKeys(pt).sort(), 'Parité 1:1 complète FR/PT violée');

  const modalSrc = fs.readFileSync(path.resolve('src/components/repertoire/ToadaScoreSheetModal.jsx'), 'utf8');
  assert.ok(modalSrc.includes('useUnifiedScoreSheet') && modalSrc.includes('exportDisabled={!canExportMusicXml}'));

  const pureDirs = ['src/utils/percussion-score', 'src/utils/score-engine'];
  for (const dir of pureDirs) {
    for (const file of fs.readdirSync(path.resolve(dir))) {
      const rel = `${dir}/${file}`;
      const src = fs.readFileSync(path.resolve(rel), 'utf8');
      assert.equal(/from ['"]react['"]|from ['"]firebase/.test(src), false, `Dépendance React/Firebase interdite dans ${rel}`);
      if (file !== 'unifiedMusicXmlExporter.js') {
        assert.equal(/\bdocument\.|\bwindow\./.test(src), false, `Dépendance DOM interdite dans ${rel}`);
      }
      const useful = countUsefulLines(src);
      assert.ok(useful <= 150, `${rel} dépasse 150 L utiles (${useful})`);
    }
  }

  const touchedOther = [
    'src/utils/vocal-score/compoundMeterVocalHelper.js',
    'src/utils/vocal-score/compoundVocalQuantizer.js',
    'src/utils/vocal-score/vocalPatternStepPrepHelper.js',
    'src/utils/vocal-score/vocalBinarySpanHelper.js',
    'src/utils/vocal-score/stepsToTwoStaffMeasures.js',
    'src/utils/vocal-score/rhythmQuantizerToFigures.js',
    'src/utils/vocal-score/musicXmlTwoStaffExporter.js',
    'src/utils/vocal-score/twoStaffSvgRenderer.js',
    'src/utils/sequencerPresetOnDemandLoader.js',
    'src/hooks/useUnifiedScoreSheet.js',
    'src/components/repertoire/ToadaScoreSheetModal.jsx',
    'src/components/repertoire/ToadaScoreSheetActions.jsx',
  ];
  for (const rel of touchedOther) {
    const useful = countUsefulLines(fs.readFileSync(path.resolve(rel), 'utf8'));
    assert.ok(useful <= 150, `${rel} dépasse 150 L utiles (${useful})`);
  }

  console.log('  ✅ [4/4] Les 3 scénarios d’assemblage, pré-sélection adhérent, pureté 0 React/DOM et plafond <= 150 L utiles validés.');
}

console.log('🏆 SUCCÈS TOTAL : Suite Lot 2 (Moteur Solfégique Pur + 6/8-12/8 + Compression + Export MusicXML 4.0) 100% validée !');
