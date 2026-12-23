import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  formatDiapasonBadgeLabel,
  formatDiapasonLabel,
  formatPitchHzDecimal,
  sanitizePitchHz,
} from '../src/utils/pitchHzContract.js';
import { buildUnifiedScoreIR } from '../src/utils/score-engine/unifiedScoreModelBuilder.js';
import { resolveVocalProjectMeta } from '../src/utils/vocal-score/vocalPatternStepPrepHelper.js';
import {
  buildFallbackProjectFromRawTxtCode,
  resolveEffectiveReferencePitchHz,
} from '../src/utils/toadaScorePackFetcher.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

console.log('TEST SUITE : LOT 2A — PRÉCISION DÉCIMALE referencePitchHz & BADGE TEMPS RÉEL\n');

// 1. Contrat pitchHzContract : précision décimale sans arrondi entier
assert.equal(sanitizePitchHz(442.5), 442.5);
assert.equal(sanitizePitchHz(442.25), 442.25);
assert.equal(sanitizePitchHz(410), 440);
assert.equal(sanitizePitchHz(470), 440);
assert.equal(formatPitchHzDecimal(444), '444,0');
assert.equal(formatPitchHzDecimal(442.5), '442,5');
assert.equal(formatPitchHzDecimal(442.25), '442,25');
assert.equal(formatDiapasonLabel(442.5, 'fr'), 'La = 442,5 Hz');
assert.equal(formatDiapasonLabel(442.5, 'pt'), 'Lá = 442,5 Hz');
assert.equal(formatDiapasonLabel(444, 'fr'), 'La = 444,0 Hz');
assert.equal(formatDiapasonLabel(440, 'fr'), '');
assert.equal(formatDiapasonLabel(440.04, 'pt'), '');
assert.equal(formatDiapasonBadgeLabel(440, 'fr'), 'La = 440,0 Hz');
assert.equal(formatDiapasonBadgeLabel(442.5, 'pt'), 'Lá = 442,5 Hz');

// 2. Préservation de 442.5 Hz sans Math.round() dans vocalPatternStepPrepHelper & unifiedScoreModelBuilder
const vocalMetaFr = resolveVocalProjectMeta({ title: 'Toada', referencePitchHz: 442.5 }, { lang: 'fr' });
assert.equal(vocalMetaFr.referencePitchHz, 442.5);
assert.equal(vocalMetaFr.diapasonLabel, 'La = 442,5 Hz');
const vocalMetaPt = resolveVocalProjectMeta({ title: 'Toada', referencePitchHz: 442.5 }, { lang: 'pt' });
assert.equal(vocalMetaPt.diapasonLabel, 'Lá = 442,5 Hz');

const vocalPack = {
  title: 'Test 442.5',
  bpm: 96,
  timeSignature: '4/4',
  referencePitchHz: 442.5,
  patterns: [
    {
      id: 'p1',
      role: 'puxador',
      measuresCount: 1,
      hasAnacrusis: false,
      stepsInTroupeKey: true,
      mainSteps: Array.from({ length: 16 }, (_, i) =>
        i === 0 ? { stepIndex: 0, active: true, midiNumber: 62, syllable: 'A' } : { stepIndex: i, active: false, midiNumber: 0 }
      ),
    },
  ],
};
const irFr = buildUnifiedScoreIR({ vocalPack, options: { lang: 'fr' } });
assert.equal(irFr.referencePitchHz, 442.5);
assert.equal(irFr.diapasonLabel, 'La = 442,5 Hz');
const irPt = buildUnifiedScoreIR({ vocalPack, options: { lang: 'pt', referencePitchHz: 446 } });
assert.equal(irPt.referencePitchHz, 446);
assert.equal(irPt.diapasonLabel, 'Lá = 446,0 Hz');

// Vérification statique : zéro Math.round sur referencePitchHz
const builderSrc = readText('src/utils/score-engine/unifiedScoreModelBuilder.js');
const prepSrc = readText('src/utils/vocal-score/vocalPatternStepPrepHelper.js');
assert.ok(!builderSrc.includes('Math.round(Number(options.referencePitchHz'));
assert.ok(!prepSrc.includes('Math.round(Number(src.referencePitchHz'));

// 3. Cascade non destructive toadaScorePackFetcher : options > vocalPack > toadaDoc > piece > troupeBatuqueTuningHz > 440
assert.equal(
  resolveEffectiveReferencePitchHz({
    options: { referencePitchHz: 446 },
    vocalPack: { referencePitchHz: 444 },
    toadaDoc: { referencePitchHz: 443 },
    piece: { referencePitchHz: 442 },
    troupeBatuqueTuningHz: 441,
  }),
  446
);
assert.equal(
  resolveEffectiveReferencePitchHz({
    vocalPack: { referencePitchHz: 444.5 },
    toadaDoc: { referencePitchHz: 443 },
    piece: { referencePitchHz: 442 },
    troupeBatuqueTuningHz: 441,
  }),
  444.5
);
assert.equal(
  resolveEffectiveReferencePitchHz({
    toadaDoc: { referencePitchHz: 443.5 },
    piece: { referencePitchHz: 442 },
    troupeBatuqueTuningHz: 441,
  }),
  443.5
);
assert.equal(
  resolveEffectiveReferencePitchHz({
    piece: { referencePitchHz: 442.5 },
    troupeBatuqueTuningHz: 441,
  }),
  442.5
);
assert.equal(resolveEffectiveReferencePitchHz({ troupeBatuqueTuningHz: 441.5 }), 441.5);
assert.equal(resolveEffectiveReferencePitchHz({}), 440);
assert.equal(buildFallbackProjectFromRawTxtCode({}, {}, 443.5).referencePitchHz, 443.5);

// 4. Câblage InventoryManager -> InventoryHeaderBar -> TroupeDiapasonBadge
const invMgr = readText('src/components/InventoryManager.jsx');
const invHeader = readText('src/components/inventory/InventoryHeaderBar.jsx');
const badgeSrc = readText('src/components/lutherie/TroupeDiapasonBadge.jsx');
assert.ok(invMgr.includes('InventoryHeaderBar'));
assert.ok(invHeader.includes('TroupeDiapasonBadge'));
assert.ok(invHeader.includes("'instruments'") && invHeader.includes("'lutherie'"));
assert.ok(badgeSrc.includes('onSnapshot') && badgeSrc.includes('batuqueTuning'));
assert.ok(badgeSrc.includes('SHOW_AFINADOR') && badgeSrc.includes('return null'));
assert.ok(badgeSrc.includes('unsubscribe()'));

// 5. Parité stricte FR | PT-BR
for (const k of ['troupeDiapasonBadgeTitle', 'openInAfinadorTitle']) {
  assert.ok(fr.inventory[k] && String(fr.inventory[k]).trim(), `Clé FR manquante : inventory.${k}`);
  assert.ok(pt.inventory[k] && String(pt.inventory[k]).trim(), `Clé PT manquante : inventory.${k}`);
}
console.log('✅ Lot 2A Organizador : toutes les assertions passent !');
