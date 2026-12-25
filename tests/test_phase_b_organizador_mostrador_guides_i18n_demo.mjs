/**
 * Test de contrat Phase B — Organizador & Mostrador :
 * 1. Domaine canonique, route /membres, suppression `{ language } = useTranslation()` & Grammaire Vocale v2
 * 2. Parité 1:1 fr.js === pt.js, nettoyage Règle 0 / Manager / Pôle Vitrine Publique & code mort
 * 3. Mode Démo 100 % hors-ligne (`?capture=1`, `?persona=`, fonts/ytimg, logos séparés, docs locaux, events)
 * 4. Double référentiel `src/data/guide/` (or-01..16 + mo-01..12, Mode Clair uniquement, ponts valides)
 * 5. Garde Workbox PWA `vite.config.js`, headers CORS `/guide/**` sur les 3 cibles `firebase.json` & manuel in-app
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ECOSYSTEM_DOMAINS } from '../src/constants/ecosystemUrls.js';
import { INTERNAL_APP_ROUTE_PREFIXES, resolveInternalDestination } from '../src/utils/megaphoneNavigationUtils.js';
import { resolveLocalizedStudioEquivalence, resolveLocalizedEmojiCategoryLabel } from '../src/config/studioSocialConfig.js';
import { buildDemoAssociationSeed } from '../src/demo/seeds/demoAssociationSeed.js';
import { buildDemoEventsSeed } from '../src/demo/seeds/demoEventsSeed.js';
import { getActiveDemoPersonaKey } from '../src/demo/demoPersonaHelper.js';
import { ORGANIZADOR_ALL_GUIDE_CARDS, ORGANIZADOR_GUIDE_POLES, MOSTRADOR_ALL_GUIDE_CARDS, MOSTRADOR_GUIDE_POLES } from '../src/data/guide/index.js';
import { ECOSYSTEM_BRIDGES_BY_ANCHOR } from '../../o-girador-orquestrador/src/data/ecosystem/ecosystemBridges.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const readText = (rel) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (/\.(js|jsx|mjs)$/i.test(entry.name)) out.push(full);
  }
  return out;
}

function collectLeafKeys(obj, prefix = '', out = new Set()) {
  for (const [k, v] of Object.entries(obj || {})) {
    const keyPath = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) collectLeafKeys(v, keyPath, out);
    else out.add(keyPath);
  }
  return out;
}

function collectLeafValues(obj, out = []) {
  for (const v of Object.values(obj || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) collectLeafValues(v, out);
    else if (typeof v === 'string') out.push(v);
  }
  return out;
}

// 1. Domaine canonique, /membres, { language } = useTranslation() & Grammaire Vocale v2
assert.equal(ECOSYSTEM_DOMAINS.hub, 'https://o-girador.com');
assert.equal(ECOSYSTEM_DOMAINS.orquestrador, 'https://o-girador.com');
assert.equal(readText('src/components/public/VitrineRouteShell.jsx').includes('www.o-girador.com'), false);
assert.equal(readText('src/hooks/useTenantResolver.js').includes('www.o-girador.com'), true);
assert.ok(INTERNAL_APP_ROUTE_PREFIXES.includes('/membres') && INTERNAL_APP_ROUTE_PREFIXES.includes('/members'));
assert.equal(resolveInternalDestination('/membres')?.tabId, 'export-annu');
assert.equal(resolveInternalDestination('/members?tab=trombinoscope')?.tabId, 'trombinoscope');

for (const file of walkFiles(path.join(rootDir, 'src'))) {
  const txt = fs.readFileSync(file, 'utf8');
  assert.equal(/\{\s*[^}]*\blanguage\b[^}]*\}\s*=\s*useTranslation/.test(txt), false, `language destructuré dans ${path.relative(rootDir, file)}`);
}

const legendText = readText('src/components/documents/toada/ToadaLegendModal.jsx');
for (const key of ['restBadge', 'holdBadge', 'syllableBadge', 'elisionBadge', 'tieBadge']) {
  assert.ok(legendText.includes(`toada.legendV2.${key}`), `Clé manquante ${key} dans ToadaLegendModal`);
}
for (const dict of [fr, pt]) {
  assert.ok(dict.toada.legendV2.restBadge.includes('0') && dict.toada.legendV2.restBadge.includes('𝄽'));
  assert.ok(dict.toada.legendV2.holdBadge.includes('_'));
  assert.ok(dict.toada.legendV2.syllableBadge.includes('-') && dict.toada.legendV2.syllableBadge.includes('<u>'));
  assert.ok(dict.toada.legendV2.elisionBadge.includes("'"));
  assert.ok(dict.toada.legendV2.tieBadge.includes('/'));
}

const stampSrc = readText('src/components/InstrumentStampSVG.jsx');
for (const tok of ['INSTRUMENTO', 'CANTO', 'DANÇA', 'COSTURA']) assert.ok(stampSrc.includes(tok), `Stamp PT-BR manquant: ${tok}`);
assert.ok(resolveLocalizedStudioEquivalence({ id: 'eq-3' }, 'pt').avoid.includes('Canção'));
assert.equal(resolveLocalizedEmojiCategoryLabel({ id: 'nature', label: 'Éléments' }, 'pt'), 'Elementos & Natureza');
assert.ok(readText('src/components/studio/StudioWritingGuide.jsx').includes('resolveLocalizedStudioEquivalence'));

// 2. Parité 1:1 fr.js === pt.js, Règle 0 & code mort
const frKeys = collectLeafKeys(fr);
const ptKeys = collectLeafKeys(pt);
const onlyFr = [...frKeys].filter((k) => !ptKeys.has(k));
const onlyPt = [...ptKeys].filter((k) => !frKeys.has(k));
assert.equal(onlyFr.length, 0, `Clés uniquement FR: ${onlyFr.slice(0, 5).join(', ')}`);
assert.equal(onlyPt.length, 0, `Clés uniquement PT: ${onlyPt.slice(0, 5).join(', ')}`);
for (const val of [...collectLeafValues(fr), ...collectLeafValues(pt)]) {
  assert.equal(/\bManager\b/.test(val), false, `Terme legacy Manager dans valeur locale: ${val}`);
}
const vitrineGuide1 = readText('src/config/pole-guides/vitrineGuidesPart1.js');
assert.equal(/Pôle Vitrine Publique|Polo Vitrine Pública/.test(vitrineGuide1), false);
assert.equal(readText('src/components/PublicThemeProvider.jsx').includes('PublicThemeDemoWidget'), false);
assert.equal(fs.existsSync(path.join(rootDir, 'src/utils/ecosystemUrls.js')), false);

// 3. Mode Démo 100 % hors-ligne & enrichissement Mostrador
assert.ok(readText('src/utils/captureModeUtils.js').includes('isCaptureMode'));
for (const rel of [
  'src/components/guided-tour/WelcomeTourModal.jsx',
  'src/components/ReloadPrompt.jsx',
  'src/components/annonces/AnnoncePushBanner.jsx',
  'src/components/demo/DemoTopBanner.jsx'
]) {
  assert.ok(readText(rel).includes('isCaptureMode'), `isCaptureMode manquant dans ${rel}`);
}
const prevWin = globalThis.window;
globalThis.window = { location: { search: '?persona=bureau&capture=1' } };
assert.equal(getActiveDemoPersonaKey(), 'bureau');
globalThis.window = prevWin;

assert.ok(readText('src/hooks/usePublicTheme.js').includes('!isDemoMode() && !isCaptureMode()'));
assert.ok(readText('src/utils/youtubeService.js').includes('getDemoVideoPosterDataUri'));
assert.ok(fs.existsSync(path.join(rootDir, 'public/brandings/logo-nachuva-pur.svg')));
const pureLogoSvg = readText('public/brandings/logo-nachuva-pur.svg');
assert.equal(/O GIRADOR/i.test(pureLogoSvg), false, 'logo-nachuva-pur.svg ne doit pas contenir O GIRADOR');

const [demoAssoc] = buildDemoAssociationSeed();
assert.equal(demoAssoc.branding.logoUrl, '/brandings/logo-nachuva-pur.svg');
assert.equal(demoAssoc.publicTheme.logoUrl, '/brandings/logo-nachuva-pur.svg');
assert.equal(demoAssoc.branding.combinedLogoUrl, '/brandings/logo-nachuva-girador.svg');
for (const docKey of ['dossierPresentationUrl', 'ficheTechniqueUrl', 'planSceneUrl', 'kitPresseUrl']) {
  const relDoc = demoAssoc.publicTheme[docKey];
  assert.ok(relDoc && relDoc.startsWith('/demo-docs/'), `${docKey} doit pointer vers /demo-docs/`);
  assert.ok(fs.existsSync(path.join(rootDir, 'public', relDoc)), `Fichier démo manquant: ${relDoc}`);
}
assert.ok(Object.values(demoAssoc.publicTheme.socialLinks || {}).filter(Boolean).length >= 3);

const todayStr = new Date().toISOString().split('T')[0];
const { events } = buildDemoEventsSeed();
const pubUpcoming = events.filter((e) => e.isPublic && e.date >= todayStr);
const pubPast = events.filter((e) => e.isPublic && e.date < todayStr);
assert.ok(pubUpcoming.length >= 2, `Attendu >= 2 prestations publiques à venir, obtenu ${pubUpcoming.length}`);
assert.ok(pubPast.length >= 2, `Attendu >= 2 prestations publiques passées, obtenu ${pubPast.length}`);

for (const rel of ['src/components/public/VitrineRouteShell.jsx', 'src/components/PublicHome.jsx', 'src/components/public/PublicEventCard.jsx']) {
  assert.equal(readText(rel).includes('organizador-wallpaper-layer'), false, `Fuite wallpaper dans ${rel}`);
}

// 4. Double référentiel src/data/guide/ (or-01..16 + mo-01..12, Mode Clair uniquement, ponts valides)
const validateBook = (cards, poles, expectedIds, videoIds) => {
  assert.equal(cards.length, expectedIds.length);
  assert.deepEqual(cards.map((c) => c.id), expectedIds);
  assert.ok(poles.some((p) => p.id === 'panorama'));
  for (const card of cards) {
    assert.ok(card.title.fr && card.title.pt && card.goal.fr && card.goal.pt && card.tip.fr && card.tip.pt);
    assert.equal(card.steps.fr.length, card.steps.pt.length);
    assert.equal(card.media.urlDark, undefined, `${card.id} ne doit pas exposer urlDark`);
    const expectedKind = videoIds.has(card.id) ? 'video' : 'image';
    const expectedExt = expectedKind === 'video' ? '.webm' : '.webp';
    assert.equal(card.media.kind, expectedKind, `${card.id} kind invalide`);
    assert.equal(card.media.urlLight, `/guide/${card.id}-light${expectedExt}`);
    if (card.bridgeId) assert.ok(ECOSYSTEM_BRIDGES_BY_ANCHOR[card.bridgeId], `bridgeId inconnu: ${card.bridgeId}`);
    if (card.bridgeAlias) assert.ok(ECOSYSTEM_BRIDGES_BY_ANCHOR[card.bridgeAlias], `bridgeAlias inconnu: ${card.bridgeAlias}`);
  }
};
validateBook(ORGANIZADOR_ALL_GUIDE_CARDS, ORGANIZADOR_GUIDE_POLES, Array.from({ length: 16 }, (_, i) => `or-${String(i + 1).padStart(2, '0')}`), new Set(['or-01', 'or-04', 'or-10', 'or-13']));
validateBook(MOSTRADOR_ALL_GUIDE_CARDS, MOSTRADOR_GUIDE_POLES, Array.from({ length: 12 }, (_, i) => `mo-${String(i + 1).padStart(2, '0')}`), new Set(['mo-01', 'mo-04', 'mo-09']));

// 5. Workbox PWA, CORS firebase.json & Manuel In-App
const viteCfg = readText('vite.config.js');
assert.ok(viteCfg.includes("globIgnores: ['**/guide/**']"));
assert.ok(viteCfg.includes('/^\\/guide\\//'));
const fb = JSON.parse(readText('firebase.json'));
for (const targetName of ['organizador', 'organizador-legacy', 'mostrador']) {
  const site = fb.hosting.find((h) => h.target === targetName);
  assert.ok(site, `Cible manquante ${targetName}`);
  const rootIdx = site.headers.findIndex((h) => h.source === '/**');
  const guideIdx = site.headers.findIndex((h) => h.source === '/guide/**');
  assert.ok(rootIdx >= 0 && guideIdx > rootIdx, `/guide/** doit suivre /** sur ${targetName}`);
  const hdrMap = Object.fromEntries(site.headers[guideIdx].headers.map((x) => [x.key, x.value]));
  assert.equal(hdrMap['Access-Control-Allow-Origin'], '*');
  assert.equal(hdrMap['Cache-Control'], 'public, max-age=31536000, immutable');
}
assert.ok(readText('src/components/guide-manual/InteractiveManualModal.jsx').includes('openGuidedToursLauncher'));
assert.ok(readText('src/components/LayoutShell.jsx').includes('InteractiveManualButton'));

console.log('✅ Phase B (Organizador & Mostrador) : toutes les assertions de contrat sont PASS !');
