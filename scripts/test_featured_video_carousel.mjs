import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  normalizeVideoALaUne,
  buildVideoALaUneSavePayload,
  hasActiveFeaturedVideo
} from '../src/utils/videoALaUneConfigHelper.js';
import { buildConfigSectionSavePayload } from '../src/utils/associationConfigSavePayloadHelper.js';
import { resolveCanEditFeaturedVideo } from '../src/components/dashboard/dashboardWidgetVisibilityUtils.js';

const require = createRequire(import.meta.url);
const {
  parseYoutubeAtomFeedXml,
  decodeXmlEntities
} = require('../functions/helpers/youtubePlaylistResolverHelper.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

/** Aplatit récursivement les clés d'un objet de traductions en chemins pointés. */
function collectLocaleKeyPaths(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) keys.push(...collectLocaleKeyPaths(v, full));
    else keys.push(full);
  }
  return keys;
}

/** Vérifie qu'aucune valeur `undefined` ne subsiste dans un objet récursivement. */
function assertNoUndefinedDeep(value, label = 'root') {
  assert.notStrictEqual(value, undefined, `Valeur undefined interdite dans ${label}`);
  if (Array.isArray(value)) value.forEach((entry, idx) => assertNoUndefinedDeep(entry, `${label}[${idx}]`));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) assertNoUndefinedDeep(v, `${label}.${k}`);
  }
}

console.log('=== 🧪 CERTIFICATION CARROUSEL « RUBAN CINÉMA », HYBRIDE RSS & SSOT videoALaUne ===');

// 1. Rétrocompatibilité legacy, épinglage, dédoublonnage & maxItems
const legacy = normalizeVideoALaUne({ active: true, titre: "Stage d'hiver", url: 'https://youtu.be/M7lc1UVf-VE' });
assert.deepEqual(legacy.items, [{ videoId: 'M7lc1UVf-VE', title: "Stage d'hiver", isPinned: true }]);
assert.equal(hasActiveFeaturedVideo(legacy), true);

const merged = normalizeVideoALaUne({
  active: true,
  titre: 'Dernières vidéos',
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
assert.equal(merged.items.length, 2);
assert.equal(merged.items[0].videoId, 'M7lc1UVf-VE');
assert.equal(merged.items[0].isPinned, true);
assert.equal(merged.items[1].videoId, 'aqz-KE-bpKQ');
assert.equal(normalizeVideoALaUne({ maxItems: 99 }).maxItems, 24);
assert.equal(normalizeVideoALaUne({ maxItems: 0 }).maxItems, 1);

const payload = buildVideoALaUneSavePayload({
  active: true,
  titre: 'Ruban playlist',
  playlistUrl: 'https://www.youtube.com/playlist?list=PL1234567890abcd',
  items: [{ videoId: 'aqz-KE-bpKQ', title: 'Extrait 1' }]
});
assertNoUndefinedDeep(payload, 'videoALaUnePayload');
assert.equal(payload.playlistId, 'PL1234567890abcd');
assert.ok(payload.updatedAt.includes('T'));
console.log('  ✅ [PASS] 1. Normalisation SSOT, épinglage, dédoublonnage et zéro undefined.');

// 2. Parseur Atom/RSS XML sans clé API + entités XML + filtrage Private video + maxItems
const sampleFeed = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015">
  <title>Prestations &amp; &quot;Répétitions&quot; d&#39;été</title>
  <entry><yt:videoId>M7lc1UVf-VE</yt:videoId><title>Baque &amp; Parade &lt;Live&gt; &#39;26&#39;</title></entry>
  <entry><yt:videoId>aqz-KE-bpKQ</yt:videoId><title>Private video</title></entry>
  <entry><yt:videoId>ScMzIvxBSi4</yt:videoId><title>&quot;Atelier&quot; rythmique</title></entry>
  <entry><yt:videoId>jNQXAC9IVRw</yt:videoId><title>Troisième entrée tronquée</title></entry>
</feed>`;
assert.equal(decodeXmlEntities('A &amp; B &lt;C&gt; &quot;D&quot; &#39;E&#39;'), 'A & B <C> "D" \'E\'');
const rssParsed = parseYoutubeAtomFeedXml(sampleFeed, 2);
assert.equal(rssParsed.playlistTitle, 'Prestations & "Répétitions" d\'été');
assert.deepEqual(rssParsed.items, [
  { videoId: 'M7lc1UVf-VE', title: "Baque & Parade <Live> '26'" },
  { videoId: 'ScMzIvxBSi4', title: '"Atelier" rythmique' }
]);
console.log('  ✅ [PASS] 2. Parseur Atom/RSS XML sans clé API, entités XML et maxItems conformes.');

// 3. Conservation des sous-clés dans les helpers de sauvegarde
const configOut = buildConfigSectionSavePayload({
  section: 'config-modules',
  formData: { videoALaUne: payload },
  cleanYoutubePlaylists: [],
  uploaded: {}
});
assert.equal(configOut.assocPatch.videoALaUne.playlistId, 'PL1234567890abcd');
assert.equal(configOut.assocPatch.videoALaUne.items.length, 1);
const scopedSrc = fs.readFileSync(path.join(rootDir, 'src/utils/associationSettingsScopedSaveHelper.js'), 'utf8');
assert.ok(scopedSrc.includes('buildVideoALaUneSavePayload'));
assert.ok(!scopedSrc.includes('active: Boolean(formData.videoALaUne?.active)'));
console.log('  ✅ [PASS] 3. Conservation intégrale des sous-clés videoALaUne.');

// 4. Audit statique saveStudioSettings, resolve_youtube_playlist & zéro API interdite
const modalSrc = fs.readFileSync(path.join(rootDir, 'src/components/dashboard/ModalVideoALaUne.jsx'), 'utf8');
const studioSrc = fs.readFileSync(path.join(rootDir, 'src/components/association-settings/blocks/FeaturedVideoStudioBlock.jsx'), 'utf8');
const actionsSrc = fs.readFileSync(path.join(rootDir, 'src/utils/featuredVideoEditorActions.js'), 'utf8');
const callableSrc = fs.readFileSync(path.join(rootDir, 'functions/helpers/commsStudioVitrineCallableHelper.js'), 'utf8');
const demoSimSrc = fs.readFileSync(path.join(rootDir, 'src/demo/demoCommsStudioVitrineSimulator.js'), 'utf8');
for (const [name, src] of [['ModalVideoALaUne.jsx', modalSrc], ['FeaturedVideoStudioBlock.jsx', studioSrc]]) {
  assert.ok(src.includes('useFeaturedVideoEditor'), `${name} doit utiliser useFeaturedVideoEditor`);
  assert.ok(!src.includes('updateDoc') && !src.includes('alert(') && !src.includes('window.confirm(') && !src.includes('console.log('));
}
assert.ok(actionsSrc.includes('saveStudioSettings'));
assert.ok(callableSrc.includes('resolve_youtube_playlist'));
assert.ok(demoSimSrc.includes('resolve_youtube_playlist'));
console.log('  ✅ [PASS] 4. Branchements resolve_youtube_playlist, saveStudioSettings et hygiène statique.');

// 5. RBAC Accueil & Parité i18n stricte 1:1 (FR | PT-BR)
assert.equal(
  resolveCanEditFeaturedVideo({ currentProfile: { role: 'membre', isSimulated: true }, isSimulating: true, isSystemOrSuperAdminOrMestre: false, permissionsMatrice: { studio: ['secretaire'] }, effectiveUserTags: [] }),
  false
);
assert.equal(
  resolveCanEditFeaturedVideo({ currentProfile: { role: 'membre', tags: ['secretaire'] }, isSimulating: false, isSystemOrSuperAdminOrMestre: false, permissionsMatrice: { studio: ['secretaire'] }, effectiveUserTags: ['secretaire'] }),
  true
);
const { fr } = await import('../src/locales/fr.js');
const { pt } = await import('../src/locales/pt.js');
const frKeys = new Set(collectLocaleKeyPaths(fr));
const ptKeys = new Set(collectLocaleKeyPaths(pt));
assert.deepEqual([...frKeys].filter((k) => !ptKeys.has(k)), []);
assert.deepEqual([...ptKeys].filter((k) => !frKeys.has(k)), []);
for (const key of ['lot9Ui.featuredVideoSourceLabel', 'lot9Ui.featuredVideoUniversalLabel', 'lot9Ui.featuredVideoPlaylistUnlistedError']) {
  assert.ok(frKeys.has(key) && ptKeys.has(key), `Clé manquante : ${key}`);
}
console.log(`  ✅ [PASS] 5. RBAC conforme et parité i18n FR | PT-BR exacte 1:1 (${frKeys.size} clés).`);
console.log('=== 🏆 CERTIFICATION CARROUSEL « RUBAN CINÉMA » : 100 % PASS ===');
