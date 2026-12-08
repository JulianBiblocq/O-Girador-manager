/**
 * Suite de tests unitaires — Lot 3 SSOT Organizador :
 * Résolution officielle BPM / Tonalité Troupe, repli preset Sequenciador, normalisation Cantador,
 * protection anti-écrasement en édition, badge Varal et alignement Partition 2 Portées.
 */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  extractSequencerPresetMeta,
  normalizeCantadorToadaPack
} from '../src/utils/sequencerPresetMetaHelper.js';
import { resolveOfficialToadaMeta } from '../src/utils/resolveOfficialToadaMeta.js';
import {
  formatOfficialTonality,
  buildSongOfficialMetaBadgeModel
} from '../src/utils/formatOfficialTonality.js';
import { applyProtectedSongDocumentFields } from '../src/utils/toadaEditPayloadGuard.js';
import { syncSixToadasPresetsToDocs } from '../src/utils/toadaSixPresetsSync.js';
import { buildTwoStaffMeasures } from '../src/utils/vocal-score/stepsToTwoStaffMeasures.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

console.log('🧪 Démarrage des tests SSOT Lot 3 (Toada BPM, Tonalité Troupe, Badge Varal & Anti-écrasement)...');

// 1. Priorité Sequenciador (92 BPM, Ré m) > toada_pack (88 BPM, Do Majeur) > toadaDoc (85 BPM, La mineur)
const presetLinked = {
  id: 'preset_morô_1',
  bpm: 92,
  troupeKey: 'Ré m',
  toadaDocId: 'doc_moro_1',
  parsedData: { metadata: { officialBpm: 92, troupeKey: 'Ré m' } }
};
const packLinked = {
  id: 'pack_moro_1',
  documentId: 'doc_moro_1',
  bpm: 88,
  troupeKey: 'Do Majeur'
};
const toadaDocLinked = {
  id: 'doc_moro_1',
  titre: 'Morô omim má',
  bpmDefaut: 85,
  tonaliteDefaut: 'La mineur',
  lienSequenceurId: 'preset_morô_1',
  cantadorToadaId: 'pack_moro_1'
};

const resPriority = resolveOfficialToadaMeta({
  toadaDoc: toadaDocLinked,
  presetsList: [presetLinked],
  cantadorPacks: [packLinked]
});
assert.strictEqual(resPriority.isLockedBySequenciador, true, 'La Toada liée doit être verrouillée par Sequenciador');
assert.strictEqual(resPriority.officialBpm, 92, 'Sequenciador (92) doit primer sur toada_pack (88) et toadaDoc (85)');
assert.strictEqual(resPriority.officialTonality, 'Ré m', 'Tonalité Sequenciador (Ré m) doit primer');
console.log('  ✅ [1/8] Priorité SSOT Sequenciador > Cantador > Toada validée.');

// 2. Repli sûr : parsedData.metadata.officialBpm (95) gagne sur un ancien data.bpm racine périmé (88)
const legacyPresetRaw = {
  bpm: 88,
  troupeKey: 'Sol Majeur',
  toadaDocId: 'doc_bahia_1'
};
const legacyParsed = {
  bpm: 95,
  metadata: { officialBpm: 95, troupeKey: 'Sol Majeur', toadaDocId: 'doc_bahia_1' }
};
const extractedMeta = extractSequencerPresetMeta(legacyPresetRaw, legacyParsed);
assert.strictEqual(extractedMeta.bpm, 95, 'officialBpm (95) doit écraser un ancien data.bpm racine périmé (88)');
assert.strictEqual(extractedMeta.troupeKey, 'Sol Majeur');
assert.strictEqual(extractedMeta.toadaDocId, 'doc_bahia_1');

const resolvedStaleRoot = resolveOfficialToadaMeta({
  toadaDoc: { id: 'doc_bahia_1', bpmDefaut: 80 },
  presetsList: [{ id: 'preset_bahia', ...legacyPresetRaw, ...extractedMeta, parsedData: legacyParsed }]
});
assert.strictEqual(resolvedStaleRoot.officialBpm, 95);
assert.strictEqual(resolvedStaleRoot.isLockedBySequenciador, true);
console.log('  ✅ [2/8] Repli officialBpm (95) face à data.bpm racine périmé (88) validé.');

// 3. Normalisation Cantador (lecture data.bpm racine & troupeKey)
const normalizedPack = normalizeCantadorToadaPack('pack_abc', {
  bpm: 91,
  troupeKey: 'Fa Majeur',
  project: { timeSignature: '4/4' },
  patterns: [{ id: 'p1' }]
});
assert.strictEqual(normalizedPack.bpm, 91, 'normalizeCantadorToadaPack doit lire data.bpm racine');
assert.strictEqual(normalizedPack.troupeKey, 'Fa Majeur');
console.log('  ✅ [3/8] Normalisation toada_packs (data.bpm racine & troupeKey) validée.');

// 4. Toada non liée à Sequenciador : édition libre conservée, lecture pack > toadaDoc
const freeToada = {
  id: 'doc_free_1',
  bpmDefaut: 82,
  tonaliteDefaut: 'Mi mineur',
  cantadorToadaId: 'pack_free_1'
};
const freePack = { id: 'pack_free_1', bpm: 86, troupeKey: 'La mineur' };
const resFree = resolveOfficialToadaMeta({ toadaDoc: freeToada, cantadorPacks: [freePack] });
assert.strictEqual(resFree.isLockedBySequenciador, false);
assert.strictEqual(resFree.officialBpm, 86);
assert.strictEqual(resFree.officialTonality, 'La mineur');

const freePayload = {};
applyProtectedSongDocumentFields(freePayload, {
  songData: { bpmDefaut: 84, tonaliteDefaut: 'Do Majeur', parolesOriginales: 'Olá' },
  documentToEdit: freeToada,
  isEditMode: true,
  sequencerLock: { isLockedBySequenciador: false }
});
assert.strictEqual(freePayload.bpmDefaut, 84, 'Toada libre : bpmDefaut reste éditable');
assert.strictEqual(freePayload.bpm, 84);
assert.strictEqual('tonaliteDefaut' in freePayload, false, 'tonaliteDefaut ne doit jamais être écrasé en édition');
console.log('  ✅ [4/8] Toada libre non liée Sequenciador et préservation tonaliteDefaut validées.');

// 5. Non-écrasement en mode édition lorsqu'un lien Sequenciador est actif
const lockedPayload = {};
applyProtectedSongDocumentFields(lockedPayload, {
  songData: { bpmDefaut: 70, tonaliteDefaut: 'Do Majeur', parolesOriginales: 'Canto' },
  documentToEdit: { id: 'doc_moro_1', bpmDefaut: 85, tonaliteDefaut: 'La mineur' },
  isEditMode: true,
  sequencerLock: { isLockedBySequenciador: true, linkedSequenceurId: 'preset_morô_1' }
});
assert.strictEqual('bpmDefaut' in lockedPayload, false, 'bpmDefaut ne doit pas être écrit si verrouillé Sequenciador');
assert.strictEqual('bpm' in lockedPayload, false, 'bpm ne doit pas être écrit si verrouillé Sequenciador');
assert.strictEqual('tonaliteDefaut' in lockedPayload, false, 'tonaliteDefaut ne doit jamais être écrit en édition');
assert.strictEqual(lockedPayload.lienSequenceurId, 'preset_morô_1', 'lienSequenceurId issu du répertoire doit être persisté');
console.log('  ✅ [5/8] Garde anti-écrasement payload d\'édition verrouillé Sequenciador validée.');

// 6. Non-écrasement dans syncSixToadasPresetsToDocs quand un BPM ou lien Sequenciador existe
const syncUpdates = [];
await syncSixToadasPresetsToDocs({
  documents: [
    { id: 'd_locked', titre: 'Vou pra Bahia', categorie: 'Toadas', lienSequenceurId: 'seq_1', rawTxtCode: '' },
    { id: 'd_bpm', titre: 'Costa Velha', type: 'song', bpmDefaut: 88, rawTxtCode: '' }
  ],
  updateDocFn: async (id, payload) => syncUpdates.push({ id, payload })
});
assert.strictEqual(syncUpdates.length, 2);
assert.strictEqual('bpm' in syncUpdates[0].payload, false, 'syncSixToadasPresetsToDocs ne doit pas écraser une fiche liée Sequenciador');
assert.strictEqual('bpm' in syncUpdates[1].payload, false, 'syncSixToadasPresetsToDocs ne doit pas écraser un bpmDefaut existant');
console.log('  ✅ [6/8] Garde anti-écrasement syncSixToadasPresetsToDocs validée.');

// 7. Rendu logique des 4 cas du badge Varal (FR | PT-BR)
assert.strictEqual(formatOfficialTonality('Dm', 'fr'), 'Ré mineur');
assert.strictEqual(formatOfficialTonality('Ré m', 'pt'), 'Ré menor');

const caseBoth = buildSongOfficialMetaBadgeModel({ toadaDoc: { bpmDefaut: 92, tonaliteDefaut: 'Ré m' }, locale: 'fr' });
assert.strictEqual(caseBoth.isVisible, true);
assert.strictEqual(caseBoth.combinedText, '♩ 92 BPM • Ré mineur');

const caseBpmOnly = buildSongOfficialMetaBadgeModel({ toadaDoc: { bpmDefaut: 100 }, locale: 'pt' });
assert.strictEqual(caseBpmOnly.isVisible, true);
assert.strictEqual(caseBpmOnly.combinedText, '♩ 100 BPM');

const caseTonalityOnly = buildSongOfficialMetaBadgeModel({ toadaDoc: { tonaliteDefaut: 'C' }, locale: 'pt' });
assert.strictEqual(caseTonalityOnly.isVisible, true);
assert.strictEqual(caseTonalityOnly.combinedText, 'Dó Maior');

const caseEmpty = buildSongOfficialMetaBadgeModel({ toadaDoc: { titre: 'Sans méta' }, locale: 'fr' });
assert.strictEqual(caseEmpty.isVisible, false);
assert.strictEqual(caseEmpty.combinedText, '');
console.log('  ✅ [7/8] Badge Varal (4 combinaisons + bilingue FR/PT-BR) validé.');

// 8. Alignement Partition 2 Portées & parité FR/PT-BR des clés toada
const scoreModel = buildTwoStaffMeasures({
  title: 'Morô',
  bpm: 92,
  troupeKey: 'Ré mineur',
  patterns: [{ id: 'p1', role: 'puxador', measuresCount: 1, mainSteps: [] }]
});
assert.strictEqual(scoreModel.bpm, 92);
assert.strictEqual(scoreModel.keySig.fifths, -1, 'Ré mineur doit produire 1 bémol à la clé');

const requiredToadaKeys = [
  'troupeTonalityLabel',
  'lockedBySequenciadorBadge',
  'lockedByCantadorBadge',
  'bpmLockedBySequenciadorTooltip',
  'tonalityLockedBySequenciadorTooltip',
  'tonalityLockedByCantadorTooltip',
  'tonalityLockedPlaceholder',
  'officialMetaBadgeTooltipSequenciador',
  'officialMetaBadgeTooltipDefault'
];
for (const key of requiredToadaKeys) {
  assert(typeof fr.toada?.[key] === 'string' && fr.toada[key].trim().length > 0, `fr.toada.${key} manquant`);
  assert(typeof pt.toada?.[key] === 'string' && pt.toada[key].trim().length > 0, `pt.toada.${key} manquant`);
}
const checkFiles = [
  'src/utils/sequencerPresetMetaHelper.js',
  'src/utils/resolveOfficialToadaMeta.js',
  'src/hooks/useToadaSequencerLock.js',
  'src/components/varal/SongOfficialMetaBadge.jsx'
];
for (const rel of checkFiles) {
  assert(fs.existsSync(path.resolve(rel)), `${rel} manquant`);
}
console.log('  ✅ [8/8] Alignement Partition 2 Portées et parité FR | PT-BR validés.');
console.log('🏆 TOUS LES TESTS SSOT LOT 3 SONT VALIDÉS AVEC SUCCÈS !');
