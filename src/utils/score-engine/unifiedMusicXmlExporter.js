/**
 * Exportateur unifié MusicXML 4.0 (`<score-partwise version="4.0">`, `divisions = 144`)
 * assemblant Chant (`Puxador` + `Coro` reliés par crochet choral) et Percussions (canal MIDI 10)
 * pour ouverture et lecture audio réaliste dans MuseScore 4. Noyau pur (0 dépendance React).
 */
import { buildUnifiedScoreIR } from './unifiedScoreModelBuilder.js';
import { escXml } from './musicXmlCommonHelper.js';
import { collectPercussionPartSlots } from './musicXmlPercussionSlotsHelper.js';
import { renderUnifiedVocalPartXml } from './musicXmlVocalWriter.js';
import { renderUnifiedPercussionPartXml } from './musicXmlPercussionWriter.js';

function isVocalPartRhythmOnly(part, scoreIR) {
  if (part?.isRhythmFallbackOnly || scoreIR?.isRhythmFallbackOnly) return true;
  const sounding = (part?.measures || []).flatMap((m) => m.figures || []).filter((f) => !f.isRest);
  return sounding.length > 0 && sounding.every((f) => Boolean(f.isRhythmOnly) || !f.pitch);
}

function renderPartListXml(parts, scoreIR) {
  const vocalParts = parts.filter((p) => p.kind === 'vocal');
  const percParts = parts.filter((p) => p.kind === 'percussion');
  let xml = '  <part-list>\n';

  if (vocalParts.length > 0) {
    xml += '    <part-group type="start" number="1"><group-symbol>bracket</group-symbol><group-barline>yes</group-barline></part-group>\n';
    vocalParts.forEach((vp, vIdx) => {
      const instId = `${escXml(vp.id)}-I1`;
      const channel = vIdx + 1;
      const volume = isVocalPartRhythmOnly(vp, scoreIR) ? 0 : 85;
      xml += `    <score-part id="${escXml(vp.id)}"><part-name>${escXml(vp.displayName)}</part-name><part-abbreviation>${escXml(vp.abbreviation)}</part-abbreviation><score-instrument id="${instId}"><instrument-name>Piano</instrument-name><instrument-sound>keyboard.piano</instrument-sound></score-instrument><midi-instrument id="${instId}"><midi-channel>${channel}</midi-channel><midi-program>1</midi-program><volume>${volume}</volume></midi-instrument></score-part>\n`;
    });
    xml += '    <part-group type="stop" number="1"/>\n';
  }

  if (percParts.length > 0) {
    if (percParts.length > 1) {
      xml += '    <part-group type="start" number="2"><group-symbol>bracket</group-symbol><group-barline>yes</group-barline></part-group>\n';
    }
    for (const pp of percParts) {
      const slots = [...collectPercussionPartSlots(pp).values()];
      const scoreInstruments = slots
        .map((s) => `<score-instrument id="${escXml(s.id)}"><instrument-name>${escXml(s.name)}</instrument-name></score-instrument>`)
        .join('');
      const midiInstruments = slots
        .map((s) => `<midi-instrument id="${escXml(s.id)}"><midi-channel>10</midi-channel><midi-program>1</midi-program><midi-unpitched>${s.midiUnpitched}</midi-unpitched><volume>0</volume></midi-instrument>`)
        .join('');
      xml += `    <score-part id="${escXml(pp.id)}"><part-name>${escXml(pp.displayName)}</part-name><part-abbreviation>${escXml(pp.abbreviation)}</part-abbreviation>${scoreInstruments}${midiInstruments}</score-part>\n`;
    }
    if (percParts.length > 1) {
      xml += '    <part-group type="stop" number="2"/>\n';
    }
  }

  return `${xml}  </part-list>\n`;
}

/**
 * Sérialise un `ScoreDocumentIR` déjà construit vers une chaîne MusicXML 4.0 complète.
 */
export function serializeScoreIRToMusicXml(scoreIR, { lang = 'fr' } = {}) {
  const parts = Array.isArray(scoreIR?.parts) ? scoreIR.parts : [];
  const partsXml = parts
    .map((part, idx) =>
      part.kind === 'vocal'
        ? renderUnifiedVocalPartXml(part, scoreIR, { isTopPart: idx === 0 })
        : renderUnifiedPercussionPartXml(part, scoreIR, { isTopPart: idx === 0, lang })
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>${escXml(scoreIR?.title || 'Partition O Girador')}</work-title></work>
  <identification><creator type="software">O Girador — Organizador, Cantador &amp; Sequenciador</creator></identification>
${renderPartListXml(parts, scoreIR)}${partsXml}</score-partwise>`;
}

/**
 * Construit le modèle unifié (si nécessaire) et génère le document MusicXML 4.0 complet.
 */
export function exportUnifiedMusicXml(input = {}, options = {}) {
  const isAlreadyIR = Boolean(input && Array.isArray(input.parts) && Array.isArray(input.measureMetas));
  const scoreIR = isAlreadyIR ? input : buildUnifiedScoreIR({ ...input, options: { ...(input.options || {}), ...options } });
  return serializeScoreIRToMusicXml(scoreIR, { lang: options.lang || input?.options?.lang || 'fr' });
}

/**
 * Déclenche le téléchargement navigateur du fichier `.musicxml` (sans effet en environnement Node/tests).
 */
export function triggerUnifiedMusicXmlDownload(xmlContent, rawTitle = 'partition') {
  if (typeof document === 'undefined' || !xmlContent) return;
  const slug =
    String(rawTitle || 'partition')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'partition';
  const blob = new Blob([xmlContent], { type: 'application/vnd.recordare.musicxml+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slug}.musicxml`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
