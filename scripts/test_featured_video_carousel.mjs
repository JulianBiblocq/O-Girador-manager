import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normalizeVideoALaUne,
  buildVideoALaUneSavePayload,
  hasActiveFeaturedVideo
} from '../src/utils/videoALaUneConfigHelper.js';
import { buildConfigSectionSavePayload } from '../src/utils/associationConfigSavePayloadHelper.js';
import { resolveCanEditFeaturedVideo } from '../src/components/dashboard/dashboardWidgetVisibilityUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

/** Aplatit récursivement les clés d'un objet de traductions en chemins pointés. */
function collectLocaleKeyPaths(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLocaleKeyPaths(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

/** Vérifie qu'aucune valeur `undefined` ne subsiste dans un objet récursivement. */
function assertNoUndefinedDeep(value, label = 'root') {
  assert.notStrictEqual(value, undefined, `Valeur undefined interdite dans ${label}`);
  if (Array.isArray(value)) {
    value.forEach((entry, idx) => assertNoUndefinedDeep(entry, `${label}[${idx}]`));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      assertNoUndefinedDeep(v, `${label}.${k}`);
    }
  }
}

console.log('=== 🧪 CERTIFICATION CARROUSEL « RUBAN CINÉMA » & SSOT videoALaUne ===');

// 1. Rétrocompatibilité legacy, épinglage, dédoublonnage & maxItems
const legacy = normalizeVideoALaUne({
  active: true,
  titre: "Stage d'hiver",
  url: 'https://youtu.be/M7lc1UVf-VE'
});
assert.equal(legacy.items.length, 1, 'Le document legacy doit reconstruire items[0]');
assert.deepEqual(legacy.items[0], {
  videoId: 'M7lc1UVf-VE',
  title: "Stage d'hiver",
  isPinned: true
});
assert.equal(hasActiveFeaturedVideo(legacy), true);

const merged = normalizeVideoALaUne({
  active: true,
  titre: 'Dernières vidéos du groupe',
  url: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
  pinnedVideoTitle: 'Ouverture en tête',
  playlistId: 'PL1234567890abcd',
  maxItems: 2,
  items: [
    { videoId: 'aqz-KE-bpKQ', title: 'Captation 1' },
    { videoId: 'M7lc1UVf-VE', title: 'Doublon playlist' },
    { videoId: 'ScMzIvxBSi4', title: 'Captation 2' }
  ]
});
assert.equal(merged.items.length, 2, 'maxItems=2 doit tronquer les items');
assert.equal(merged.items[0].videoId, 'M7lc1UVf-VE', 'La vidéo épinglée doit être en position 0');
assert.equal(merged.items[0].isPinned, true);
assert.equal(merged.items[0].title, 'Ouverture en tête');
assert.equal(merged.items[1].videoId, 'aqz-KE-bpKQ', 'Le doublon doit être éliminé');
assert.equal(merged.items[1].isPinned, false);

const clampedHigh = normalizeVideoALaUne({ maxItems: 99 });
assert.equal(clampedHigh.maxItems, 24, 'maxItems doit être plafonné à 24');
const clampedLow = normalizeVideoALaUne({ maxItems: 0 });
assert.equal(clampedLow.maxItems, 1, 'maxItems doit être borné au minimum à 1');

const payload = buildVideoALaUneSavePayload({
  active: true,
  titre: 'Ruban playlist',
  playlistUrl: 'https://www.youtube.com/playlist?list=PL1234567890abcd',
  items: [{ videoId: 'aqz-KE-bpKQ', title: 'Extrait 1' }]
});
assertNoUndefinedDeep(payload, 'videoALaUnePayload');
assert.equal(payload.playlistId, 'PL1234567890abcd');
assert.ok(payload.updatedAt.includes('T'), 'updatedAt doit être un horodatage ISO');
assert.equal(hasActiveFeaturedVideo(payload), true, 'Playlist sans URL épinglée doit être active');
console.log('  ✅ [PASS] 1. Normalisation SSOT, épinglage, dédoublonnage et zéro undefined.');

// 2. Conservation complète des sous-clés dans les helpers de sauvegarde
const configOut = buildConfigSectionSavePayload({
  section: 'config-modules',
  formData: { videoALaUne: payload },
  cleanYoutubePlaylists: [],
  uploaded: {}
});
assert.equal(configOut.assocPatch.videoALaUne.playlistId, 'PL1234567890abcd');
assert.equal(configOut.assocPatch.videoALaUne.items.length, 1);

const scopedSrc = fs.readFileSync(path.join(rootDir, 'src/utils/associationSettingsScopedSaveHelper.js'), 'utf8');
assert.ok(scopedSrc.includes('buildVideoALaUneSavePayload'), 'associationSettingsScopedSaveHelper doit déléguer à buildVideoALaUneSavePayload');
assert.ok(!scopedSrc.includes('active: Boolean(formData.videoALaUne?.active)'), 'Zéro troncature legacy dans associationSettingsScopedSaveHelper');
console.log('  ✅ [PASS] 2. Conservation intégrale des sous-clés videoALaUne dans les helpers de sauvegarde.');

// 3. Audit statique ModalVideoALaUne, FeaturedVideoStudioBlock & chaîne saveStudioSettings
const modalSrc = fs.readFileSync(path.join(rootDir, 'src/components/dashboard/ModalVideoALaUne.jsx'), 'utf8');
const studioSrc = fs.readFileSync(path.join(rootDir, 'src/components/association-settings/blocks/FeaturedVideoStudioBlock.jsx'), 'utf8');
const actionsSrc = fs.readFileSync(path.join(rootDir, 'src/utils/featuredVideoEditorActions.js'), 'utf8');
for (const [name, src] of [['ModalVideoALaUne.jsx', modalSrc], ['FeaturedVideoStudioBlock.jsx', studioSrc]]) {
  assert.ok(src.includes('useFeaturedVideoEditor'), `${name} doit utiliser useFeaturedVideoEditor`);
  assert.ok(!src.includes('updateDoc'), `${name} ne doit plus utiliser updateDoc direct`);
  assert.ok(!src.includes('alert('), `${name} ne doit pas utiliser alert()`);
  assert.ok(!src.includes('window.confirm('), `${name} ne doit pas utiliser window.confirm()`);
  assert.ok(!src.includes('console.log('), `${name} ne doit pas utiliser console.log()`);
}
assert.ok(actionsSrc.includes('saveStudioSettings'), 'La persistance doit transiter par saveStudioSettings');
console.log('  ✅ [PASS] 3. Audit statique saveStudioSettings & zéro updateDoc/alert/confirm.');

// 4. Vérification RBAC Accueil (exécutif, délégué Studio, adhérent simulé)
assert.equal(
  resolveCanEditFeaturedVideo({ currentProfile: { role: 'membre', isSimulated: true }, isSimulating: true, isSystemOrSuperAdminOrMestre: false, permissionsMatrice: { studio: ['secretaire'] }, effectiveUserTags: [] }),
  false,
  'Un adhérent simulé ne doit jamais pouvoir éditer À la une'
);
assert.equal(
  resolveCanEditFeaturedVideo({ currentProfile: { role: 'membre', tags: ['secretaire'] }, isSimulating: false, isSystemOrSuperAdminOrMestre: false, permissionsMatrice: { studio: ['secretaire'] }, effectiveUserTags: ['secretaire'] }),
  true,
  'Un membre délégué Studio doit pouvoir éditer À la une'
);
console.log('  ✅ [PASS] 4. Matrice RBAC studio-communication et simulateur de vue conformes.');

// 5. Parité i18n stricte 1:1 (FR | PT-BR)
const { fr } = await import('../src/locales/fr.js');
const { pt } = await import('../src/locales/pt.js');
const frKeys = new Set(collectLocaleKeyPaths(fr));
const ptKeys = new Set(collectLocaleKeyPaths(pt));
const onlyFr = [...frKeys].filter((k) => !ptKeys.has(k));
const onlyPt = [...ptKeys].filter((k) => !frKeys.has(k));
assert.deepEqual(onlyFr, [], `Clés manquantes dans pt.js : ${onlyFr.join(', ')}`);
assert.deepEqual(onlyPt, [], `Clés manquantes dans fr.js : ${onlyPt.join(', ')}`);
assert.ok(frKeys.has('lot9Ui.featuredVideoSourceLabel') && ptKeys.has('lot9Ui.featuredVideoSourceLabel'));
console.log(`  ✅ [PASS] 5. Parité i18n FR | PT-BR exacte 1:1 (${frKeys.size} clés).`);
console.log('=== 🏆 CERTIFICATION CARROUSEL « RUBAN CINÉMA » : 100 % PASS ===');
