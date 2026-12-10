/**
 * Sérialiseur MusicXML 4.0 pur pour les portées vocales (`Puxador` et `Coro`)
 * en base canonique `DIVISIONS = 144`, compatible MuseScore 4. Module pur (0 DOM).
 */
import { parseChordSymbolForMusicXml } from '../vocal-score/scoreTheoryHelper.js';
import {
  escXml,
  renderTopSystemDirectionsXml,
  renderLeftBarlineXml,
  renderRightBarlineXml,
} from './musicXmlCommonHelper.js';

function renderHarmonyXml(symbol) {
  const h = parseChordSymbolForMusicXml(symbol);
  if (!h) return '';
  let out = `      <harmony><root><root-step>${h.rootStep}</root-step>${h.rootAlter !== 0 ? `<root-alter>${h.rootAlter}</root-alter>` : ''}</root><kind text="${escXml(h.display)}">${h.kind}</kind>`;
  if (h.bassStep) {
    out += `<bass><bass-step>${h.bassStep}</bass-step>${h.bassAlter ? `<bass-alter>${h.bassAlter}</bass-alter>` : ''}</bass>`;
  }
  return `${out}</harmony>\n`;
}

function renderVocalNoteXml(fig, partId) {
  let xml = '      <note>\n';
  if (fig.isRest) {
    xml += fig.isWholeMeasureRest ? '        <rest measure="yes"/>\n' : '        <rest/>\n';
  } else {
    const p = fig.pitch;
    xml += `        <pitch><step>${p.step}</step>${p.alter !== 0 ? `<alter>${p.alter}</alter>` : ''}<octave>${p.octave}</octave></pitch>\n`;
  }
  xml += `        <duration>${Math.round(fig.durationDiv)}</duration>\n`;
  if (!fig.isRest && fig.tieStop) xml += '        <tie type="stop"/>\n';
  if (!fig.isRest && fig.tieStart) xml += '        <tie type="start"/>\n';
  if (!fig.isRest && partId) xml += `        <instrument id="${escXml(partId)}-I1"/>\n`;
  xml += '        <voice>1</voice>\n';
  if (!fig.isWholeMeasureRest) {
    xml += `        <type>${fig.figureType}</type>\n`;
    if (fig.dotted) xml += '        <dot/>\n';
  }
  if (fig.tuplet) {
    xml += `        <time-modification><actual-notes>${fig.tuplet.actual}</actual-notes><normal-notes>${fig.tuplet.normal}</normal-notes></time-modification>\n`;
  }

  const notations = [];
  if (!fig.isRest && fig.tieStop) notations.push('<tied type="stop"/>');
  if (!fig.isRest && fig.tieStart) notations.push('<tied type="start"/>');
  if (fig.slurStart) notations.push('<slur type="start" number="1"/>');
  if (fig.slurStop) notations.push('<slur type="stop" number="1"/>');
  if (fig.tuplet?.start) notations.push('<tuplet type="start" bracket="yes"/>');
  if (fig.tuplet?.stop) notations.push('<tuplet type="stop"/>');
  if (notations.length > 0) xml += `        <notations>${notations.join('')}</notations>\n`;

  if (!fig.isRest && fig.lyricText) {
    const extTag = fig.hasMelismaExtend ? '<extend/>' : '';
    xml += `        <lyric number="1"><syllabic>${fig.syllabic || 'single'}</syllabic><text>${escXml(fig.lyricText)}</text>${extTag}</lyric>\n`;
  } else if (!fig.isRest && fig.isMelisma && !fig.slurStop) {
    xml += '        <lyric number="1"><extend/></lyric>\n';
  }
  return `${xml}      </note>\n`;
}

/**
 * Sérialise une portée vocale complète (`<part id="...">`) du `ScoreDocumentIR` en MusicXML 4.0.
 */
export function renderUnifiedVocalPartXml(part, scoreIR, { isTopPart = false } = {}) {
  const metas = scoreIR.measureMetas || [];
  const keySig = part.keySig || scoreIR.keySig || { fifths: 0, mode: 'major' };
  const clefOctaveTag = part.clef === 'treble_8vb' ? '<clef-octave-change>-1</clef-octave-change>' : '';
  const isPuxador = part.role === 'puxador';

  const measuresXml = part.measures
    .map((m, mIdx) => {
      const meta = metas[mIdx] || {};
      const prevMeta = mIdx > 0 ? metas[mIdx - 1] : null;
      const numAttr = meta.isPickup ? 'number="0" implicit="yes"' : `number="${meta.measureNumber}"`;
      let xml = `    <measure ${numAttr}>\n`;

      if (mIdx === 0) {
        xml += `      <attributes><divisions>${scoreIR.divisions}</divisions><key><fifths>${keySig.fifths}</fifths><mode>${keySig.mode}</mode></key><time><beats>${meta.beats}</beats><beat-type>${meta.beatType}</beat-type></time><clef><sign>G</sign><line>2</line>${clefOctaveTag}</clef></attributes>\n`;
      } else if (prevMeta && meta.timeSig !== prevMeta.timeSig) {
        xml += `      <attributes><time><beats>${meta.beats}</beats><beat-type>${meta.beatType}</beat-type></time></attributes>\n`;
      }

      xml += renderLeftBarlineXml(meta);
      if (isTopPart) xml += renderTopSystemDirectionsXml(meta, prevMeta, scoreIR, mIdx);
      if (isPuxador && meta.isBaquePause && meta.pauseLabel) {
        xml += `      <direction placement="above"><direction-type><words>${escXml(meta.pauseLabel)}</words></direction-type></direction>\n`;
      }
      if (isPuxador && meta.isUnison) {
        xml += '      <direction placement="above"><direction-type><words>Unisson</words></direction-type></direction>\n';
      }

      if (isPuxador && Array.isArray(meta.chords) && meta.chords.length > 0) {
        const chordsByBeat = new Map(meta.chords.map((c) => [c.beat - 1, c.symbol]));
        const emitted = new Set();
        for (const fig of m.figures || []) {
          if (chordsByBeat.has(fig.beatIndex) && !emitted.has(fig.beatIndex)) {
            xml += renderHarmonyXml(chordsByBeat.get(fig.beatIndex));
            emitted.add(fig.beatIndex);
          }
          xml += renderVocalNoteXml(fig, part.id);
        }
      } else {
        for (const fig of m.figures || []) xml += renderVocalNoteXml(fig, part.id);
      }

      xml += renderRightBarlineXml(meta, mIdx === part.measures.length - 1);
      return `${xml}    </measure>\n`;
    })
    .join('');

  return `  <part id="${escXml(part.id)}">\n${measuresXml}  </part>\n`;
}
