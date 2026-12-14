/**
 * Certification locale : Mostrador i18n (FR | PT-BR), neutralité multi-univers,
 * levée sélective de `notranslate` SSR, Seed Démo bilingue + Bénévoles et Tunnel Viral.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const parser = require('@babel/parser');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');

const { fr } = await import(`file:///${path.join(ROOT, 'src/locales/fr.js').replace(/\\/g, '/')}`);
const { pt } = await import(`file:///${path.join(ROOT, 'src/locales/pt.js').replace(/\\/g, '/')}`);
const { buildDemoAssociationSeed } = await import(`file:///${path.join(ROOT, 'src/demo/seeds/demoAssociationSeed.js').replace(/\\/g, '/')}`);
const { buildDemoEventsSeed } = await import(`file:///${path.join(ROOT, 'src/demo/seeds/demoEventsSeed.js').replace(/\\/g, '/')}`);
const { getDefaultPublicFormules } = await import(`file:///${path.join(ROOT, 'src/utils/recruitmentFormulesDefaults.js').replace(/\\/g, '/')}`);
const { resolveLocalizedField, resolvePublicEventTypeLabel } = await import(`file:///${path.join(ROOT, 'src/utils/publicLocalizedTextHelper.js').replace(/\\/g, '/')}`);
const { computePublicAnonymousShifts } = await import(`file:///${path.join(ROOT, 'src/utils/publicVolunteerUtils.js').replace(/\\/g, '/')}`);
const { applyLocaleToHtml } = require(path.join(ROOT, 'functions/helpers/serveDynamicAppHtmlHelper.js'));
const { BOOKING_I18N, resolveBookingLang } = require(path.join(ROOT, 'functions/helpers/publicBookingHelper.js'));

function walk(dir, exts = /\.(js|jsx)$/) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory() && e.name !== 'node_modules' && e.name !== 'dist') out.push(...walk(f, exts));
    else if (exts.test(e.name)) out.push(f);
  }
  return out;
}

function flattenKeys(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj || {})) {
    const kp = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flattenKeys(v, kp, out);
    else out[kp] = v;
  }
  return out;
}

function visitAst(node, cb) {
  if (!node || typeof node !== 'object') return;
  cb(node);
  for (const k of Object.keys(node)) {
    if (k === 'loc' || k === 'start' || k === 'end') continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach((c) => c && typeof c.type === 'string' && visitAst(c, cb));
    else if (v && typeof v.type === 'string') visitAst(v, cb);
  }
}

// 1. AST : 0 chaîne FR en dur dans les composants publics Mostrador (+ TenantNotFound)
const publicFiles = [
  path.join(ROOT, 'src/components/PublicHome.jsx'),
  path.join(ROOT, 'src/components/TenantNotFound.jsx'),
  ...walk(path.join(ROOT, 'src/components/public'))
];
const allowedBrandRe = /^(O Girador|Mostrador|Organizador|FR|PT|©|✓|✕|❮|❯|➔|↗|←|\d+\s*\/\s*\d+)$/i;
const hardcodedHits = [];
for (const file of publicFiles) {
  const ast = parser.parse(fs.readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['jsx'] });
  visitAst(ast, (n) => {
    if (n.type === 'JSXText') {
      const txt = n.value.replace(/\s+/g, ' ').trim();
      const letters = txt.replace(/[^A-Za-zÀ-ÿ]/g, '');
      if (letters.length >= 2 && !allowedBrandRe.test(txt)) {
        hardcodedHits.push(`${path.relative(ROOT, file)}:${n.loc?.start?.line} -> ${txt}`);
      }
    }
  });
}
assert.deepEqual(hardcodedHits, [], `Chaînes JSX en dur détectées : ${hardcodedHits.join(' | ')}`);

// 2. Parité 1:1 fr.js === pt.js, 0 Fórmula en PT, 0 Maracatú dans src/, neutralité multi-univers
const flatFr = flattenKeys(fr);
const flatPt = flattenKeys(pt);
const missingPt = Object.keys(flatFr).filter((k) => !(k in flatPt));
const extraPt = Object.keys(flatPt).filter((k) => !(k in flatFr));
assert.deepEqual(missingPt, [], `Clés absentes de pt.js : ${missingPt.slice(0, 10).join(', ')}`);
assert.deepEqual(extraPt, [], `Clés absentes de fr.js : ${extraPt.slice(0, 10).join(', ')}`);

const formulaLeaksPt = Object.entries(flatPt)
  .filter(([k, v]) => k.startsWith('vitrine.') && typeof v === 'string' && /\bf[óo]rmulas?\b/i.test(v))
  .map(([k]) => k);
assert.deepEqual(formulaLeaksPt, [], `Gallicisme "Fórmula" résiduel dans pt.js : ${formulaLeaksPt.join(', ')}`);
assert.equal(pt.publicBooking.eyebrow, 'Espaço Contratantes & Produtores');

const srcFiles = walk(path.join(ROOT, 'src'));
const maracatuAccentHits = [];
const alertHits = [];
for (const f of srcFiles) {
  const code = fs.readFileSync(f, 'utf8');
  if (/maracat[úù]/i.test(code)) maracatuAccentHits.push(path.relative(ROOT, f));
  if (/\balert\s*\(/.test(code)) {
    const ast = parser.parse(code, { sourceType: 'unambiguous', plugins: ['jsx'] });
    visitAst(ast, (n) => {
      const isDirect = n.type === 'CallExpression' && n.callee?.type === 'Identifier' && n.callee.name === 'alert';
      const isWin = n.type === 'CallExpression' && n.callee?.type === 'MemberExpression'
        && n.callee.object?.name === 'window' && n.callee.property?.name === 'alert';
      if (isDirect || isWin) alertHits.push(`${path.relative(ROOT, f)}:${n.loc?.start?.line}`);
    });
  }
}
assert.deepEqual(maracatuAccentHits, [], `Orthographe Maracatú invalide : ${maracatuAccentHits.join(', ')}`);
assert.deepEqual(alertHits, [], `Appels alert() détectés dans src/ : ${alertHits.join(', ')}`);

const trFr = (k) => flatFr[k] || k;
const trPt = (k) => flatPt[k] || k;
const sambaFormules = getDefaultPublicFormules(true, trFr, 'samba');
assert.ok(!JSON.stringify(sambaFormules).toLowerCase().includes('maracatu'), 'Formules Samba ne doivent pas mentionner Maracatu');
const maracatuFormules = getDefaultPublicFormules(true, trFr, 'maracatu');
assert.ok(JSON.stringify(maracatuFormules).toLowerCase().includes('maracatu'), 'Formules Maracatu doivent conserver la mention Maracatu');
assert.equal(resolvePublicEventTypeLabel('prestation', trPt), 'Apresentação');

// 3. Levée sélective de notranslate en SSR (Mostrador vs Organizador)
const sampleHtml = '<!doctype html>\n<html lang="fr" translate="no">\n<head>\n  <meta name="google" content="notranslate" />\n  <meta property="og:type" content="website" />\n</head>\n<body></body></html>';
const mostradorHtml = applyLocaleToHtml(sampleHtml, { htmlLang: 'pt-BR', ogLocale: 'pt_BR' }, { allowTranslate: true });
assert.ok(mostradorHtml.includes('translate="yes"'), 'Mostrador SSR doit définir translate="yes"');
assert.ok(!mostradorHtml.includes('notranslate'), 'Mostrador SSR doit retirer meta google notranslate');
const organizadorHtml = applyLocaleToHtml(sampleHtml, { htmlLang: 'fr', ogLocale: 'fr_FR' }, { allowTranslate: false });
assert.ok(organizadorHtml.includes('translate="no"'), 'Organizador SSR doit conserver translate="no"');
assert.ok(organizadorHtml.includes('content="notranslate"'), 'Organizador SSR doit conserver meta google notranslate');

// 4. Seed Démo bilingue + Bénévoles actifs + Tunnel viral + Booking bilingue
const demoAssoc = buildDemoAssociationSeed()[0];
const ptTheme = demoAssoc.publicTheme;
assert.ok(Array.isArray(ptTheme.formulesRecrutement) && ptTheme.formulesRecrutement.length === 3, '3 formules Démo attendues');
assert.equal(resolveLocalizedField(ptTheme, 'publicCatchphrase', 'pt'), 'Quando o baque aquece a garoa');
assert.ok(resolveLocalizedField(ptTheme.formulesRecrutement[0], 'titre', 'pt').includes('Modalidade'));
const fete = buildDemoEventsSeed().events.find((e) => e.id === 'demo_event_fete_maritime');
assert.ok(fete?.imageUrl && fete?.titrePt && fete?.descriptionPt, 'Fête Maritime Démo doit avoir imageUrl + titrePt + descriptionPt');
assert.equal(fete?.publicVolunteerConfig?.enabled, true, 'Appel à bénévoles Démo doit être actif');
const anonShifts = computePublicAnonymousShifts(fete);
assert.equal(anonShifts.length, 3, '3 créneaux bénévoles Démo attendus');
assert.ok(resolveLocalizedField(anonShifts[0], 'nomTache', 'pt').length > 5);

const footerSrc = fs.readFileSync(path.join(ROOT, 'src/components/public/PublicGiradorFooterBar.jsx'), 'utf8');
const bannerSrc = fs.readFileSync(path.join(ROOT, 'src/components/demo/DemoBannerActions.jsx'), 'utf8');
const demoMgrSrc = fs.readFileSync(path.join(ROOT, 'src/demo/demoManager.js'), 'utf8');
assert.ok(footerSrc.includes("getEcosystemUrl(\n    'orquestrador'") || footerSrc.includes("getEcosystemUrl('orquestrador'"));
assert.ok(bannerSrc.includes("getEcosystemUrl('orquestrador', '/?utm_source=demo&utm_medium=banner')"));
assert.ok(!/#[^'"`\s]*\?/.test(bannerSrc) && !/#[^'"`\s]*\?/.test(footerSrc), 'Query string UTM propre sans # devant ?');
assert.ok(demoMgrSrc.includes("getEcosystemUrl('orquestrador', '/?utm_source=demo&utm_medium=exit')"));
assert.equal(resolveBookingLang('pt-BR'), 'pt');
assert.ok(BOOKING_I18N.pt.notifTitle.includes('Mostrador'));

console.log('✅ Tous les contrôles Mostrador i18n, neutralité, notranslate SSR, Démo et tunnel viral ont réussi !');
