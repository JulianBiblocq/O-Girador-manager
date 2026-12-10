// Extraction pure d'aperçus percussifs alignée en SSOT sur `sequencer-decoder`.
import {
  getMeasureGeometry,
  resolveBarSliceConfig
} from './sequencer-decoder/sequencerBarGeometry.js';
import {
  formatTablatureStepToken,
  resolvePercussionTablatureContext
} from './tablatureDecoderBridge.js';

const TAB_HEADER_RE = /^(?:TITRE|COMPOSITEUR|RYTHME|TEMPO|ANNEXE|===|---|\[|\(Généré|\d+\s*BPM)/i;

const FAMILY_RULES = [
  { re: /alfaia|marcante|mei[aã]o|repique/i, label: 'Alfaias' },
  { re: /caixa|tarol/i, label: 'Caixas' },
  { re: /gongu[eê]/i, label: 'Gonguê' },
  { re: /agb[eê]|ab[eê]|shekere|xequer[eê]/i, label: 'Agbê' },
  { re: /mineiro|ganz[aá]/i, label: 'Mineiro' },
  { re: /timbal|timbau/i, label: 'Timbal' }
];

function computeBeatGroupEnds(limit, beatResolutions) {
  const groupEnds = new Set();
  if (Array.isArray(beatResolutions) && beatResolutions.length > 0) {
    let cursor = 0;
    for (const beatSize of beatResolutions) {
      cursor += beatSize;
      if (cursor < limit) {
        groupEnds.add(cursor - 1);
      }
    }
    return groupEnds;
  }
  for (let i = 3; i < limit - 1; i += 4) {
    groupEnds.add(i);
  }
  return groupEnds;
}

/**
 * Formate une mesure de pas percussifs (jusqu'à 16 pas) en préservant les tuples `[s0, s1]`.
 */
function formatPreviewSteps(rawSteps, beatResolutions = null) {
  if (!Array.isArray(rawSteps) || rawSteps.length === 0) {
    return '';
  }
  const limit = Math.min(16, rawSteps.length);
  const groupEnds = computeBeatGroupEnds(limit, beatResolutions);
  let hasHit = false;
  let output = '';

  for (let i = 0; i < limit; i++) {
    const token = formatTablatureStepToken(rawSteps[i]);
    if (token !== '-') {
      hasHit = true;
    }
    output += groupEnds.has(i) ? `${token} ` : token;
  }

  return hasHit ? output : '';
}

function resolveTrackPreviewSteps(entry, resolvedTimeSigs) {
  for (let m = 0; m < entry.sequence.length; m++) {
    const exec = entry.sequence[m];
    if (!exec?.pattern || !Array.isArray(exec.activeSteps)) {
      continue;
    }
    const geometry = getMeasureGeometry(resolvedTimeSigs[m] || '4/4');
    const { stepOffset, barBeatResolutions } = resolveBarSliceConfig(exec, geometry);
    const stepCount = barBeatResolutions.reduce((sum, n) => sum + n, 0);
    const slice = exec.activeSteps.slice(stepOffset, stepOffset + stepCount);
    const formatted = formatPreviewSteps(slice, barBeatResolutions);
    if (formatted) {
      return formatted;
    }
  }

  const hadExplicitSilence = entry.sequence.some(
    (exec) => exec.source === 'override_silence' || exec.source === 'master_silence'
  );
  if (hadExplicitSilence) {
    return '';
  }

  return (entry.track.patterns || [])
    .map((pat) => formatPreviewSteps(pat?.activeSteps))
    .find(Boolean) || '';
}

/**
 * Extrait jusqu'à 3 lignes percussives représentatives depuis le preset Sequenciador
 * (dossiers exclus, pistes esclaves résolues, tuples `[s0, s1]` préservés)
 * ou en repli depuis les 3 premières lignes utiles de la tablature texte.
 */
export function extractTablaturePreview(piece) {
  const parsed = piece?.preset?.parsedData;
  const rows = [];

  if (parsed && typeof parsed === 'object') {
    const ctx = resolvePercussionTablatureContext(parsed, { checkLabelRegex: true });
    if (ctx.migrated?.source === 'single_pattern' && Array.isArray(parsed.activeSteps)) {
      const steps = formatPreviewSteps(parsed.activeSteps);
      if (steps) {
        rows.push({
          label: String(parsed.name || parsed.titre || 'Motif').slice(0, 8),
          steps
        });
      }
    } else {
      for (const entry of ctx.trackEntries) {
        if (rows.length >= 3) break;
        const steps = resolveTrackPreviewSteps(entry, ctx.resolvedTimeSigs);
        if (steps) {
          rows.push({ label: entry.track.displayName.slice(0, 8), steps });
        }
      }
    }
  }

  if (rows.length > 0 || typeof piece?.tablature !== 'string') {
    return { rows };
  }

  const textLines = piece.tablature
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !TAB_HEADER_RE.test(line));
  const pipeLines = textLines.filter((line) => line.includes('|'));
  const chosen = (pipeLines.length > 0 ? pipeLines : textLines).slice(0, 3);

  return {
    rows: chosen.map((line) => {
      const pipeIdx = line.indexOf('|');
      if (pipeIdx === -1) return { label: '', steps: line.slice(0, 28) };
      const prefix = line.slice(0, pipeIdx).replace(/\d+\/\d+/g, '').trim();
      const grid = line.slice(pipeIdx + 1).replace(/\|.*$/, '').replace(/\s+/g, ' ').trim();
      return { label: prefix.slice(0, 8), steps: grid.slice(0, 22) };
    })
  };
}

/**
 * Extrait la liste dédoublonnée des familles/instruments percussifs du preset Sequenciador et le tempo.
 */
export function extractBaquePreview(piece) {
  const { percussionTracks } = resolvePercussionTablatureContext(piece?.preset?.parsedData, {
    checkLabelRegex: true
  });
  const families = new Set();

  for (const track of percussionTracks) {
    const rawLabel = track.displayName;
    const matchedRule = FAMILY_RULES.find((rule) => rule.re.test(rawLabel));
    if (matchedRule) {
      families.add(matchedRule.label);
    } else {
      const cleaned = rawLabel.replace(/\s+\d+$/, '').trim();
      if (cleaned) {
        families.add(cleaned.charAt(0).toUpperCase() + cleaned.slice(1));
      }
    }
  }

  const bpm =
    piece?.activeBpm ||
    piece?.bpm ||
    piece?.preset?.bpm ||
    piece?.preset?.parsedData?.bpm ||
    piece?.preset?.parsedData?.metadata?.bpm ||
    null;

  return { instruments: Array.from(families), bpm };
}
