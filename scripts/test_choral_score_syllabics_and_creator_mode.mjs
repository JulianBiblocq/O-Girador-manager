/**
 * Suite de tests unitaires — Partition 2 Portées Chorale (Organizador) :
 * 1. Typage syllabique choral exact sur "De Norte a Sul" (17 syllabes + élision Trazendo'o + nettoyage HTML/[1]).
 * 2. Repli tirets papier (MAR-) & enrichissement à la volée d'un pack /toada_packs existant depuis toadaDoc.
 * 3. Mise en page A4 Portrait à 2 mesures/système (MEASURES_PER_SYSTEM === 2), pondération [36%..64%],
 *    tirets SVG (intra-ligne, inter-mesure, fin de ligne) et garde anti-collision (gro/vem, do'o/ba).
 * 4. Parité MusicXML 4.0 (<syllabic>, <extend/> sur mélisme, <print new-system="yes"/> toutes les 2 mesures).
 * 5. Isolation stricte creatorMode === false (Élève/Membre) vs creatorMode === true (Mestre/Admin/Pédagogie).
 */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  classifyChoralSyllables,
  cleanReferenceLyricsText,
} from '../src/utils/vocal-score/choralSyllabicHelper.js';
import { enrichPackWithToadaDocLyrics } from '../src/utils/vocal-score/toadaLyricsRefResolver.js';
import {
  MEASURES_PER_SYSTEM,
  MIN_WORD_GAP,
  computeSystemMeasureWidths,
  estimateLyricTextWidth,
} from '../src/utils/vocal-score/twoStaffLayoutHelper.js';
import { renderTwoStaffScoreSvgPages } from '../src/utils/vocal-score/twoStaffSvgRenderer.js';
import { exportTwoStaffMusicXml } from '../src/utils/vocal-score/musicXmlTwoStaffExporter.js';
import {
  hasScoreCreatorRights,
  resolveScoreCreatorMode,
  resolveScoreModalDisplayState,
} from '../src/utils/vocal-score/scoreCreatorAccessHelper.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const DE_NORTE_SYLLABLES = [
  'Ne', 'gro', 'vem', 'de', 'Lu', 'an', 'da',
  'tra', 'zen', "do'o", 'ba', 'que', 'vi', 'ra', 'do', 'Na', 'ção',
];
const DE_NORTE_REF = "Negro vem de Luanda Trazendo'o baque virado Nação";
const EXPECTED_SYLLABIC = [
  'begin', 'end', 'single', 'single', 'begin', 'middle', 'end',
  'begin', 'middle', 'end', 'begin', 'end', 'begin', 'middle', 'end', 'begin', 'end',
];

function makeStep(stepIndex, midiNumber, syllable, extra = {}) {
  return { stepIndex, active: midiNumber > 0 || Boolean(syllable), midiNumber, syllable, note: midiNumber > 0 ? 'D4' : '', ...extra };
}

function buildDeNorteTwoStaffPack({ omitPatternLyrics = false } = {}) {
  // Sys 1 (Ana | M1): Ne - | gro vem de Lu - (fin de ligne)
  // Sys 2 (M2  | M3): an - da tra - zen - do'o ba - que vi - | ra - do Na - ção _
  // Sys 3 (M4):       Coro Axé
  const anaSteps = Array.from({ length: 16 }, (_, s) => (s === 12 ? makeStep(12, 62, 'Ne') : { stepIndex: s, active: false, midiNumber: 0 }));
  const m1Map = { 0: 'gro', 2: 'vem', 6: 'de', 12: 'Lu' };
  const m2Map = { 0: 'an', 2: 'da', 4: 'tra', 6: 'zen', 8: "do'o", 10: 'ba', 12: 'que', 14: 'vi' };
  const m3Map = { 0: 'ra', 2: 'do', 4: 'Na', 6: 'ção' };
  const mainSteps = Array.from({ length: 48 }, (_, s) => {
    if (s < 16 && m1Map[s]) return makeStep(s, 62, m1Map[s]);
    if (s >= 16 && s < 32 && m2Map[s - 16]) return makeStep(s, 64, m2Map[s - 16]);
    if (s >= 32 && s < 48 && m3Map[s - 32]) return makeStep(s, 65, m3Map[s - 32]);
    if (s === 40) return makeStep(s, 67, '_', { isMelisma: true });
    return { stepIndex: s, active: false, midiNumber: 0 };
  });
  const m4Steps = Array.from({ length: 16 }, (_, s) => (s === 0 ? makeStep(0, 62, 'Axé') : { stepIndex: s, active: false, midiNumber: 0 }));

  const pat1 = {
    id: 'pat_dns_1',
    role: 'puxador',
    measuresCount: 3,
    hasAnacrusis: true,
    stepsInTroupeKey: true,
    anacrusisSteps: anaSteps,
    mainSteps,
    ...(omitPatternLyrics ? {} : { lyrics: DE_NORTE_REF }),
  };
  const pat2 = {
    id: 'pat_dns_2',
    role: 'coro',
    measuresCount: 1,
    hasAnacrusis: false,
    stepsInTroupeKey: true,
    anacrusisSteps: [],
    mainSteps: m4Steps,
    lyrics: 'Axé',
  };
  return {
    id: 'pack_de_norte_a_sul',
    title: 'De Norte a Sul',
    bpm: 92,
    timeSignature: '4/4',
    troupeKey: 'Ré Mineur',
    patterns: [pat1, pat2],
    slots: [
      { slotId: 'slot-1', puxadorPatternId: pat1.id, coroPatternId: null, advanceMeasures: 3 },
      { slotId: 'slot-2', puxadorPatternId: null, coroPatternId: pat2.id, advanceMeasures: 1 },
    ],
  };
}

function parsePlacedLyricsFromSvg(svgStr) {
  const re = /<text x="([^"]+)" y="([^"]+)"[^>]*font-size="([^"]+)"[^>]*data-syllabic="([^"]+)"[^>]*>([^<]+)<\/text>/g;
  const items = [];
  let m;
  while ((m = re.exec(svgStr)) !== null) {
    items.push({ x: parseFloat(m[1]), y: parseFloat(m[2]), fontSize: parseFloat(m[3]), syllabic: m[4], text: m[5] });
  }
  return items;
}

function parseHyphensFromSvg(svgStr) {
  const re = /<text x="([^"]+)" y="([^"]+)"[^>]*data-choral-hyphen="([^"]+)"[^>]*>-<\/text>/g;
  const items = [];
  let m;
  while ((m = re.exec(svgStr)) !== null) {
    items.push({ x: parseFloat(m[1]), y: parseFloat(m[2]), kind: m[3] });
  }
  return items;
}

console.log('Test Partition 2 Portées Chorale (Organizador)...');

// 1. Typage syllabique choral exact sur "De Norte a Sul" + nettoyage HTML/[1] + élisions
assert.deepStrictEqual(
  classifyChoralSyllables(DE_NORTE_SYLLABLES, DE_NORTE_REF),
  EXPECTED_SYLLABIC,
  'Séquence syllabique De Norte a Sul non conforme'
);
assert.strictEqual(
  cleanReferenceLyricsText("*/*[4]<u>N</u>e[1]gro <strong>vem</strong> de Lu[M1•2]anda [3]Trazendo'o baque vi[4]rado Na[1]ção*"),
  DE_NORTE_REF,
  'cleanReferenceLyricsText doit nettoyer balises HTML, [1], [M1•2], * en préservant espaces et élision'
);
assert.deepStrictEqual(
  classifyChoralSyllables(["d'á", 'gua', "e'o"], "d'água e'o"),
  ['begin', 'end', 'single'],
  'Élisions intra-mot d\'água et e\'o'
);
assert.deepStrictEqual(
  classifyChoralSyllables(['MAR-', 'CA-', 'ÇÃO'], ''),
  ['begin', 'middle', 'end'],
  'Repli tirets papier explicites MAR- CA- ÇÃO'
);
console.log('  [OK] 1/5 Typage syllabique choral exact et repli papier validés.');

// 2. Enrichissement sans republication d'un pack /toada_packs existant depuis toadaDoc
const legacyPack = buildDeNorteTwoStaffPack({ omitPatternLyrics: true });
const enriched = enrichPackWithToadaDocLyrics(legacyPack, {
  parolesOriginales: "<p><strong><u>N</u>egro vem de Luanda</strong><br/><strong>Trazendo'o baque virado Nação</strong></p>",
});
assert.strictEqual(enriched.patterns[0].lyrics, DE_NORTE_REF, 'Le pack existant doit être enrichi depuis toadaDoc.parolesOriginales');
console.log('  [OK] 2/5 Enrichissement à la volée des packs existants validé.');

// 3. Mise en page 2 mesures/système, pondération [36%..64%], tirets SVG et anti-collision
assert.strictEqual(MEASURES_PER_SYSTEM, 2, 'MEASURES_PER_SYSTEM doit valoir 2');
const rendered = renderTwoStaffScoreSvgPages(enriched);
assert.strictEqual(rendered.measuresPerSystem, 2);
for (const sys of rendered.systems) {
  assert(sys.length <= 2, `Chaque système doit contenir <= 2 mesures (trouvé ${sys.length})`);
}
assert(rendered.systems.length >= 3, 'Ana + M1..M4 (5 mesures) doit produire 3 systèmes de <= 2 mesures');

const extremeWidths = computeSystemMeasureWidths([
  { meas: { beatsCount: 4, isPickup: false }, puxFigs: Array.from({ length: 16 }, () => ({ isRest: false, tieStop: false, lyricText: 'tra', syllabic: 'begin' })), corFigs: [] },
  { meas: { beatsCount: 4, isPickup: false }, puxFigs: [{ isRest: true, tieStop: false }], corFigs: [] },
], 680);
assert(extremeWidths[0] / 680 <= 0.6401 && extremeWidths[0] / 680 >= 0.3599, 'Largeur pondérée bornée à [36%, 64%]');
assert(extremeWidths[1] / 680 <= 0.6401 && extremeWidths[1] / 680 >= 0.3599, 'Largeur pondérée complémentaire bornée à [36%, 64%]');

const svg0 = rendered.svgPages[0];
const placed = parsePlacedLyricsFromSvg(svg0);
const hyphens = parseHyphensFromSvg(svg0);

// Vérifier tirets : Ne - | gro (barre Ana|M1), Lu - (fin de ligne 1 -> an sur ligne 2), vi - | ra (barre M2|M3), et 0 tiret gro/vem & do'o/ba
const byText = (txt) => placed.find((p) => p.text === txt);
const ne = byText('Ne'), gro = byText('gro'), vem = byText('vem'), lu = byText('Lu'), an = byText('an');
const doo = byText("do'o"), ba = byText('ba'), vi = byText('vi'), ra = byText('ra');
assert(ne && gro && vem && lu && an && doo && ba && vi && ra, 'Toutes les syllabes clés doivent être gravées dans le SVG');

const hasHyphenBetween = (a, b) =>
  hyphens.some((h) => Math.abs(h.y - a.y) < 1 && Math.abs(a.y - b.y) < 1 && h.x > a.x && h.x < b.x);
assert.strictEqual(hasHyphenBetween(ne, gro), true, 'Un tiret choral doit relier Ne et gro à travers la barre Ana|M1');
assert.strictEqual(hasHyphenBetween(vi, ra), true, 'Un tiret choral doit relier vi et ra à travers la barre M2|M3');
assert.strictEqual(hasHyphenBetween(gro, vem), false, 'Aucun tiret entre gro (end) et vem (single)');
assert.strictEqual(hasHyphenBetween(doo, ba), false, 'Aucun tiret entre do\'o (end) et ba (begin)');
assert(Math.abs(lu.y - an.y) > 50, 'Lu (fin de ligne 1) et an (début de ligne 2) doivent être sur deux systèmes distincts');
assert(hyphens.some((h) => h.kind === 'eol' && Math.abs(h.y - lu.y) < 1 && h.x > lu.x), 'Un tiret de fin de ligne doit suivre Lu avant le saut vers an');

const gapGroVem = (vem.x - estimateLyricTextWidth(vem.text, vem.fontSize) / 2) - (gro.x + estimateLyricTextWidth(gro.text, gro.fontSize) / 2);
const gapDooBa = (ba.x - estimateLyricTextWidth(ba.text, ba.fontSize) / 2) - (doo.x + estimateLyricTextWidth(doo.text, doo.fontSize) / 2);
assert(gapGroVem >= MIN_WORD_GAP - 0.5, `Écart inter-mots gro/vem trop faible (${gapGroVem.toFixed(1)}px)`);
assert(gapDooBa >= MIN_WORD_GAP - 0.5, `Écart inter-mots do'o/ba trop faible (${gapDooBa.toFixed(1)}px)`);
console.log('  [OK] 3/5 Mise en page 2 mesures/ligne, tirets SVG et anti-collision validés.');

// 4. Parité MusicXML 4.0 (<syllabic>, <extend/>, <print new-system="yes"/>)
const xml = exportTwoStaffMusicXml(enriched);
const p1Xml = xml.slice(xml.indexOf('<part id="P1">'), xml.indexOf('</part>'));
const xmlSyllabics = [...p1Xml.matchAll(/<lyric number="1"><syllabic>([^<]+)<\/syllabic><text>([^<]+)<\/text>/g)].map((m) => m[1]);
assert.deepStrictEqual(xmlSyllabics, EXPECTED_SYLLABIC, 'Les balises <syllabic> MusicXML doivent correspondre à la séquence exacte');
assert(p1Xml.includes('<extend/>'), 'Le mélisme doit émettre <extend/> dans MusicXML');
const newSystemCount = (p1Xml.match(/<print new-system="yes"\/>/g) || []).length;
assert.strictEqual(newSystemCount, 2, '5 mesures (Ana + M1..M4) doivent émettre 2 sauts <print new-system="yes"/> (toutes les 2 mesures)');
console.log('  [OK] 4/5 Parité MusicXML 4.0 (<syllabic>, <extend/>, <print new-system="yes"/>) validée.');

// 5. Isolation stricte creatorMode === false (Élève/Membre) vs creatorMode === true (Admin/Mestre/Pédagogie)
const simpleMember = { role: 'membre', tags: ['alfaia'] };
const mestreUser = { role: 'mestre', tags: ['mestre'] };
const pedagogyUser = { role: 'membre', tags: ['Pédagogie'] };
const simulatedMember = { role: 'membre', isSystemAdmin: true, isSimulated: true, tags: [] };

assert.strictEqual(hasScoreCreatorRights(simpleMember), false);
assert.strictEqual(hasScoreCreatorRights(mestreUser), true);
assert.strictEqual(hasScoreCreatorRights(pedagogyUser), true);
assert.strictEqual(hasScoreCreatorRights(simulatedMember), false, 'En simulateur de vue élève, isSystemAdmin doit être ignoré');

assert.strictEqual(resolveScoreCreatorMode({ isCreatorContext: false, profileData: mestreUser }), false, 'Mestre en Vue Membre -> creatorMode false');
assert.strictEqual(resolveScoreCreatorMode({ isCreatorContext: true, profileData: simpleMember }), false, 'Membre simple même si contexte créateur -> creatorMode false');
assert.strictEqual(resolveScoreCreatorMode({ isCreatorContext: true, profileData: mestreUser }), true, 'Mestre en vue Gestion -> creatorMode true');
assert.strictEqual(resolveScoreCreatorMode({ isCreatorContext: true, profileData: pedagogyUser }), true, 'Pédagogie en vue Gestion -> creatorMode true');

const studentState = resolveScoreModalDisplayState({ creatorMode: false, viewMode: 'tab_4e', clefMode: 'treble_8vb' });
assert.strictEqual(studentState.effectiveViewMode, 'two_staves', 'Élève verrouillé sur Partition 2 Portées');
assert.strictEqual(studentState.effectiveClefMode, 'auto', 'Élève verrouillé sur Clé Auto');
assert.strictEqual(studentState.showModeSwitcher, false);
assert.strictEqual(studentState.showClefSelector, false);
assert.strictEqual(studentState.showNotationSelector, false);
assert.strictEqual(studentState.titleKey, 'repertoire.scoreModalTitleStudent');

const adminState = resolveScoreModalDisplayState({ creatorMode: true, viewMode: 'tab_4e', clefMode: 'treble' });
assert.strictEqual(adminState.effectiveViewMode, 'tab_4e');
assert.strictEqual(adminState.showModeSwitcher, true);
assert.strictEqual(adminState.showNotationSelector, true);
assert.strictEqual(adminState.titleKey, 'repertoire.scoreModalTitle');

assert.strictEqual(fr.repertoire.scoreModalTitleStudent, 'Partition A4 —');
assert.strictEqual(pt.repertoire.scoreModalTitleStudent, 'Partitura A4 —');
assert(fr.repertoire.tooltipScoreSheetStudent && !fr.repertoire.tooltipScoreSheetStudent.includes('Tablature'));
assert(pt.repertoire.tooltipScoreSheetStudent && !pt.repertoire.tooltipScoreSheetStudent.includes('Tablatura'));

// Vérification statique de l'absence de fuite Tablature 4 Étages dans les vues Élève/Membre
const memberViewSrc = fs.readFileSync(path.resolve('src/components/member/MemberRepertoireView.jsx'), 'utf8');
const pupitrePanelSrc = fs.readFileSync(path.resolve('src/components/repertoire/RepertoirePupitrePanel.jsx'), 'utf8');
const supportsDrawerSrc = fs.readFileSync(path.resolve('src/components/repertoire/PupitreSupportsDrawer.jsx'), 'utf8');
const scoreMiniCardSrc = fs.readFileSync(path.resolve('src/components/repertoire/PupitreScoreMiniCard.jsx'), 'utf8');
const mediaModalsSrc = fs.readFileSync(path.resolve('src/components/member/MemberMediaModals.jsx'), 'utf8');
const lyricsModalSrc = fs.readFileSync(path.resolve('src/components/member/PieceLyricsModal.jsx'), 'utf8');

assert(
  memberViewSrc.includes('mode="member"') &&
  pupitrePanelSrc.includes('mode={mode}') &&
  supportsDrawerSrc.includes("const isMestre = mode === 'mestre'") &&
  supportsDrawerSrc.includes('isMestre={isMestre}') &&
  scoreMiniCardSrc.includes('resolveScoreCreatorMode') &&
  scoreMiniCardSrc.includes('creatorMode={resolvedCreatorMode}') &&
  !scoreMiniCardSrc.includes('canWrite: isMestre') &&
  !scoreMiniCardSrc.includes('creatorMode: isMestre'),
  'La chaîne MemberRepertoireView -> PupitreSupportsDrawer -> PupitreScoreMiniCard doit verrouiller creatorMode côté membre sans court-circuit canWrite/creatorMode'
);
assert.strictEqual(
  resolveScoreCreatorMode({ isCreatorContext: true, profileData: simulatedMember }),
  false,
  'Profil simulé en contexte Mestre (alignement PupitreScoreMiniCard / PieceLyricsModal) -> creatorMode false'
);
assert.strictEqual(
  resolveScoreCreatorMode({ isCreatorContext: true, profileData: null }),
  false,
  'Profil null en contexte Mestre -> creatorMode false'
);
assert(
  memberViewSrc.includes('<MemberMediaModals') &&
  mediaModalsSrc.includes('isCreatorContext={false}') &&
  lyricsModalSrc.includes('resolveScoreCreatorMode') &&
  lyricsModalSrc.includes('creatorMode={creatorMode}'),
  'La chaîne MemberMediaModals -> PieceLyricsModal -> RepertoireVocalActionsBar doit verrouiller creatorMode côté membre'
);

const accordionRowSrc = fs.readFileSync(path.resolve('src/components/pedagogy/AisancePieceAccordionRow.jsx'), 'utf8');
assert(accordionRowSrc.includes('creatorMode={false}'), 'AisancePieceAccordionRow.jsx doit verrouiller creatorMode={false}');

const modalSrc = fs.readFileSync(path.resolve('src/components/repertoire/ToadaScoreSheetModal.jsx'), 'utf8');
const configPanelSrc = fs.readFileSync(path.resolve('src/components/repertoire/score/ScoreModalConfigPanel.jsx'), 'utf8');
const toolbarSrc = fs.readFileSync(path.resolve('src/components/repertoire/score/ScoreSheetToolbar.jsx'), 'utf8');
assert(modalSrc.includes('displayState.showModeSwitcher'), 'ToadaScoreSheetModal doit conditionner le sélecteur sur displayState.showModeSwitcher');
assert(modalSrc.includes('displayState.showNotationSelector'), 'ToadaScoreSheetModal doit conditionner C D E / Do Ré Mi / Degrés sur displayState.showNotationSelector');
assert(
  configPanelSrc.includes('displayState={displayState}') &&
  toolbarSrc.includes('displayState.showModeSwitcher') &&
  toolbarSrc.includes('displayState.showNotationSelector'),
  'ScoreModalConfigPanel -> ScoreSheetToolbar doit relayer les garde-fous displayState'
);

const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
for (const rel of [
  'src/utils/vocal-score/choralSyllabicHelper.js',
  'src/utils/vocal-score/toadaLyricsRefResolver.js',
  'src/utils/vocal-score/twoStaffLayoutHelper.js',
  'src/utils/vocal-score/scoreCreatorAccessHelper.js',
]) {
  assert.strictEqual(emojiRe.test(fs.readFileSync(path.resolve(rel), 'utf8')), false, `Emoji interdit dans ${rel}`);
}
console.log('  [OK] 5/5 Isolation creatorMode (Élève vs Admin/Pédagogie) et parité FR/PT-BR validées.');
console.log('SUCCES : Tests Partition 2 Portées Chorale (Organizador) 100% valides.');
