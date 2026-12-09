/**
 * Suite de tests unitaires — Triolets dans la Tablature 4 Étages (Organizador) :
 * 1. Rendu rempli `Ana. • PUX` de "De Norte a Sul" (`Ne-gro` binaire `1|2|1` + `vem-de-Lu` triolet `1|1|1` sans `0` fantôme).
 * 2. Cas limites : silence initial triolet (`_ Trou - xe'a`), tenue interne (`2 | 1`) et soudures inter-temps (`1/1`, `4/3`).
 * 3. Gabarits vierges A4 (`CHANT-TAB-4E`, `CHANT-NOTES`, `CHANT-RYTHME`, `CHANT-GUIDE`) & décodeur optique `vocalTab4EDecoder.js`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  extractMeasureTabModel,
  renderFilledVocalTabPortraitHTML,
} from '../src/utils/vocal-score/filledVocalTabRenderer.js';
import {
  renderOrganizadorTab4EPageInner,
  decodeChantTab4EBlockForOrganizador,
} from '../src/utils/vocalSheetTab4ETemplate.js';
import { renderOrganizadorSingleVocalPageInner } from '../src/utils/vocalPaperSheetPrinter.js';
import { convertScannedVocalBatchToOrganizador } from '../src/utils/vocalPaperToOrganizadorConverter.js';

function mkSilent(stepIndex, extra = {}) {
  return { stepIndex, active: false, isTie: false, midiNumber: 0, note: '', syllable: '', ...extra };
}

function mkNote(stepIndex, midiNumber, note, syllable, extra = {}) {
  return { stepIndex, active: true, isTie: false, midiNumber, note, syllable, ...extra };
}

function extractRowCells(tableHtml, rowKey) {
  const rowMatch = tableHtml.match(new RegExp(`<tr data-tab-row="${rowKey}">([\\s\\S]*?)<\\/tr>`));
  assert.ok(rowMatch, `Ligne ${rowKey} introuvable dans le tableau HTML`);
  return [...rowMatch[1].matchAll(/<td[^>]*>([^<]*)<\/td>/g)].slice(1).map((m) => m[1]);
}

console.log('Test Triolets Tablature 4 Étages & Atelier Papier (Organizador)...');

// 1. Ana. • PUX de "De Norte a Sul" (`Ne-gro` binaire 2-4 sur T1 + `vem-de-Lu` triolet ³(1-2-3) sur T2)
{
  const anaSteps = Array.from({ length: 16 }, (_, s) => mkSilent(s));
  anaSteps[9] = mkNote(9, 62, 'D4', 'Ne-');
  anaSteps[10] = { stepIndex: 10, active: true, isTie: true, midiNumber: 62, note: '───', syllable: '' };
  anaSteps[11] = mkNote(11, 62, 'D4', 'gro');
  anaSteps[12] = mkNote(12, 60, 'C4', 'vem', { tripletSlot: 1 });
  anaSteps[13] = mkNote(13, 60, 'C4', 'de', { tripletSlot: 2 });
  anaSteps[14] = mkNote(14, 58, 'Bb3', 'Lu-', { tripletSlot: 3 });
  anaSteps[15] = mkSilent(15, { tripletSlot: 'unused' });

  const mainSteps = Array.from({ length: 16 }, (_, s) => mkSilent(s));
  mainSteps[0] = mkNote(0, 57, 'A3', 'an-');
  mainSteps[2] = mkNote(2, 57, 'A3', 'da');

  const pack = {
    id: 'pack-dns-triplet',
    title: 'De Norte a Sul',
    bpm: 92,
    timeSignature: '4/4',
    troupeKey: 'Ré Mineur',
    patterns: [
      {
        id: 'p1',
        role: 'puxador',
        measuresCount: 1,
        hasAnacrusis: true,
        stepsInTroupeKey: true,
        anacrusisSteps: anaSteps,
        mainSteps,
        lyrics: 'Negro vem de Luanda',
      },
    ],
    slots: [{ slotId: 's1', puxadorPatternId: 'p1', coroPatternId: null, advanceMeasures: 1 }],
  };

  const { html } = renderFilledVocalTabPortraitHTML(pack, { notation: 'letters', lang: 'fr' });
  const anaMatch = html.match(/<table data-measure-label="Ana\." data-role="PUX"[\s\S]*?<\/table>/);
  assert.ok(anaMatch, 'Tableau Ana. • PUX introuvable');
  const anaTable = anaMatch[0];

  assert.ok(anaTable.includes('data-beat="1" data-triplet="false"'));
  assert.ok(anaTable.includes('data-beat="2" data-triplet="true"') && anaTable.includes('T2 • (3)'));
  assert.deepEqual(extractRowCells(anaTable, 'subdiv'), ['1', '2', '1', '1', '1', '1']);
  assert.deepEqual(extractRowCells(anaTable, 'notes'), ['0', 'D', 'D', 'C', 'C', 'Bb3']);
  assert.deepEqual(extractRowCells(anaTable, 'syllables'), ['0', 'Ne', 'gro', 'vem', 'de', 'Lu']);
  console.log('  [OK] 1/3 Ana. • PUX "De Norte a Sul" (T1 1|2|1 + T2 triolet 1|1|1 sans colonne 0 fantôme).');
}

// 2. Cas limites Tablature 4 Étages : silence initial triolet, tenue interne 2|1, soudures 1/1 et 4/3
{
  const steps = Array.from({ length: 16 }, (_, i) => mkSilent(i));
  steps[0] = mkSilent(0, { tripletSlot: 1 });
  steps[1] = mkNote(1, 53, 'F3', 'Trou-', { tripletSlot: 2 });
  steps[2] = mkNote(2, 53, 'F3', "xe'a", { tripletSlot: 3 });
  steps[3] = mkSilent(3, { tripletSlot: 'unused' });

  steps[4] = mkNote(4, 60, 'C4', 'Vem', { tripletSlot: 1 });
  steps[5] = { stepIndex: 5, active: true, isTie: true, midiNumber: 60, note: '───', syllable: '', tripletSlot: 2 };
  steps[6] = mkNote(6, 58, 'Bb3', 'Lu', { tripletSlot: 3 });
  steps[7] = mkSilent(7, { tripletSlot: 'unused' });

  steps[8] = mkNote(8, 60, 'C4', 'a', { tripletSlot: 1 });
  steps[9] = mkNote(9, 60, 'C4', 'b', { tripletSlot: 2 });
  steps[10] = mkNote(10, 62, 'D4', 'c', { tripletSlot: 3 });
  steps[11] = mkSilent(11, { tripletSlot: 'unused' });
  steps[12] = { stepIndex: 12, active: true, isTie: true, midiNumber: 62, note: '───', syllable: '' };
  steps[13] = mkNote(13, 64, 'E4', 'd');
  steps[14] = { stepIndex: 14, active: true, isTie: true, midiNumber: 64, note: '───', syllable: '' };
  steps[15] = { stepIndex: 15, active: true, isTie: true, midiNumber: 64, note: '───', syllable: '' };

  const model = extractMeasureTabModel(steps, 4, 2, 'letters', 'fr', false);
  assert.deepEqual(model.beatIsTriplet, [true, true, true, false]);
  assert.deepEqual(model.events.map((e) => e.subdivCode), ['1', '1', '1', '2', '1', '1', '1', '1/1', '3']);
  assert.deepEqual(model.events.map((e) => e.noteCode), ['0', 'F3', 'F3', 'C', 'Bb3', 'C', 'C', 'D', 'E']);

  const weldSteps = Array.from({ length: 8 }, (_, i) => mkSilent(i));
  weldSteps[0] = mkNote(0, 60, 'C4', 'Ô');
  for (let k = 1; k < 4; k++) weldSteps[k] = { stepIndex: k, active: true, isTie: true, midiNumber: 60, note: '───', syllable: '' };
  for (let k = 0; k < 3; k++) weldSteps[4 + k] = { stepIndex: 4 + k, active: true, isTie: true, midiNumber: 60, note: '───', syllable: '', tripletSlot: k + 1 };
  weldSteps[7] = mkSilent(7, { tripletSlot: 'unused' });
  const weldModel = extractMeasureTabModel(weldSteps, 2, 0, 'letters', 'fr', false);
  assert.deepEqual(weldModel.events.map((e) => e.subdivCode), ['4/3']);
  console.log('  [OK] 2/3 Silence initial triolet, tenue 2|1 et soudures 1/1 & 4/3 validés.');
}

// 3. Gabarits vierges A4 & décodeur optique CHANT-TAB-4E Organizador
{
  const tab4eHtml = renderOrganizadorTab4EPageInner({ titre: 'De Norte a Sul' });
  const guideHtml = renderOrganizadorSingleVocalPageInner('instructions', { titre: 'De Norte a Sul' });
  const notesHtml = renderOrganizadorSingleVocalPageInner('notes_1m', { titre: 'De Norte a Sul' });
  const rhythmHtml = renderOrganizadorSingleVocalPageInner('rhythm_only', { titre: 'De Norte a Sul' });

  assert.ok(tab4eHtml.includes('subdiv-open-cell') && tab4eHtml.includes('border-left:none;border-right:none;'));
  assert.ok(tab4eHtml.includes('(3)/┌3┐') && tab4eHtml.includes('total 3'));
  assert.ok(guideHtml.includes('CHANT-TAB-4E') && guideHtml.includes('┌ 3 ┐') && guideHtml.includes('3 tiers'));
  assert.ok(notesHtml.includes('┌ 3 ┐') && rhythmHtml.includes('┌ 3 ┐'));
  assert.equal(/\bIA\b/i.test(tab4eHtml + guideHtml + notesHtml + rhythmHtml), false);

  const decoded = decodeChantTab4EBlockForOrganizador({
    code: 'P1',
    sheetCode: 'CHANT-TAB-4E',
    beats: [
      { beatNumber: 1, subdivisions: [1, 1, 1], notes: ['C4', 'C4', 'Bb3'], syllables: ['VEM', 'DE', 'LU'] },
      { beatNumber: 2, subdivisions: [2, 1], notes: ['C4', 'Bb3'], syllables: ['VEM', 'LU'] },
    ],
  });
  assert.deepEqual(decoded.cells.slice(0, 4).map((c) => c.tripletSlot), [1, 2, 3, 'unused']);
  assert.deepEqual(decoded.cells.slice(4, 8).map((c) => c.tripletSlot), [1, 2, 3, 'unused']);
  assert.equal(decoded.cells[5].isTie, true);

  const orgConv = convertScannedVocalBatchToOrganizador({
    sequenceColumns: [{ measureNumber: 1, puxCode: 'P1', corCode: 'X' }],
    patterns: [decoded],
  });
  assert.ok(orgConv.rawTxtCode.includes('[1]Vem de lu [2]vem lu'), `Ligne Organizador attendue, reçu: ${orgConv.rawTxtCode}`);

  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const rel of [
    'src/utils/vocal-score/filledVocalTabModel.js',
    'src/utils/vocal-score/filledVocalTabRenderer.js',
    'src/utils/vocalTab4EDecoder.js',
    'src/utils/vocalSheetTab4ETemplate.js',
  ]) {
    assert.equal(emojiRe.test(fs.readFileSync(path.resolve(rel), 'utf8')), false, `Emoji décoratif interdit dans ${rel}`);
  }
  console.log('  [OK] 3/3 Gabarits vierges A4, décodeur CHANT-TAB-4E et conformité gouvernance validés.');
}

console.log('SUCCES : Tests Triolets Tablature 4 Étages (Organizador) 100% valides.');
