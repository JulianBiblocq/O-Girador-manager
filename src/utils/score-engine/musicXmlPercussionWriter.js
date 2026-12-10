/**
 * Sérialiseur MusicXML 4.0 pur pour les portées percussives (1 ligne ou Timbal 5 lignes)
 * en base `DIVISIONS = 144` : `<measure-repeat>` préservant les `<note>` sous-jacentes,
 * `<cue/>`, têtes W3C (`slash`, `slashed`, `diamond`, `circle-x`, `x`, triangles),
 * multi-`<score-instrument>` MuseScore 4, grace flams, trémolos/Barulho et `<wedge>`.
 */
import { ALFAIA_INSTRUMENT_IDS } from '../percussion-score/percussionInstrumentConfig.js';
import { getAlfaiaEquipmentLabel } from '../percussion-score/percussionBulaLabels.js';
import {
  escXml,
  renderTopSystemDirectionsXml,
  renderLeftBarlineXml,
  renderRightBarlineXml,
} from './musicXmlCommonHelper.js';
import {
  buildPercussionSlotKey,
  buildGraceSlotNote,
  collectPercussionPartSlots,
} from './musicXmlPercussionSlotsHelper.js';

function renderMeasureRepeatStyleXml(measure) {
  const ctrl = measure.measureRepeatControl;
  const mr = measure.measureRepeat;
  if (!ctrl) return '';
  if (ctrl === 'start' && mr) {
    return `<measure-style><measure-repeat type="start" slashes="${mr.slashes}">${mr.span}</measure-repeat></measure-style>`;
  }
  if (ctrl === 'stop') return '<measure-style><measure-repeat type="stop"/></measure-style>';
  if (ctrl === 'stop_and_start' && mr) {
    return `<measure-style><measure-repeat type="stop"/><measure-repeat type="start" slashes="${mr.slashes}">${mr.span}</measure-repeat></measure-style>`;
  }
  return '';
}

function renderGraceFlamXml(note, part, slotMap) {
  const step = note.graceDisplayStep || note.displayStep;
  const oct = note.graceDisplayOctave ?? note.displayOctave;
  const slot = slotMap.get(buildPercussionSlotKey(buildGraceSlotNote(note)));
  const stem = note.stem || part.defaultStem || 'down';
  return `      <note>
        <grace slash="yes"/>
        <unpitched><display-step>${step}</display-step><display-octave>${oct}</display-octave></unpitched>
        ${slot ? `<instrument id="${escXml(slot.id)}"/>` : ''}
        <voice>1</voice>
        <type>eighth</type>
        <stem>${stem}</stem>
        <notehead>normal</notehead>
        <notations><slur type="start" number="1"/></notations>
      </note>\n`;
}

function renderPercussionNoteXml(note, part, slotMap) {
  let xml = '';
  if (note.wedgeStop) xml += '      <direction placement="below"><direction-type><wedge type="stop"/></direction-type></direction>\n';
  if (note.wedgeStart) xml += `      <direction placement="below"><direction-type><wedge type="${note.wedgeStart}"/></direction-type></direction>\n`;
  if (!note.isRest && note.hasGraceFlam) xml += renderGraceFlamXml(note, part, slotMap);

  const isCue = !note.isRest && Boolean(note.msCue ?? note.ghost);
  const slot = !note.isRest ? slotMap.get(buildPercussionSlotKey(note)) : null;

  xml += '      <note>\n';
  if (isCue) xml += '        <cue/>\n';
  if (note.isRest) {
    xml += note.isFullMeasureRest ? '        <rest measure="yes"/>\n' : '        <rest/>\n';
  } else {
    xml += `        <unpitched><display-step>${note.displayStep}</display-step><display-octave>${note.displayOctave}</display-octave></unpitched>\n`;
  }
  xml += `        <duration>${Math.round(note.durationDiv)}</duration>\n`;
  if (!note.isRest && note.tieStop) xml += '        <tie type="stop"/>\n';
  if (!note.isRest && note.tieStart) xml += '        <tie type="start"/>\n';
  if (!note.isRest && slot) xml += `        <instrument id="${escXml(slot.id)}"/>\n`;
  xml += '        <voice>1</voice>\n';
  if (!note.isFullMeasureRest) {
    xml += `        <type>${note.figureType}</type>\n`;
    if (note.dotted) xml += '        <dot/>\n';
  }
  if (note.tuplet) {
    const nt = note.tuplet.normalType ? `<normal-type>${note.tuplet.normalType}</normal-type>` : '';
    xml += `        <time-modification><actual-notes>${note.tuplet.actual}</actual-notes><normal-notes>${note.tuplet.normal}</normal-notes>${nt}</time-modification>\n`;
  }
  if (!note.isRest) {
    if (note.figureType !== 'whole') xml += `        <stem>${note.stem || part.defaultStem || 'down'}</stem>\n`;
    const head = note.notehead || 'normal';
    const filledAttr = note.noteheadFilled === true ? ' filled="yes"' : (note.noteheadFilled === false ? ' filled="no"' : '');
    xml += `        <notehead${filledAttr}>${escXml(head)}</notehead>\n`;
    for (const b of note.beams || []) xml += `        <beam number="${b.number}">${b.value}</beam>\n`;
  }

  const notations = [];
  if (!note.isRest && note.tieStop) notations.push('<tied type="stop"/>');
  if (!note.isRest && note.tieStart) notations.push('<tied type="start"/>');
  if (!note.isRest && note.hasGraceFlam) notations.push('<slur type="stop" number="1"/>');
  if (note.tuplet?.start) notations.push('<tuplet type="start" bracket="yes"/>');
  if (note.tuplet?.stop) notations.push('<tuplet type="stop"/>');
  const arts = [];
  if (!note.isRest && note.accent) arts.push('<accent/>');
  if (!note.isRest && note.staccato) arts.push('<staccato/>');
  if (arts.length > 0) notations.push(`<articulations>${arts.join('')}</articulations>`);
  if (!note.isRest && note.tremoloMarks > 0) notations.push(`<ornaments><tremolo type="single">${note.tremoloMarks}</tremolo></ornaments>`);
  if (notations.length > 0) xml += `        <notations>${notations.join('')}</notations>\n`;
  if (!note.isRest && part.instrumentId === 'timbal' && !part.isPalmasMode && note.handLyric) {
    xml += `        <lyric number="1"><syllabic>single</syllabic><text>${escXml(note.handLyric)}</text></lyric>\n`;
  }
  return `${xml}      </note>\n`;
}

function resolveAlfaiaDirectionLabel(part, scoreIR, lang) {
  if (!ALFAIA_INSTRUMENT_IDS.has(part.instrumentId) && !part.isUnisonGroup) return '';
  const eq =
    scoreIR.alfaiaEquipment?.byTrackId?.[part.trackId]?.equipment ||
    scoreIR.alfaiaEquipment?.byRole?.[part.instrumentId] ||
    scoreIR.alfaiaEquipment?.global ||
    'macaneta';
  return getAlfaiaEquipmentLabel(eq, lang);
}

/**
 * Sérialise une portée percussive complète (`<part id="...">`) en MusicXML 4.0.
 */
export function renderUnifiedPercussionPartXml(part, scoreIR, { isTopPart = false, lang = 'fr' } = {}) {
  const metas = scoreIR.measureMetas || [];
  const staffLines = part.staffLines || 1;
  const clefXml = staffLines === 5 ? '<clef><sign>percussion</sign><line>2</line></clef>' : '<clef><sign>percussion</sign></clef>';
  const alfaiaEqLabel = resolveAlfaiaDirectionLabel(part, scoreIR, lang);
  const slotMap = collectPercussionPartSlots(part);
  let emittedEquipment = false;

  const measuresXml = part.measures
    .map((m, mIdx) => {
      const meta = metas[mIdx] || {};
      const prevMeta = mIdx > 0 ? metas[mIdx - 1] : null;
      const numAttr = meta.isPickup ? 'number="0" implicit="yes"' : `number="${meta.measureNumber}"`;
      let xml = `    <measure ${numAttr}>\n`;

      const styleXml = renderMeasureRepeatStyleXml(m);
      if (mIdx === 0) {
        xml += `      <attributes><divisions>${scoreIR.divisions}</divisions><key><fifths>0</fifths></key><time><beats>${meta.beats}</beats><beat-type>${meta.beatType}</beat-type></time>${clefXml}<staff-details><staff-lines>${staffLines}</staff-lines></staff-details>${styleXml}</attributes>\n`;
      } else {
        const timeXml = prevMeta && meta.timeSig !== prevMeta.timeSig ? `<time><beats>${meta.beats}</beats><beat-type>${meta.beatType}</beat-type></time>` : '';
        if (timeXml || styleXml) xml += `      <attributes>${timeXml}${styleXml}</attributes>\n`;
      }

      xml += renderLeftBarlineXml(meta);
      if (isTopPart) xml += renderTopSystemDirectionsXml(meta, prevMeta, scoreIR, mIdx);
      if (mIdx === 0) xml += '      <direction><sound dynamics="0"/></direction>\n';
      if (!emittedEquipment && !meta.isPickup && alfaiaEqLabel) {
        xml += `      <direction placement="above"><direction-type><words font-style="italic">${escXml(alfaiaEqLabel)}</words></direction-type></direction>\n`;
        emittedEquipment = true;
      }

      for (const note of m.notes || []) xml += renderPercussionNoteXml(note, part, slotMap);
      xml += renderRightBarlineXml(meta, mIdx === part.measures.length - 1);
      return `${xml}    </measure>\n`;
    })
    .join('');

  return `  <part id="${escXml(part.id)}">\n${measuresXml}  </part>\n`;
}
