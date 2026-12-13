/**
 * Suite de vérification automatisée — Lot 2 / Palier 2B :
 * 1. Zéro appel alert() natif dans les 9 fichiers ciblés du périmètre Lot 2.
 * 2. Ouverture Multi-Univers (absence de listes/icônes Maracatu codées en dur + tests helper).
 * 3. Internationalisation effective (`useTranslation`) sur les 9 composants ciblés.
 * 4. Parité stricte 1:1 des clés FR / PT-BR dans src/locales/fr.js et src/locales/pt.js (0 clé orpheline, 0 doublon).
 * 5. Hygiène CSS Thème (variables sémantiques au lieu de hex codés en dur).
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

console.log('=== [TEST LOT 2B] Multi-Univers, Zéro alert(), Bilinguisme FR/PT-BR & Hygiène CSS ===');

// ---------------------------------------------------------------------------
// 1. Zéro appel alert() natif dans les 9 fichiers ciblés du Lot 2
// ---------------------------------------------------------------------------
const NO_ALERT_FILES = [
  'src/components/event-details/EventReportSection.jsx',
  'src/components/AdminExport.jsx',
  'src/components/ReunionManager.jsx',
  'src/hooks/useVaralData.js',
  'src/components/ReunionAgendaManager.jsx',
  'src/components/agenda/BatchRehearsalModal.jsx',
  'src/components/directory/ManualMemberModal.jsx',
  'src/components/event-details/EventReportVoteSection.jsx',
  'src/utils/adminDirectoryExportUtils.js'
];

const ALERT_CALL_REGEX = /(?:^|[^a-zA-Z0-9_$.])(?:window\.)?alert\s*\(/m;
for (const file of NO_ALERT_FILES) {
  const content = readSrc(file);
  assert.equal(
    ALERT_CALL_REGEX.test(content),
    false,
    `Appel alert() natif encore présent dans ${file}`
  );
}
console.log(`✅ 1. Zéro appel alert() natif vérifié sur les ${NO_ALERT_FILES.length} fichiers ciblés.`);

// ---------------------------------------------------------------------------
// 2. Absence de listes / icônes Maracatu codées en dur dans les 6 composants UI
// ---------------------------------------------------------------------------
const MULTI_UNIVERSE_CHECKS = [
  {
    file: 'src/components/directory/ManualMemberModal.jsx',
    forbidden: ['DEFAULT_PUPITRES', '"Alfaia"', "'Alfaia'", '🥁 Percussion', '💃 Danse']
  },
  {
    file: 'src/components/agenda/ReunionPollSlotsEditor.jsx',
    forbidden: ["'Alfaia'", '"Alfaia"', "'Gonguê'", "'Agbê'"]
  },
  {
    file: 'src/components/agenda/ImportAgendaModal.jsx',
    forbidden: ['Baque de', 'Alfaia', 'Maracatu']
  },
  {
    file: 'src/components/studio/StudioEventsManager.jsx',
    forbidden: ['/icones/alfaia.svg', 'Percussion / Danse']
  },
  {
    file: 'src/components/studio/EventsDataGridRow.jsx',
    forbidden: ['/icones/alfaia.svg']
  },
  {
    file: 'src/components/admin/AdminDirectoryMemberRow.jsx',
    forbidden: ["? '💃' : '🥁'", "?'💃':'🥁'"]
  }
];

for (const { file, forbidden } of MULTI_UNIVERSE_CHECKS) {
  const content = readSrc(file);
  for (const token of forbidden) {
    assert.equal(
      content.includes(token),
      false,
      `Référence Maracatu codée en dur « ${token} » détectée dans ${file}`
    );
  }
}

// Tests unitaires du helper associationSectionsHelper.js & varalClassificationUtils.js
const sectionsHelper = await import(pathToFileURL(path.join(ROOT, 'src/utils/associationSectionsHelper.js')).href);
const varalUtils = await import(pathToFileURL(path.join(ROOT, 'src/utils/varalClassificationUtils.js')).href);

const emptyRes = sectionsHelper.resolveAssociationSections({});
assert.deepEqual(emptyRes.sections, [], 'Une association sans sections configurées doit retourner un tableau vide');
assert.equal(emptyRes.hasConfiguredSections, false);

const choirRes = sectionsHelper.resolveAssociationSections({
  sections: ['Soprano', 'Alto', 'Ténor', 'Basse']
});
assert.deepEqual(choirRes.sections, ['Soprano', 'Alto', 'Ténor', 'Basse']);
assert.equal(choirRes.hasConfiguredSections, true);

assert.equal(sectionsHelper.resolveSectionBadgeIcon('Soprano'), '🎤');
assert.equal(sectionsHelper.resolveSectionBadgeIcon('Danse contemporaine'), '🎭');
assert.equal(sectionsHelper.resolveSectionBadgeIcon('Trompette'), '🏷️');

assert.equal(
  varalUtils.resolveDefaultVaralCategory([{ id: 'Partitions', nom: 'Partitions', actif: true }], 'Toadas'),
  'Partitions',
  'La première corde active personnalisée doit primer sur Toadas'
);
assert.equal(
  varalUtils.resolveDefaultVaralCategory([], 'Toadas'),
  'Toadas',
  'Le repli Toadas doit rester compatible si aucune corde personnalisée n’est fournie'
);
console.log('✅ 2. Ouverture Multi-Univers vérifiée (0 liste Maracatu en dur + tests helpers PASS).');

// ---------------------------------------------------------------------------
// 3. Présence effective de useTranslation dans les 9 composants nouvellement traduits
// ---------------------------------------------------------------------------
const I18N_COMPONENTS = [
  'src/components/ReunionAgendaManager.jsx',
  'src/components/ReunionViewModal.jsx',
  'src/components/directory/ManualMemberModal.jsx',
  'src/components/onboarding/HubSetupWizard.jsx',
  'src/components/agenda/BatchRehearsalModal.jsx',
  'src/components/agenda/ImportAgendaModal.jsx',
  'src/components/event-details/EventReportVoteSection.jsx',
  'src/components/event-details/ReportValidatorsSelector.jsx',
  'src/components/agenda/ReunionPrivacyBadge.jsx'
];

for (const file of I18N_COMPONENTS) {
  const content = readSrc(file);
  assert.equal(
    content.includes('useTranslation'),
    true,
    `useTranslation manquant dans ${file}`
  );
  assert.equal(
    /\bt\s*\(/.test(content),
    true,
    `Aucun appel t(...) trouvé dans ${file}`
  );
}
console.log(`✅ 3. useTranslation & appels t(...) vérifiés sur les ${I18N_COMPONENTS.length} composants nouvellement traduits.`);

// ---------------------------------------------------------------------------
// 4. Parité stricte 1:1 FR / PT-BR & zéro clé dupliquée écrasante dans lot2
// ---------------------------------------------------------------------------
const frMod = await import(pathToFileURL(path.join(ROOT, 'src/locales/fr.js')).href);
const ptMod = await import(pathToFileURL(path.join(ROOT, 'src/locales/pt.js')).href);

const flattenKeys = (obj, prefix = '') => {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
};

const frKeys = new Set(flattenKeys(frMod.fr));
const ptKeys = new Set(flattenKeys(ptMod.pt));

const missingInPt = [...frKeys].filter((k) => !ptKeys.has(k));
const missingInFr = [...ptKeys].filter((k) => !frKeys.has(k));

assert.equal(
  missingInPt.length,
  0,
  `Clés présentes dans fr.js mais absentes dans pt.js (${missingInPt.length}) : ${missingInPt.slice(0, 10).join(', ')}`
);
assert.equal(
  missingInFr.length,
  0,
  `Clés présentes dans pt.js mais absentes dans fr.js (${missingInFr.length}) : ${missingInFr.slice(0, 10).join(', ')}`
);

const frLot2Keys = flattenKeys(frMod.fr.lot2, 'lot2');
const ptLot2Keys = flattenKeys(ptMod.pt.lot2, 'lot2');
assert.equal(frLot2Keys.length, ptLot2Keys.length);
assert.ok(frLot2Keys.length >= 200, `Le namespace lot2 doit contenir >= 200 clés (actuel: ${frLot2Keys.length})`);

// Vérification zéro clé dupliquée dans le bloc lot2 de fr.js et pt.js
const checkNoDuplicateKeysInLot2Block = (filePath) => {
  const text = readSrc(filePath);
  const idx = text.lastIndexOf('lot2:');
  assert.ok(idx !== -1, `Bloc lot2 introuvable dans ${filePath}`);
  const block = text.slice(idx);
  const stack = [new Set()];
  for (const rawLine of block.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//')) continue;
    const openMatch = line.match(/^([a-zA-Z0-9_]+)\s*:\s*\{/);
    if (openMatch) {
      const key = openMatch[1];
      assert.equal(stack[stack.length - 1].has(key), false, `Clé objet dupliquée '${key}' dans lot2 (${filePath})`);
      stack[stack.length - 1].add(key);
      stack.push(new Set());
      continue;
    }
    const leafMatch = line.match(/^([a-zA-Z0-9_]+)\s*:/);
    if (leafMatch) {
      const key = leafMatch[1];
      assert.equal(stack[stack.length - 1].has(key), false, `Clé feuille dupliquée '${key}' dans lot2 (${filePath})`);
      stack[stack.length - 1].add(key);
    }
    if (line.startsWith('}')) {
      stack.pop();
    }
  }
};
checkNoDuplicateKeysInLot2Block('src/locales/fr.js');
checkNoDuplicateKeysInLot2Block('src/locales/pt.js');
console.log(`✅ 4. Parité stricte 1:1 FR/PT-BR vérifiée (${frKeys.size} clés totales, ${frLot2Keys.length} clés lot2, 0 doublon).`);

// ---------------------------------------------------------------------------
// 5. Hygiène CSS Thème sur les composants nettoyés
// ---------------------------------------------------------------------------
const CSS_CLEAN_FILES = [
  'src/components/onboarding/HubSetupWizard.jsx',
  'src/components/secretariat/SecretariatDocuments.jsx',
  'src/components/secretariat/SecretariatExternalLinksCard.jsx',
  'src/components/agenda/ReunionPollSlotsEditor.jsx',
  'src/components/ReunionAgendaManager.jsx',
  'src/components/agenda/BatchRehearsalModal.jsx'
];
const FORBIDDEN_HEX = ['#c05621', '#2d6a4f', '#8b2a1a', '#f4ecd8', '#181716'];
for (const file of CSS_CLEAN_FILES) {
  const lower = readSrc(file).toLowerCase();
  for (const hex of FORBIDDEN_HEX) {
    assert.equal(lower.includes(hex), false, `Couleur hexadécimale codée en dur ${hex} trouvée dans ${file}`);
  }
}
console.log(`✅ 5. Hygiène CSS Thème vérifiée sur les ${CSS_CLEAN_FILES.length} fichiers ciblés.`);
console.log('\n🎉 TOUS LES TESTS LOT 2 / PALIER 2B SONT PASSÉS AVEC SUCCÈS !');
