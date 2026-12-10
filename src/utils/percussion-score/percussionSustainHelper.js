/**
 * Fabriques de notes/silences percussifs, fusion rythmique des tenues Apito et suivi
 * des liaisons (`<tie>`) et soufflets (`crescendo` / `diminuendo` / arrêt sec `.`).
 */

/**
 * Crée un descripteur de silence percussif en base `DIVISIONS = 144`.
 */
export function createPercussionRest(startDiv, durationDiv, figureType, dotted, beatIndex, tuplet = null) {
  return {
    isRest: true,
    isFullMeasureRest: false,
    startDiv,
    durationDiv,
    figureType,
    dotted,
    beatIndex,
    tuplet,
    beams: [],
    tieStart: false,
    tieStop: false,
  };
}

/**
 * Crée un descripteur de note percussive à partir d'une frappe résolue et de sa figure rythmique.
 */
export function createPercussionHitNote(stroke, evt, startDiv, durationDiv, figureType, dotted, beatIndex, tuplet = null) {
  return {
    isRest: false,
    isFullMeasureRest: false,
    startDiv,
    durationDiv,
    figureType,
    dotted,
    beatIndex,
    tuplet,
    beams: [],
    tieStart: false,
    tieStop: false,
    wedgeStart: null,
    wedgeStop: false,
    volume: evt?.volume ?? 70,
    ...stroke,
  };
}

function matchExactApitoFigure(startDiv, totalDur, beatDiv, measureCapacity) {
  if (totalDur === 864 && startDiv === 0 && measureCapacity === 864) return { figureType: 'whole', dotted: true };
  if (totalDur === 576 && startDiv === 0 && measureCapacity === 576) return { figureType: 'whole', dotted: false };
  if (totalDur === 432 && (startDiv === 0 || (beatDiv === 216 && startDiv === 432)) && startDiv + 432 <= measureCapacity) {
    return { figureType: 'half', dotted: true };
  }
  if (totalDur === 288 && beatDiv === 144 && (startDiv === 0 || startDiv === 288 || (measureCapacity === 432 && startDiv === 144)) && startDiv + 288 <= measureCapacity) {
    return { figureType: 'half', dotted: false };
  }
  if (totalDur === 216 && beatDiv === 216 && startDiv % 216 === 0) return { figureType: 'quarter', dotted: true };
  if (totalDur === 144 && beatDiv === 144 && startDiv % 144 === 0) return { figureType: 'quarter', dotted: false };
  return null;
}

/**
 * Fusionne les reports de tenue Apito (`L / l / /`) en vraies figures solfégiques (`blanche`, `ronde`).
 */
export function coalesceApitoSustainedNotes(notes = [], beatDiv = 144, measureCapacity = 576) {
  const out = [];
  let i = 0;
  while (i < notes.length) {
    const cur = notes[i];
    if (cur.isRest || cur.sustainKind !== 'apito' || cur.sustainRole === 'stop') {
      out.push(cur);
      i++;
      continue;
    }

    let accDur = cur.durationDiv;
    let bestEnd = i;
    let bestFig = null;
    for (let j = i + 1; j < notes.length; j++) {
      const nxt = notes[j];
      if (nxt.isRest || nxt.sustainKind !== 'apito' || nxt.sustainRole === 'stop' || !nxt.isCarryContinuation) break;
      if (nxt.startDiv !== cur.startDiv + accDur) break;
      accDur += nxt.durationDiv;
      const fig = matchExactApitoFigure(cur.startDiv, accDur, beatDiv, measureCapacity);
      if (fig) {
        bestEnd = j;
        bestFig = fig;
      }
    }

    if (bestEnd > i && bestFig) {
      out.push({
        ...cur,
        durationDiv: accDur,
        figureType: bestFig.figureType,
        dotted: bestFig.dotted,
        tieStop: cur.tieStop,
        tieStart: notes[bestEnd].tieStart,
      });
      i = bestEnd + 1;
    } else {
      out.push(cur);
      i++;
    }
  }
  return out;
}

/**
 * Relie les tenues Barulho (`B -> b -> / -> .`) et Apito (`L -> l -> / -> .`) par `<tie>` et `<wedge>`,
 * y compris à travers les barres de mesure via l'objet d'état partagé `sustainState`.
 */
export function applyPercussionSustainTiesAndWedges(notes, sustainState = null) {
  let activeKind = sustainState?.kind || null;
  let activeWedge = sustainState?.wedge || null;
  let lastSounding = sustainState?.lastNote || null;

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    if (note.isRest) {
      if (activeKind) {
        activeKind = null;
        if (activeWedge && lastSounding) {
          lastSounding.wedgeStop = true;
          activeWedge = null;
        }
      }
      continue;
    }

    if (note.sustainKind) {
      const continues = activeKind === note.sustainKind && note.sustainRole !== 'start';
      if (continues) {
        note.tieStop = true;
        if (lastSounding) lastSounding.tieStart = true;
      }
      if (note.wedge && note.wedge !== activeWedge) {
        if (activeWedge) note.wedgeStop = true;
        note.wedgeStart = note.wedge;
        activeWedge = note.wedge;
      }
      if (note.sustainRole === 'stop') {
        if (activeWedge) {
          note.wedgeStop = true;
          activeWedge = null;
        }
        activeKind = null;
      } else {
        activeKind = note.sustainKind;
      }
    } else if (activeKind) {
      if (activeWedge) {
        note.wedgeStop = true;
        activeWedge = null;
      }
      activeKind = null;
    }

    lastSounding = note;
  }

  if (sustainState) {
    sustainState.kind = activeKind;
    sustainState.wedge = activeWedge;
    sustainState.lastNote = lastSounding;
  }
}

/**
 * Clôture proprement un éventuel soufflet (`<wedge>`) encore ouvert en fin de piste.
 */
export function finalizePercussionSustainState(sustainState) {
  if (sustainState?.wedge && sustainState.lastNote) {
    sustainState.lastNote.wedgeStop = true;
    sustainState.wedge = null;
  }
}
