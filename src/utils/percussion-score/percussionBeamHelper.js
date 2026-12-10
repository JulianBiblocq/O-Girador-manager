/**
 * Calcul pur des ligatures (`beams`) par temps et normalisation des directions de hampes
 * selon l'orientation canonique du pupitre (`down` Alfaias/Caixa/Tarol, `up` Gonguê/Agbê/
 * Mineiro/Apito/Palmas, équilibrée par groupe sur Timbal 5 lignes).
 */

const BEAM_DEPTH = { eighth: 1, '16th': 2, '32nd': 3, '64th': 4 };

/**
 * Calcule les balises `<beam number="k">` continues par temps et fixe `<stem>` sur chaque note.
 */
export function assignPercussionBeamsAndStems(notes = [], staffLines = 1, defaultStem = 'down') {
  const singleStem = defaultStem === 'up' ? 'up' : 'down';
  let idx = 0;

  while (idx < notes.length) {
    const cur = notes[idx];
    const depth = !cur.isRest ? (BEAM_DEPTH[cur.figureType] || 0) : 0;
    if (depth === 0) {
      if (!cur.isRest) {
        cur.stem = cur.figureType === 'whole'
          ? null
          : (staffLines === 1 ? singleStem : (cur.lineOffset >= 0 ? 'down' : 'up'));
      }
      cur.beams = [];
      idx++;
      continue;
    }

    let end = idx + 1;
    while (
      end < notes.length &&
      !notes[end].isRest &&
      notes[end].beatIndex === cur.beatIndex &&
      (BEAM_DEPTH[notes[end].figureType] || 0) > 0
    ) {
      end++;
    }

    const group = notes.slice(idx, end);
    const groupStem =
      staffLines === 1
        ? singleStem
        : (group.reduce((acc, n) => acc + (n.lineOffset || 0), 0) >= 0 ? 'down' : 'up');

    for (let g = 0; g < group.length; g++) {
      group[g].stem = groupStem;
      group[g].beams = [];
      if (group.length < 2) continue;
      const myDepth = BEAM_DEPTH[group[g].figureType] || 0;
      const prevDepth = g > 0 ? (BEAM_DEPTH[group[g - 1].figureType] || 0) : 0;
      const nextDepth = g + 1 < group.length ? (BEAM_DEPTH[group[g + 1].figureType] || 0) : 0;

      for (let lvl = 1; lvl <= myDepth; lvl++) {
        const hasPrev = prevDepth >= lvl;
        const hasNext = nextDepth >= lvl;
        const value =
          hasPrev && hasNext
            ? 'continue'
            : hasNext
              ? 'begin'
              : hasPrev
                ? 'end'
                : (g === 0 ? 'forward hook' : 'backward hook');
        group[g].beams.push({ number: lvl, value });
      }
    }
    idx = end;
  }
  return notes;
}
