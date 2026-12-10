/**
 * Utilitaires communs de sérialisation MusicXML 4.0 : échappement XML pur,
 * directions globales (tempo, diapason, sections `<rehearsal>`, Signes du Mestre, `×N`)
 * et barres de reprise (`<barline>`, `<repeat>`, Voltas `<ending>`). Module pur (0 DOM).
 */

/**
 * Échappe une chaîne pour insertion sûre dans un nœud ou attribut XML.
 */
export function escXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Sérialise les indications globales placées au-dessus de la 1re portée du système :
 * métronome, diapason (`La = XXX Hz`), section (`<rehearsal>`), Signes du Mestre et `×N`.
 */
export function renderTopSystemDirectionsXml(meta, prevMeta, scoreIR, mIdx) {
  let out = '';
  const isCompound = meta.beatType === 8 && meta.beats % 3 === 0;
  const tempoChanged = mIdx === 0 || (prevMeta && meta.bpm !== prevMeta.bpm);

  if (tempoChanged && meta.bpm > 0) {
    const beatUnit = isCompound
      ? '<beat-unit>quarter</beat-unit><beat-unit-dot/>'
      : '<beat-unit>quarter</beat-unit>';
    out += `      <direction placement="above"><direction-type><metronome>${beatUnit}<per-minute>${meta.bpm}</per-minute></metronome></direction-type><sound tempo="${meta.bpm}"/></direction>\n`;
  }
  if (mIdx === 0 && scoreIR.diapasonLabel) {
    out += `      <direction placement="above"><direction-type><words>${escXml(scoreIR.diapasonLabel)}</words></direction-type></direction>\n`;
  }
  if (meta.sectionName) {
    out += `      <direction placement="above"><direction-type><rehearsal enclosure="rectangle">${escXml(meta.sectionName)}</rehearsal></direction-type></direction>\n`;
  }
  for (const sig of meta.signals || []) {
    const label = sig.description ? `${sig.name} — ${sig.description}` : sig.name;
    if (label) {
      out += `      <direction placement="above"><direction-type><words font-weight="bold">${escXml(label)}</words></direction-type></direction>\n`;
    }
  }
  if (meta.repeatEnd && Number(meta.repeatEnd.times) > 2) {
    out += `      <direction placement="above"><direction-type><words font-weight="bold">×${meta.repeatEnd.times}</words></direction-type></direction>\n`;
  }
  return out;
}

/**
 * Sérialise une éventuelle `<barline location="left">` (reprise ouvrante et/ou début de Volta).
 */
export function renderLeftBarlineXml(meta) {
  const hasStartRepeat = Boolean(meta?.repeatStart);
  const ending = meta?.ending;
  const hasStartEnding = Boolean(
    ending && (ending.type === 'start' || ending.type === 'start_stop' || ending.type === 'start_discontinue')
  );
  if (!hasStartRepeat && !hasStartEnding) return '';

  let inner = '';
  if (hasStartRepeat) inner += '<bar-style>heavy-light</bar-style>';
  if (hasStartEnding) inner += `<ending number="${escXml(ending.number)}" type="start"/>`;
  if (hasStartRepeat) inner += '<repeat direction="forward"/>';
  return `      <barline location="left">${inner}</barline>\n`;
}

/**
 * Sérialise une éventuelle `<barline location="right">` (fin de Volta, reprise fermante ou barre finale).
 */
export function renderRightBarlineXml(meta, isLastMeasure) {
  const hasEndRepeat = Boolean(meta?.repeatEnd);
  const ending = meta?.ending;
  const endEndingType =
    ending?.type === 'start_stop' || ending?.type === 'stop'
      ? 'stop'
      : (ending?.type === 'start_discontinue' || ending?.type === 'discontinue' ? 'discontinue' : null);

  if (!hasEndRepeat && !endEndingType && !isLastMeasure) return '';

  let inner = '';
  if (hasEndRepeat || isLastMeasure) inner += '<bar-style>light-heavy</bar-style>';
  if (endEndingType) inner += `<ending number="${escXml(ending.number)}" type="${endEndingType}"/>`;
  if (hasEndRepeat) {
    const times = Number(meta.repeatEnd.times) || 2;
    inner += `<repeat direction="backward" times="${times}"/>`;
  }
  return `      <barline location="right">${inner}</barline>\n`;
}
