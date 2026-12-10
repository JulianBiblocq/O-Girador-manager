/**
 * Suite de tests unitaires — Lot 3 / 3 :
 * 1. Rendu SVG A4 (`<svg`, `viewBox="0 0 794 1123"`, zéro `NaN`/`undefined`) sur les 3 scénarios :
 *    Chant + Percussions, Percussions seules (instrumental) et Chant seul.
 * 2. Portées 1 ligne & 5 lignes (Timbal + mains D/E), glyphes (`x`, `circle-x`, `diamond`, `triangle`,
 *    `inverted triangle`), nuances (ghost, accent, flam, trémolo, soufflet, tuplet), symboles `%` & `//`
 *    remplaçant visuellement les notes en `'condensed'` (avec repli `// -> %` sur saut de système)
 *    vs notes explicites en `'unfolded'`, reprises `×N`, Voltas, Signes du Mestre uniques et Bula filtrée.
 * 3. Alignement vertical synchrone (`|x_vocal - x_perc| < 0.02` pour un même tick) & pagination A4 multi-pages.
 * 4. Droits `scoreCreatorAccessHelper` (élèves ouverts aux filtres/options, `tab_4e` réservé `creatorMode = true`).
 * 5. Zéro couleur hex en dur dans les composants UI, pureté 0 React/DOM dans `src/utils/score-svg/`,
 *    parité 1:1 `fr.js` / `pt.js` et respect strict des plafonds de lignes utiles.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import { buildUnifiedScoreIR } from '../src/utils/score-engine/unifiedScoreModelBuilder.js';
import {
  renderUnifiedScoreSvgPages,
  renderUnifiedScoreHtmlDocument,
} from '../src/utils/score-svg/unifiedScoreSvgRenderer.js';
import { renderMeasureFiguresDetailed } from '../src/utils/vocal-score/twoStaffSvgPrimitives.js';
import { resolveScoreModalDisplayState } from '../src/utils/vocal-score/scoreCreatorAccessHelper.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const mkVStep = (i, midi, syl = '', extra = {}) => ({
  stepIndex: i,
  active: true,
  isTie: false,
  midiNumber: midi,
  note: 'D4',
  syllable: syl,
  ...extra,
});
const mkVRest = (i) => ({ stepIndex: i, active: false, isTie: false, midiNumber: 0, note: '', syllable: '' });

function assertCleanSvgPages(svgPages, label) {
  assert.ok(Array.isArray(svgPages) && svgPages.length >= 1, `${label}: au moins 1 page SVG attendue`);
  for (let i = 0; i < svgPages.length; i++) {
    const svg = svgPages[i];
    assert.ok(svg.includes('<svg ') && svg.includes('viewBox="0 0 794 1123"'), `${label} P${i + 1}: viewBox A4 manquant`);
    assert.equal(/\bNaN\b|\bundefined\b/.test(svg), false, `${label} P${i + 1}: NaN ou undefined détecté dans le SVG`);
  }
}

console.log('🧪 Démarrage des tests Lot 3 : Graveur SVG A4, Bula Graphique & Configurateur UI Cordel...');

// =========================================================================
// 1. LES 3 SCÉNARIOS SVG A4 + GLYPHES + PORTÉES 1L/5L + BULA FILTRÉE
// =========================================================================
const vocalPack = {
  title: 'Toada Grande',
  bpm: 108,
  timeSignature: '4/4',
  troupeKey: 'Ré Mineur',
  referencePitchHz: 432,
  patterns: [
    {
      id: 'vp_main',
      role: 'puxador',
      measuresCount: 2,
      hasAnacrusis: false,
      stepsInTroupeKey: true,
      mainSteps: Array.from({ length: 32 }, (_, i) => {
        if (i === 0) return mkVStep(0, 62, 'Ma-');
        if (i === 8) return mkVStep(8, 64, 'ra-');
        if (i === 16) return mkVStep(16, 65, 'ca-');
        if (i === 24) return mkVStep(24, 67, 'tu');
        return mkVRest(i);
      }),
      lyrics: 'Maracatu',
    },
    {
      id: 'vc_main',
      role: 'coro',
      measuresCount: 2,
      hasAnacrusis: false,
      stepsInTroupeKey: true,
      mainSteps: Array.from({ length: 32 }, (_, i) =>
        i === 0 ? mkVStep(0, 62, 'O-') : i === 16 ? mkVStep(16, 62, 'lá') : mkVRest(i)
      ),
      lyrics: 'Olá',
    },
  ],
  slots: [
    { slotId: 's1', puxadorPatternId: 'vp_main', coroPatternId: null, advanceMeasures: 2 },
    { slotId: 's2', puxadorPatternId: null, coroPatternId: 'vc_main', advanceMeasures: 2 },
  ],
};

const richPercPreset = {
  version: 3,
  bpm: 108,
  timeSig: '4/4',
  totalMeasures: 4,
  alfaiaEquipment: { marcante: 'bacalhau' },
  songSections: [{ name: 'Baque', startMeasure: 0, endMeasure: 3, level: 0 }],
  measureSignals: ['sig_breque', null, null, null],
  mestreSignals: [{ id: 'sig_breque', name: 'Breque', description: 'Arrêt collectif' }],
  measureBpms: { 2: 118 },
  tracks: [
    {
      id: 't_marc',
      instrumentIdx: 0,
      patterns: [
        {
          id: 'pm',
          steps: 16,
          activeSteps: ['D', 0, 'I', 0, 'E', 0, 'A', 0, 'X', 0, 'C', 0, 'B', 0, 'b', 0],
          volumes: [95, 0, 80, 0, 75, 0, 75, 0, 70, 0, 70, 0, 70, 0, 75, 0],
          measureAssignments: { 0: true, 1: true, 2: true, 3: true },
        },
      ],
    },
    {
      id: 't_caixa',
      instrumentIdx: 3,
      patterns: [
        {
          id: 'pc',
          steps: 16,
          activeSteps: ['D', 'e', 'd', 'e', 'F', 0, 'A', 0, 'R', 0, 0, 0, 'E', 0, 0, 0],
          beatResolutions: [4, 4, 3, 4],
          measureAssignments: { 0: true, 1: true, 2: true, 3: true },
        },
      ],
    },
    {
      id: 't_agbe',
      instrumentIdx: 6,
      patterns: [
        {
          id: 'pa',
          steps: 16,
          activeSteps: ['E', 'e', 'D', 'd', 'S', 0, 'V', 0, 'E', 0, 'D', 0, 'S', 0, 'V', 0],
          measureAssignments: { 0: true, 1: true, 2: true, 3: true },
        },
      ],
    },
    {
      id: 't_meiao',
      instrumentIdx: 1,
      patterns: [
        {
          id: 'pme',
          steps: 16,
          activeSteps: ['D', 0, 'E', 0, 'd', 0, 'e', 0, 'D', 0, 0, 0, 'E', 0, 0, 0],
          measureAssignments: { 0: true, 1: true, 2: true, 3: true },
        },
      ],
    },
    {
      id: 't_tarol',
      instrumentIdx: 4,
      patterns: [
        {
          id: 'ptar',
          steps: 16,
          activeSteps: ['D', 'e', 'd', 'e', 'A', 0, 'X', 0, 'C', 0, 0, 0, 'E', 0, 0, 0],
          measureAssignments: { 0: true, 1: true, 2: true, 3: true },
        },
      ],
    },
    {
      id: 't_mineiro',
      instrumentIdx: 7,
      patterns: [
        {
          id: 'pmin',
          steps: 16,
          activeSteps: ['P', 0, 'p', 0, 'T', 0, 't', 0, 'L', 0, 0, 0, 0, 0, 0, 0],
          measureAssignments: { 0: true, 1: true, 2: true, 3: true },
        },
      ],
    },
    {
      id: 't_timbal',
      instrumentIdx: 8,
      patterns: [
        {
          id: 'pt',
          steps: 16,
          activeSteps: ['G', 'd', 'P', 'a', 'F', 0, 'S', 't', 'V', 0, 'C', 0, 'B', 0, 0, 0],
          measureAssignments: { 0: true, 1: true, 2: true, 3: true },
        },
      ],
    },
  ],
};

{
  // 1a. Chant + Percussions (tous pupitres)
  const irAll = buildUnifiedScoreIR({
    vocalPack,
    presetDoc: richPercPreset,
    options: {
      selectedPupitres: ['vocal', 't_marc', 't_meiao', 't_caixa', 't_tarol', 't_agbe', 't_mineiro', 't_timbal'],
      repeatMode: 'unfolded',
      lang: 'fr',
    },
  });
  const resAll = renderUnifiedScoreSvgPages(irAll, { showBula: true, lang: 'fr' });
  assertCleanSvgPages(resAll.svgPages, 'Chant+Percussions');
  const fullSvg = resAll.svgPages.join('\n');

  assert.ok(fullSvg.includes('data-staff-lines="1"'), 'Portées 1 ligne attendues');
  assert.ok(fullSvg.includes('data-staff-lines="5"'), 'Portée 5 lignes Timbal attendue');
  for (const nh of ['normal', 'x', 'circle-x', 'slash', 'slashed', 'diamond', 'triangle', 'inverted triangle', 'tri-left', 'tri-right']) {
    assert.ok(fullSvg.includes(`data-notehead="${nh}"`), `Glyphe tête de note manquant: ${nh}`);
  }
  assert.ok(fullSvg.includes('data-notehead="tri-left" data-filled="true"') && fullSvg.includes('data-notehead="tri-left" data-filled="false"'));
  assert.ok(fullSvg.includes('data-notehead="tri-right" data-filled="true"') && fullSvg.includes('data-notehead="tri-right" data-filled="false"'));
  assert.ok(fullSvg.includes('data-ghost="true"'), 'Ghost note • manquante');
  assert.equal(/<g data-tick-div="[^"]+">[^<]*<g data-ghost="true">[\s\S]*?<path/.test(fullSvg), false, 'Zéro parenthèse sur ghost notes');
  assert.ok(fullSvg.includes('data-accent="true"'), 'Accent > manquant');
  assert.ok(fullSvg.includes('data-grace-flam="true"'), 'Flam grace slash manquant');
  assert.ok(fullSvg.includes('data-tremolo="3"'), 'Trémolo /// manquant');
  assert.ok(fullSvg.includes('data-tuplet="3"'), 'Crochet tuplet 3 manquant');
  assert.ok(fullSvg.includes('data-hand-symbol="square"') && fullSvg.includes('data-hand-symbol="dot"'), 'Symboles □/• Timbal manquants');
  assert.equal(fullSvg.includes('data-hand-label='), false, 'Les anciennes lettres D/E Timbal ne doivent plus être rendues');
  assert.ok(fullSvg.includes('Bacalhau'), 'Équipement Alfaia Bacalhau attendu sur M1');

  // Directions de haut de système non dupliquées par piste
  const signalHits = (fullSvg.match(/data-mestre-signal="Breque"/g) || []).length;
  assert.equal(signalHits, 1, 'Le Signe du Mestre ne doit apparaître qu’une seule fois en haut du système');
  assert.ok(fullSvg.includes('data-section="Baque"'), 'Cartouche section Baque attendu');
  assert.ok(fullSvg.includes('data-bpm-change="118"'), 'Changement de BPM 118 attendu');

  // Bula filtrée & dédoublonnée (Caixa / Tarol + Alfaias regroupés, légende □/• Timbal)
  assert.ok(fullSvg.includes('data-bula-legend="true"'), 'Cartouche Bula attendu');
  assert.ok(fullSvg.includes('data-bula-part="caixa_tarol"'), 'Caixa + Tarol doivent être fusionnés dans la Bula');
  assert.ok(fullSvg.includes('data-bula-part="alfaias"'), 'Marcante + Meião doivent être fusionnés dans la Bula');
  assert.ok(fullSvg.includes('data-bula-hand-legend="true"') && fullSvg.includes('□ = Main droite'), 'Légende □/• Timbal attendue dans la Bula');
  assert.ok(fullSvg.includes('data-bula-part="agbe"'));
  assert.ok(fullSvg.includes('data-bula-part="timbal"'));

  const resFiltered = renderUnifiedScoreHtmlDocument(
    { vocalPack, presetDoc: richPercPreset },
    { selectedPupitres: ['vocal', 't_agbe'], showBula: true, lang: 'fr' }
  );
  const svgFiltered = resFiltered.svgPages.join('\n');
  assert.ok(svgFiltered.includes('data-bula-part="agbe"'));
  assert.equal(svgFiltered.includes('data-bula-part="timbal"'), false, 'Bula doit exclure les pupitres décochés');

  const resNoBula = renderUnifiedScoreSvgPages(irAll, { showBula: false, lang: 'fr' });
  assert.equal(resNoBula.svgPages.join('\n').includes('data-bula-legend="true"'), false, 'showBula:false doit masquer la Bula');

  // 1b. Percussions seules (instrumental)
  const resInst = renderUnifiedScoreHtmlDocument({ presetDoc: richPercPreset, title: 'Baque Instrumental' }, { repeatMode: 'condensed' });
  assertCleanSvgPages(resInst.svgPages, 'Percussions seules');
  assert.equal(resInst.svgPages.join('\n').includes('data-vocal-group="true"'), false);

  // 1c. Chant seul
  const resVocal = renderUnifiedScoreHtmlDocument({ vocalPack, title: 'Toada Pure' });
  assertCleanSvgPages(resVocal.svgPages, 'Chant seul');
  assert.equal(resVocal.svgPages.join('\n').includes('data-bula-legend="true"'), false);
  // 1d. Parallélisme géométrique strict des ligatures vocales (croche + 2 doubles sur hauteurs distinctes)
  const vocalBeamFigs = [
    { isRest: false, divisions12: 6, figureType: 'eighth', beamGroupId: 0, pitch: { staffPosFromBottomLine: 0 }, lyricText: 'Ma-' },
    { isRest: false, divisions12: 3, figureType: '16th', beamGroupId: 0, pitch: { staffPosFromBottomLine: 6 }, lyricText: 'ra-' },
    { isRest: false, divisions12: 3, figureType: '16th', beamGroupId: 0, pitch: { staffPosFromBottomLine: 2 }, lyricText: 'ca' },
    { isRest: true, divisions12: 36, figureType: 'half', dotted: true, beamGroupId: null },
  ];
  const vocalBeamSvg = renderMeasureFiguresDetailed(vocalBeamFigs, 100, 220, 60, 6.5, 48).svg;
  const b1 = vocalBeamSvg.match(/<line data-vocal-beam="1" x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"/);
  const b2 = vocalBeamSvg.match(/<line data-vocal-beam="2" x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"/);
  assert.ok(b1 && b2, 'Ligatures principale (1) et secondaire (2) vocales attendues');
  const slope1 = (Number(b1[4]) - Number(b1[2])) / (Number(b1[3]) - Number(b1[1]));
  const slope2 = (Number(b2[4]) - Number(b2[2])) / (Number(b2[3]) - Number(b2[1]));
  assert.ok(Math.abs(slope1 - slope2) < 0.002, `Pente secondaire non parallèle: ${slope1} vs ${slope2}`);
  const stems = [...vocalBeamSvg.matchAll(/<line data-vocal-stem="true" x1="([^"]+)" y1="[^"]+" x2="[^"]+" y2="([^"]+)"/g)];
  assert.equal(stems.length, 3, 'Les 3 hampes du groupe doivent être tracées');
  for (const [, sx, sy2] of stems) {
    const expectedY = Number(b1[2]) + ((Number(sx) - Number(b1[1])) / (Number(b1[3]) - Number(b1[1]))) * (Number(b1[4]) - Number(b1[2]));
    assert.ok(Math.abs(Number(sy2) - expectedY) < 0.05, `Hampe non alignée sur yPrimary(x): ${sy2} vs ${expectedY}`);
  }
  console.log('  ✅ [1/5] 3 scénarios SVG A4, nouveaux glyphes, parallélisme doubles-croches vocales & Bula dédoublonnée validés.');
}

// =========================================================================
// 2. SYMBOLES % / // EN CONDENSÉ, REPLI SAUT DE SYSTÈME, REPRISES ×N & VOLTAS
// =========================================================================
{
  const patA = ['D', 0, 0, 0, 'E', 0, 0, 0, 'D', 0, 0, 0, 'E', 0, 0, 0];
  const patB = ['D', 0, 'E', 0, 'D', 0, 'E', 0, 'D', 0, 0, 0, 'A', 0, 0, 0];
  const patC = ['I', 0, 0, 0, 'I', 0, 0, 0, 'D', 0, 0, 0, 'D', 0, 0, 0];

  // 2a. 1-bar `%` : en mode condensed, M2..M4 ne contiennent aucune tête de note mais un symbole `%`
  const preset1Bar = {
    version: 3,
    bpm: 100,
    timeSig: '4/4',
    totalMeasures: 4,
    tracks: [
      {
        id: 't1',
        instrumentIdx: 0,
        patterns: [{ id: 'pA', steps: 16, activeSteps: patA, measureAssignments: { 0: true, 1: true, 2: true, 3: true } }],
      },
    ],
  };
  const svg1Cond = renderUnifiedScoreHtmlDocument({ presetDoc: preset1Bar }, { repeatMode: 'condensed', showBula: false }).svgPages.join('\n');
  const m1Block = svg1Cond.match(/<g data-part-id="P1" data-measure-idx="1">([\s\S]*?)<\/g>(?=<g data-part-id="P1" data-measure-idx="2">)/)?.[1] || '';
  assert.ok(m1Block.includes('data-measure-repeat="1"'), 'M2 doit afficher le symbole %');
  assert.equal(m1Block.includes('data-notehead='), false, 'En mode condensed, M2 répétée ne doit dessiner aucune tête de note');

  const svg1Unf = renderUnifiedScoreHtmlDocument({ presetDoc: preset1Bar }, { repeatMode: 'unfolded', showBula: false }).svgPages.join('\n');
  assert.equal(svg1Unf.includes('data-measure-repeat='), false, 'Mode unfolded interdit % et //');
  assert.ok((svg1Unf.match(/data-notehead="normal"/g) || []).length >= 16, 'Mode unfolded doit dessiner toutes les notes');

  // 2b. 2-bar `//` sur [A, B, A, B] : sur 4 mesures/système -> `//` ; si forcé coupé à 3 mesures/système -> repli `%`
  const preset2Bar = {
    version: 3,
    bpm: 100,
    timeSig: '4/4',
    totalMeasures: 4,
    tracks: [
      {
        id: 't2',
        instrumentIdx: 3,
        patterns: [
          { id: 'pA', steps: 16, activeSteps: patA, measureAssignments: { 0: true, 2: true } },
          { id: 'pB', steps: 16, activeSteps: patB, measureAssignments: { 1: true, 3: true } },
        ],
      },
    ],
  };
  const svg2SameLine = renderUnifiedScoreHtmlDocument({ presetDoc: preset2Bar }, { repeatMode: 'condensed', measuresPerSystem: 4, showBula: false }).svgPages.join('\n');
  assert.ok(svg2SameLine.includes('data-measure-repeat="2"'), 'Une paire // contiguë doit afficher // à cheval');
  const m3Blank = svg2SameLine.match(/<g data-part-id="P1" data-measure-idx="3">([\s\S]*?)<\/g>/)?.[1] || '';
  assert.equal(m3Blank.includes('data-notehead='), false, 'La 2e mesure de // doit rester vide');

  const svg2SplitLine = renderUnifiedScoreHtmlDocument(
    { presetDoc: preset2Bar },
    { repeatMode: 'condensed', measuresPerSystem: 3, allowRepeatSplit: true, showBula: false }
  ).svgPages.join('\n');
  assert.equal(svg2SplitLine.includes('data-measure-repeat="2"'), false, 'Une paire // coupée entre 2 systèmes ne doit jamais laisser de // orphelin');
  assert.ok((svg2SplitLine.match(/data-measure-repeat="1"/g) || []).length === 2, 'Les 2 moitiés coupées doivent se replier en %');

  // 2c. Reprises globales `×3` + Voltas `1.` / `2.`
  const preset4x3 = {
    version: 3,
    bpm: 112,
    timeSig: '4/4',
    totalMeasures: 12,
    tracks: [
      {
        id: 'tg',
        instrumentIdx: 0,
        patterns: [
          { id: 'pA', steps: 16, activeSteps: patA, measureAssignments: { 0: true, 4: true, 8: true } },
          { id: 'pB', steps: 16, activeSteps: patB, measureAssignments: { 1: true, 5: true, 9: true } },
          { id: 'pC', steps: 16, activeSteps: patC, measureAssignments: { 2: true, 6: true, 10: true } },
          { id: 'pD', steps: 16, activeSteps: ['X', 0, 0, 0, 'C', 0, 0, 0, 'D', 0, 0, 0, 'E', 0, 0, 0], measureAssignments: { 3: true, 7: true, 11: true } },
        ],
      },
    ],
  };
  const svgRepeat = renderUnifiedScoreHtmlDocument({ presetDoc: preset4x3 }, { repeatMode: 'condensed', showBula: false }).svgPages.join('\n');
  assert.ok(svgRepeat.includes('data-repeat-bar="forward"') && svgRepeat.includes('data-repeat-times="3"'));

  const presetVolta = {
    version: 3,
    bpm: 104,
    timeSig: '4/4',
    totalMeasures: 4,
    tracks: [
      {
        id: 'tv',
        instrumentIdx: 0,
        patterns: [
          { id: 'pA', steps: 16, activeSteps: patA, measureAssignments: { 0: true, 2: true } },
          { id: 'pB', steps: 16, activeSteps: patB, measureAssignments: { 1: true } },
          { id: 'pC', steps: 16, activeSteps: patC, measureAssignments: { 3: true } },
        ],
      },
    ],
  };
  const svgVolta = renderUnifiedScoreHtmlDocument({ presetDoc: presetVolta }, { repeatMode: 'condensed', showBula: false }).svgPages.join('\n');
  assert.ok(svgVolta.includes('data-volta="1"') && svgVolta.includes('data-volta="2"'));
  console.log('  ✅ [2/5] Symboles % / //, repli saut de système, mode unfolded, reprises ×3 et Voltas validés.');
}

// =========================================================================
// 3. ALIGNEMENT VERTICAL SYNCHRONE (VOCAL ↔ PERC) & PAGINATION A4 MULTI-PAGES
// =========================================================================
{
  const syncRes = renderUnifiedScoreHtmlDocument(
    { vocalPack, presetDoc: richPercPreset },
    { selectedPupitres: ['vocal', 't_marc'], repeatMode: 'unfolded', showBula: false }
  );
  const svg = syncRes.svgPages[0];
  const vStart = svg.indexOf('<g data-vocal-part="puxador" data-measure-idx="0">');
  const vEnd = svg.indexOf('<g data-vocal-part="coro" data-measure-idx="0">');
  const vocalM0 = vStart >= 0 && vEnd > vStart ? svg.slice(vStart, vEnd) : '';
  const pStart = svg.indexOf('<g data-part-id="P3" data-measure-idx="0">');
  const pEnd = svg.indexOf('<g data-part-id="P3" data-measure-idx="1">');
  const percM0 = pStart >= 0 && pEnd > pStart ? svg.slice(pStart, pEnd) : '';
  const vocalCxs = [...vocalM0.matchAll(/<ellipse[^>]*\bcx="([^"]+)"/g)].map((m) => Number(m[1]));
  const percT0 = Number(percM0.match(/data-tick-div="0" data-note-x="([^"]+)"/)?.[1]);
  const percT288 = Number(percM0.match(/data-tick-div="288" data-note-x="([^"]+)"/)?.[1]);
  assert.ok(vocalCxs.length >= 2 && Number.isFinite(percT0) && Number.isFinite(percT288));
  assert.ok(Math.abs(vocalCxs[0] - percT0) < 0.05, `Alignement tick 0 rompu: vocal=${vocalCxs[0]}, perc=${percT0}`);
  assert.ok(Math.abs(vocalCxs[1] - percT288) < 0.05, `Alignement tick 288 rompu: vocal=${vocalCxs[1]}, perc=${percT288}`);

  // Pagination multi-pages (10 mesures Chant + 3 percussions -> >= 2 pages, aucun système coupé)
  const longVocal = {
    ...vocalPack,
    patterns: [
      {
        ...vocalPack.patterns[0],
        measuresCount: 10,
        mainSteps: Array.from({ length: 160 }, (_, i) => (i % 16 === 0 ? mkVStep(i, 62, 'Baque') : mkVRest(i))),
      },
    ],
    slots: [{ slotId: 'sl', puxadorPatternId: 'vp_main', coroPatternId: null, advanceMeasures: 10 }],
  };
  const longRes = renderUnifiedScoreHtmlDocument(
    { vocalPack: longVocal, presetDoc: richPercPreset },
    { selectedPupitres: ['vocal', 't_marc', 't_caixa', 't_timbal'], showBula: true, repeatMode: 'unfolded' }
  );
  assert.ok(longRes.svgPages.length >= 2, `Pagination multi-pages attendue (trouvé ${longRes.svgPages.length})`);
  assertCleanSvgPages(longRes.svgPages, 'Pagination multi-pages');
  const renderedMeasures = [...longRes.svgPages.join('\n').matchAll(/data-part-id="P3" data-measure-idx="(\d+)"/g)].map((m) => Number(m[1]));
  assert.equal(renderedMeasures.length, 10, 'Toutes les 10 mesures doivent être rendues sans perte ni doublon');
  console.log('  ✅ [3/5] Alignement vertical synchrone vocal/percussion & pagination A4 multi-pages validés.');
}

// =========================================================================
// 4. DROITS ÉLÈVE VS MESTRE (`scoreCreatorAccessHelper`)
// =========================================================================
{
  const stu = resolveScoreModalDisplayState({ creatorMode: false, viewMode: 'tab_4e', clefMode: 'treble_8vb', hasVocal: true });
  assert.equal(stu.showPupitreSelector, true);
  assert.equal(stu.showRepeatModeToggle, true);
  assert.equal(stu.showBulaToggle, true);
  assert.equal(stu.showAlfaiaUnisonToggle, true);
  assert.equal(stu.showLeftHandedToggle, true);
  assert.equal(stu.canPrint, true);
  assert.equal(stu.canExportMusicXml, true);
  assert.equal(stu.effectiveViewMode, 'two_staves');
  assert.equal(stu.showModeSwitcher, false);
  assert.equal(stu.showNotationSelector, false);

  const adm = resolveScoreModalDisplayState({ creatorMode: true, viewMode: 'tab_4e', clefMode: 'treble', hasVocal: true });
  assert.equal(adm.effectiveViewMode, 'tab_4e');
  assert.equal(adm.showModeSwitcher, true);
  assert.equal(adm.showNotationSelector, true);

  const admInst = resolveScoreModalDisplayState({ creatorMode: true, viewMode: 'tab_4e', clefMode: 'treble', hasVocal: false });
  assert.equal(admInst.effectiveViewMode, 'two_staves');
  assert.equal(admInst.showModeSwitcher, false);
  console.log('  ✅ [4/5] Droits élève ouverts (filtres/Bula/Condensé/Export) + Tab 4E réservée créateur validés.');
}

// =========================================================================
// 5. ZÉRO HEX EN DUR UI, PURETÉ 0 REACT/DOM, PARITÉ I18N & PLAFONDS LIGNES UTILES
// =========================================================================
{
  const hexRe = /#[0-9a-fA-F]{3,8}\b/;
  const uiFiles = [
    'src/components/repertoire/ToadaScoreSheetModal.jsx',
    'src/components/repertoire/ToadaScoreSheetActions.jsx',
    'src/components/repertoire/score/ScorePupitreSelector.jsx',
    'src/components/repertoire/score/ScoreSheetToolbar.jsx',
    'src/components/repertoire/score/ScoreModalConfigPanel.jsx',
  ];
  for (const rel of uiFiles) {
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.equal(hexRe.test(src), false, `Couleur hexadécimale en dur interdite dans ${rel}`);
  }

  for (const file of fs.readdirSync(path.resolve('src/utils/score-svg'))) {
    const rel = `src/utils/score-svg/${file}`;
    const src = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.equal(/from ['"]react['"]|from ['"]firebase|\bdocument\.|\bwindow\./.test(src), false, `Dépendance React/DOM interdite dans ${rel}`);
    const useful = countUsefulLines(src);
    assert.ok(useful <= 140, `${rel} dépasse 140 L utiles (${useful})`);
  }

  const ceilingChecks = [
    ['src/components/repertoire/score/ScorePupitreSelector.jsx', 135],
    ['src/components/repertoire/score/ScoreSheetToolbar.jsx', 135],
    ['src/components/repertoire/score/ScoreModalConfigPanel.jsx', 135],
    ['src/components/repertoire/ToadaScoreSheetModal.jsx', 129],
    ['src/components/repertoire/ToadaScoreSheetActions.jsx', 150],
    ['src/hooks/useUnifiedScoreFilters.js', 89],
    ['src/hooks/useUnifiedScoreSheet.js', 150],
    ['src/utils/vocal-score/scoreCreatorAccessHelper.js', 150],
  ];
  for (const [rel, max] of ceilingChecks) {
    const useful = countUsefulLines(fs.readFileSync(path.resolve(rel), 'utf8'));
    assert.ok(useful <= max, `${rel} dépasse ${max} L utiles (${useful})`);
  }

  const collectKeys = (obj, prefix = '') =>
    Object.entries(obj).flatMap(([k, v]) =>
      v && typeof v === 'object' && !Array.isArray(v) ? collectKeys(v, `${prefix}${k}.`) : [`${prefix}${k}`]
    );
  assert.deepEqual(collectKeys(fr).sort(), collectKeys(pt).sort(), 'Parité 1:1 FR/PT violée');
  console.log('  ✅ [5/5] Zéro hex en dur UI, pureté SVG, parité FR/PT et plafonds de lignes utiles validés.');
}

console.log('🏆 SUCCÈS TOTAL : Suite Lot 3 (Graveur SVG A4 + Bula + Configurateur UI Cordel) 100% validée !');
