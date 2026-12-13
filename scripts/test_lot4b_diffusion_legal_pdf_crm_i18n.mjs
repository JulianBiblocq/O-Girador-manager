/**
 * Suite de tests de validation — Lot 4 / Palier 4B :
 * Pôle Diffusion — PDF légaux (devis, facture, contrat), CRM câblé, lecture seule et parité i18n FR / PT-BR.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));

let passed = 0;
let total = 0;
async function test(name, fn) {
  total += 1;
  await fn();
  passed += 1;
  console.log(`✅ ${name}`);
}

const diffusionFiles = walk('src/components/diffusion').filter((f) => /\.jsx?$/.test(f));
const { fr } = await import('../src/locales/fr.js');
const { pt } = await import('../src/locales/pt.js');
const lookup = (dict, key) => key.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), dict);
const flatten = (obj, prefix = '') => Object.entries(obj).flatMap(([k, v]) => (
  v && typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`]
));

await test('1.1 Zéro alert() et zéro mojibake dans src/components/diffusion/**', () => {
  const mojibake = [/Ã©/, /Ã /, /â‚¬/, /\uFFFD/];
  for (const file of diffusionFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(!/\balert\(/.test(content), `alert() interdit : ${file}`);
    for (const pattern of mojibake) assert.ok(!pattern.test(content), `Mojibake ${pattern} dans ${file}`);
  }
});

await test('1.2 Aucune couleur hexadécimale en dur dans GigsPipelineManager et ses barres', () => {
  for (const rel of ['GigsPipelineManager', 'GigsPipelineTabsBar', 'GigsPipelineFilterBar']) {
    const content = readSrc(`src/components/diffusion/${rel}.jsx`);
    assert.ok(!/#[0-9a-fA-F]{6}\b/.test(content), `Hex en dur dans ${rel}`);
  }
});

await test('2.1 GIG_STATUSES : source unique, ré-exportée par GigFormModal et GigsPipelineManager', () => {
  assert.ok(readSrc('src/config/gigStatuses.js').includes('export const GIG_STATUSES'));
  assert.ok(readSrc('src/components/diffusion/GigFormModal.jsx').includes("export { GIG_STATUSES } from '../../config/gigStatuses'"));
  const manager = readSrc('src/components/diffusion/GigsPipelineManager.jsx');
  assert.ok(manager.includes("from '../../config/gigStatuses'"));
});

await test('3.1 PDF légaux : signatures, mentions et numérotation CTR-YYYY-0001', async () => {
  const contract = readSrc('src/utils/contractPdfGenerator.js');
  const invoice = readSrc('src/utils/invoicePdfGenerator.js') + readSrc('src/utils/invoicePdfPaymentBlocks.js');
  assert.ok(/signature/i.test(contract), 'Le contrat PDF doit gérer les signatures');
  assert.ok(/iban/i.test(invoice), 'La facture PDF doit afficher les coordonnées bancaires');
  assert.ok(fs.existsSync('src/utils/pdfImageLoader.js'), 'Chargeur d\'images PDF requis');
  const { formatBillingNumber } = await import('../src/utils/billingSequenceService.js');
  assert.match(formatBillingNumber('contrat', 2026, 1), /^CTR-2026-0001$/);
});

await test('4.1 CRM câblé : relance, création de prestation et readOnly', () => {
  const manager = readSrc('src/components/diffusion/GigsPipelineManager.jsx');
  const crm = readSrc('src/components/diffusion/DiffusionContactsManager.jsx');
  assert.ok(manager.includes('onCreateGigFromContact={handleCreateGigFromContact}'));
  assert.ok(manager.includes('buildGigPrefillFromContact'));
  assert.ok(manager.includes('readOnly={isReadOnly}'));
  assert.ok(crm.includes('GigRelanceEmailModal') && crm.includes('readOnly'));
});

await test('5.1 Parité 1:1 fr.js / pt.js sur diffusion, publicBooking et blocs légaux', () => {
  assert.deepEqual(flatten(fr.diffusion).sort(), flatten(pt.diffusion).sort(), 'diffusion.* non symétrique');
  assert.deepEqual(flatten(fr.publicBooking).sort(), flatten(pt.publicBooking).sort(), 'publicBooking.* non symétrique');
  for (const key of ['settings.identity.bankDetailsBlock', 'vitrine.admin.general.legalInfoBlock', 'studio.communication']) {
    assert.deepEqual(flatten(lookup(fr, key)).sort(), flatten(lookup(pt, key)).sort(), `${key} non symétrique`);
  }
});

await test('5.2 Toutes les clés t(...) statiques des fichiers Diffusion existent en FR et PT-BR', () => {
  const files = [
    ...diffusionFiles,
    'src/config/gigStatuses.js',
    'src/components/public/PublicBookingModal.jsx',
    'src/components/public/PublicBookingFormFields.jsx',
    'src/components/studio/SendContractModal.jsx'
  ];
  const missing = [];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    for (const match of content.matchAll(/\bt\(\s*(['"])([\w.]+)\1/g)) {
      for (const [lang, dict] of [['fr', fr], ['pt', pt]]) {
        if (typeof lookup(dict, match[2]) !== 'string') missing.push(`${lang}:${match[2]}`);
      }
    }
    for (const match of content.matchAll(/labelKey:\s*'([\w.]+)'/g)) {
      if (typeof lookup(fr, match[1]) !== 'string' || typeof lookup(pt, match[1]) !== 'string') missing.push(match[1]);
    }
  }
  assert.deepEqual(missing, []);
});

await test('5.3 Clés dynamiques : types CRM, e-mails devis/facture, étapes, types de booking', () => {
  const sets = [
    ['diffusion.crm.types', ['Festival', 'Carnaval', 'Mairie', 'Salle', 'Prive', 'Autre']],
    ['diffusion.stepper', ['quote', 'option', 'contract', 'invoice', 'paid']],
    ['publicBooking.eventTypes', ['Festival', 'Carnaval', 'Concert', 'Prive', 'Atelier', 'Autre']]
  ];
  for (const [prefix, names] of sets) {
    for (const name of names) {
      assert.equal(typeof lookup(fr, `${prefix}.${name}`), 'string', `fr ${prefix}.${name}`);
      assert.equal(typeof lookup(pt, `${prefix}.${name}`), 'string', `pt ${prefix}.${name}`);
    }
  }
  for (const doc of ['invoice', 'quote']) {
    for (const suffix of ['Subject', 'Body', 'Label', 'History', 'SentTitle', 'ModalTitle']) {
      assert.equal(typeof lookup(fr, `diffusion.email.${doc}${suffix}`), 'string');
      assert.equal(typeof lookup(pt, `diffusion.email.${doc}${suffix}`), 'string');
    }
  }
});

await test('5.4 Lexique : aucun « Bateria » ni « IA » dans les textes Diffusion injectés', () => {
  const payload = JSON.stringify([fr.diffusion, pt.diffusion, fr.publicBooking, pt.publicBooking]);
  assert.ok(!/Bateria/.test(payload));
  assert.ok(!/\bIA\b|Intelligence Artificielle|Inteligência Artificial/.test(payload));
});

console.log(`\n🎉 Lot 4B — ${passed}/${total} tests réussis.`);
