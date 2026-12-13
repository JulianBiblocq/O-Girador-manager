/**
 * Suite de tests de validation — Lot 3 / Palier 3B :
 * Purge TreasuryInvoices, zéro alert(), hygiène runtime, multi-univers, multi-devises EUR/BRL,
 * jetons CSS sémantiques et bilinguisme intégral FR / PT-BR (parité 1:1).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const abs = (rel) => path.join(ROOT, rel);
const readSrc = (rel) => fs.readFileSync(abs(rel), 'utf8');

const {
  resolveCurrencyCode,
  getCurrencySymbol,
  formatCurrencyAmount
} = await import('../src/utils/treasuryMathUtils.js');

const { resolveInvoicePdfContext } = await import('../src/utils/invoicePdfI18n.js');
const { buildCotisationsCsvContent, buildKilometricCsvContent } = await import('../src/utils/treasuryCsvBuilders.js');
const { buildLedgerCsvContent } = await import('../src/utils/treasuryLedgerCsv.js');
const { fr } = await import('../src/locales/fr.js');
const { pt } = await import('../src/locales/pt.js');

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`✅ ${name}`);
  passed++;
}

// ---------------------------------------------------------------------------
// 1. Purge sécurisée du module dormant TreasuryInvoices
// ---------------------------------------------------------------------------
await test('1.1 Fichiers orphelins TreasuryInvoices supprimés, invoicePdfGenerator conservé, case facturation retiré', async () => {
  const deletedFiles = [
    'src/components/treasury/TreasuryInvoices.jsx',
    'src/components/treasury/InvoiceFormModal.jsx',
    'src/components/treasury/InvoiceDetailsModal.jsx',
    'src/hooks/useInvoices.js'
  ];
  for (const rel of deletedFiles) {
    assert.equal(fs.existsSync(abs(rel)), false, `${rel} doit être supprimé`);
  }
  assert.equal(fs.existsSync(abs('src/utils/invoicePdfGenerator.js')), true, 'invoicePdfGenerator.js doit être conservé');

  const tmSrc = readSrc('src/components/TreasuryManager.jsx');
  assert.ok(!tmSrc.includes("case 'facturation'"), "TreasuryManager.jsx ne doit plus contenir case 'facturation'");
  assert.ok(!tmSrc.includes('TreasuryInvoices'), 'TreasuryManager.jsx ne doit plus importer TreasuryInvoices');
});

// ---------------------------------------------------------------------------
// 2. Zéro alert(), URL.revokeObjectURL, timers nettoyés, garde cancelled & zéro code mort
// ---------------------------------------------------------------------------
await test('2.1 Zéro appel alert() dans les 10 composants Trésorerie ciblés (+ banques & commandes)', async () => {
  const targets = [
    'src/components/treasury/BankAccountsTracker.jsx',
    'src/components/treasury/TreasuryBankDetailsAccordion.jsx',
    'src/components/treasury/AssociationBankDetailsBox.jsx',
    'src/components/treasury/TreasuryCotisations.jsx',
    'src/components/treasury/TreasuryEventsRow.jsx',
    'src/components/treasury/TreasuryOperations.jsx',
    'src/components/treasury/TreasuryExpenseClaims.jsx',
    'src/components/MemberTreasuryRow.jsx',
    'src/components/WidgetTreasury.jsx',
    'src/components/KilometricReimbursementManager.jsx',
    'src/components/ReportsExports.jsx',
    'src/components/orders/OrderPaymentControls.jsx',
    'src/components/orders/MemberOrdersPaymentAlert.jsx'
  ];
  for (const rel of targets) {
    const src = readSrc(rel);
    assert.equal(/\balert\s*\(/.test(src), false, `Appel alert() interdit détecté dans ${rel}`);
  }
});

await test('2.2 Présence de URL.revokeObjectURL dans les 3 exportateurs CSV, nettoyage timers & garde cancelled', async () => {
  for (const rel of [
    'src/components/ReportsExports.jsx',
    'src/components/treasury/TreasuryCotisations.jsx',
    'src/components/KilometricReimbursementManager.jsx'
  ]) {
    const src = readSrc(rel);
    assert.ok(src.includes('URL.revokeObjectURL('), `${rel} doit appeler URL.revokeObjectURL`);
  }

  // Vérification du nettoyage des timers via hook useFeedbackBanner / useAutoClearFlag (clearTimeout au démontage)
  const hookSrc = readSrc('src/hooks/useFeedbackBanner.js');
  assert.ok(hookSrc.includes('clearTimeout('), 'useFeedbackBanner.js doit nettoyer ses timers avec clearTimeout');

  for (const rel of [
    'src/components/treasury/TreasuryCotisations.jsx',
    'src/components/treasury/TreasuryBankDetailsAccordion.jsx',
    'src/components/treasury/AssociationBankDetailsBox.jsx',
    'src/components/orders/OrderPaymentControls.jsx',
    'src/components/KilometricReimbursementManager.jsx',
    'src/components/treasury/CotisationsBlock.jsx',
    'src/components/treasury/TreasuryExpenseClaims.jsx'
  ]) {
    const src = readSrc(rel);
    assert.ok(!src.includes('setTimeout('), `${rel} ne doit plus laisser de setTimeout brut non nettoyé`);
  }

  // Garde cancelled sur getDoc dans ReportsExports.jsx
  const reportsSrc = readSrc('src/components/ReportsExports.jsx');
  assert.ok(reportsSrc.includes('let cancelled = false') && reportsSrc.includes('cancelled = true'), 'ReportsExports.jsx doit protéger son getDoc par un garde cancelled');

  // Absence des variables mortes signalées + correction resolveMemberOption dans MemberTreasuryRow
  const cotSrc = readSrc('src/components/treasury/TreasuryCotisations.jsx');
  for (const dead of ['_copySuccess', '_handleCopyUrl', '_handleAddOption', '_handleRemoveOption']) {
    assert.ok(!cotSrc.includes(dead), `Variable morte ${dead} encore présente dans TreasuryCotisations.jsx`);
  }
  assert.ok(!readSrc('src/components/WidgetTreasury.jsx').includes('_montantCotisation'), '_montantCotisation supprimé de WidgetTreasury.jsx');
  assert.ok(!readSrc('src/components/KilometricReimbursementManager.jsx').includes('_members'), '_members supprimé de KilometricReimbursementManager.jsx');

  const rowSrc = readSrc('src/components/MemberTreasuryRow.jsx');
  assert.ok(rowSrc.includes('resolveMemberOption(id, optionsCotisation)'), 'MemberTreasuryRow.jsx utilise resolveMemberOption');
  assert.ok(!/\bresolveOption\s*\(/.test(rowSrc), 'MemberTreasuryRow.jsx ne doit plus appeler resolveOption non défini');
});

// ---------------------------------------------------------------------------
// 3. Neutralisation Multi-Univers & Multi-Devises EUR / BRL + Mentions PDF conditionnelles
// ---------------------------------------------------------------------------
await test('3.1 Absence des chaînes Maracatu figées dans les composants et le générateur PDF', async () => {
  const checkedFiles = [
    'src/components/KilometricReimbursementManager.jsx',
    'src/components/treasury/KilometricConfigPanel.jsx',
    'src/components/MemberTreasuryRow.jsx',
    'src/components/expenses/ExpenseClaimModal.jsx',
    'src/utils/invoicePdfGenerator.js',
    'src/utils/invoicePdfI18n.js',
    'src/components/diffusion/GigInvoiceGeneratorModal.jsx',
    'src/components/diffusion/GigQuoteGeneratorModal.jsx'
  ];
  for (const rel of checkedFiles) {
    const src = readSrc(rel);
    assert.ok(!src.includes('12 Rue du Maracatu'), `"12 Rue du Maracatu" trouvé dans ${rel}`);
    assert.ok(!src.includes('Prestation musicale Maracatu'), `"Prestation musicale Maracatu" trouvé dans ${rel}`);
    assert.ok(!src.includes('Corde pour alfaias'), `"Corde pour alfaias" trouvé dans ${rel}`);
  }
});

await test('3.2 Formateur monétaire EUR / BRL et mentions légales PDF conditionnelles', async () => {
  assert.equal(resolveCurrencyCode({ currency: 'BRL' }), 'BRL');
  assert.equal(resolveCurrencyCode({ devise: 'eur' }), 'EUR');
  assert.equal(resolveCurrencyCode(null), 'EUR');
  assert.equal(getCurrencySymbol('EUR'), '€');
  assert.equal(getCurrencySymbol('BRL'), 'R$');

  const eurText = formatCurrencyAmount(1234.5, { currency: 'EUR', locale: 'fr' });
  assert.ok(eurText.includes('€') && eurText.includes('50'), `Format EUR attendu : ${eurText}`);

  const brlText = formatCurrencyAmount(1234.5, { currency: 'BRL', locale: 'pt' });
  assert.ok(brlText.includes('R$') && brlText.includes('1.234,50'), `Format BRL attendu : ${brlText}`);

  const signedEur = formatCurrencyAmount(42, { currency: 'EUR', locale: 'fr', signed: true });
  assert.ok(signedEur.startsWith('+'), `Format signé EUR attendu : ${signedEur}`);

  // Mentions légales conditionnelles PDF : FR+EUR inclut CGI/Loi 1901 si renseigné, PT+BRL les omet par défaut
  const ctxFr = resolveInvoicePdfContext({ currency: 'EUR', siret: '12345678900010' }, { lang: 'fr' });
  assert.ok(ctxFr.taxMention.includes('261-7-1°'), 'Mention TVA FR par défaut pour EUR/FR');
  assert.ok(ctxFr.footerLine.includes('Association Loi 1901'), 'Mention Loi 1901 pour EUR/FR');
  assert.ok(ctxFr.footerLine.includes('12345678900010'), 'SIRET affiché lorsque renseigné');

  const ctxBr = resolveInvoicePdfContext({ currency: 'BRL', nom: 'Bloco Teste' }, { lang: 'pt' });
  assert.equal(ctxBr.currency, 'BRL');
  assert.equal(ctxBr.labels.invoice, 'FATURA');
  assert.ok(!ctxBr.taxMention.includes('261-7-1°'), 'Pas de mention CGI française en contexte BRL/PT-BR');
  assert.ok(!ctxBr.footerLine.includes('Loi 1901'), 'Pas de mention Loi 1901 en contexte BRL/PT-BR');

  const ctxCustom = resolveInvoicePdfContext({ currency: 'EUR', legalMentions: 'Mention personnalisée', structureJuridique: 'SCOP' }, { lang: 'fr' });
  assert.equal(ctxCustom.taxMention, 'Mention personnalisée');
  assert.ok(ctxCustom.footerLine.includes('SCOP'));
});

await test('3.3 Exports CSV bilingues (FR / PT-BR) avec symbole de devise dynamique', async () => {
  const makeT = (dict) => (key, vars = {}) => {
    const raw = key.split('.').reduce((acc, part) => acc?.[part], dict) || key;
    return String(raw).replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? ''));
  };
  const csvPtCot = buildCotisationsCsvContent({
    members: [{ id: 'm1', prenom: 'Ana', nom: 'Silva', paymentStatus: 'paid' }],
    optionsCotisation: [],
    baseAdhesionAmount: 50,
    cautionsByMember: {},
    associationSettings: { currency: 'BRL' },
    t: makeT(pt)
  });
  assert.ok(csvPtCot.includes('(R$)'), 'En-tête CSV cotisations doit afficher R$ en BRL');
  assert.ok(csvPtCot.includes(pt.treasury.cotCsvLoanedEquipment), 'En-tête CSV cotisations traduit en PT-BR');

  const csvPtKm = buildKilometricCsvContent({
    memberList: [{ nom: 'João', trips: [{ isEligible: true }], totalKm: 40, totalRefund: 20 }],
    associationSettings: { currency: 'BRL' },
    t: makeT(pt)
  });
  assert.ok(csvPtKm.includes('Motorista / Integrante') && csvPtKm.includes('(R$)'), 'CSV km traduit en PT-BR avec R$');

  const csvPtLedger = buildLedgerCsvContent({
    entries: [{ date: '2026-04-01', category: 'Test', label: 'A', debit: 0, credit: 100 }],
    bankAccounts: [],
    soldePeriode: 100,
    engagementsAVenir: 0,
    associationSettings: { currency: 'BRL' },
    locale: 'pt',
    t: makeT(pt)
  });
  assert.ok(csvPtLedger.includes('SITUAÇÃO DE CAIXA') && csvPtLedger.includes('(R$)'), 'Grand Livre CSV traduit en PT-BR avec R$');
});

// ---------------------------------------------------------------------------
// 4. Bilinguisme FR/PT-BR (Parité 1:1), useTranslation & Jetons CSS Sémantiques
// ---------------------------------------------------------------------------
await test('4.1 Présence de useTranslation sur tous les composants ciblés et zéro hex codé en dur', async () => {
  for (const rel of [
    'src/components/treasury/AssociationBankDetailsBox.jsx',
    'src/components/expenses/ExpenseClaimModal.jsx',
    'src/components/expenses/ExpenseRefusalModal.jsx',
    'src/components/WidgetTreasury.jsx',
    'src/components/treasury/CotisationsBlock.jsx',
    'src/components/association-settings/blocks/BankDetailsBlock.jsx'
  ]) {
    assert.ok(readSrc(rel).includes('useTranslation'), `${rel} doit utiliser useTranslation()`);
  }

  const forbiddenHex = ['#fdfaf2', '#201d1a', '#e2ecc8', '#f7d6d0', '#84967a', '#728369', '#fbf5e6', '#d99f4d', '#fcfaf2', '#181716', '#c05621', '#2d6a4f'];
  const themedComponents = [
    'src/components/treasury/TreasuryDashboard.jsx',
    'src/components/treasury/TreasuryBalanceSummaryCards.jsx',
    'src/components/treasury/BankAccountsTracker.jsx',
    'src/components/treasury/TreasuryCotisations.jsx',
    'src/components/MemberTreasuryRow.jsx',
    'src/components/WidgetTreasury.jsx',
    'src/components/treasury/CotisationsBlock.jsx',
    'src/components/expenses/ExpenseClaimModal.jsx'
  ];
  for (const rel of themedComponents) {
    const lower = readSrc(rel).toLowerCase();
    for (const hex of forbiddenHex) {
      assert.ok(!lower.includes(hex), `Couleur hexadécimale en dur ${hex} trouvée dans ${rel}`);
    }
  }
});

await test('4.2 Parité stricte 1:1 entre src/locales/fr.js et src/locales/pt.js (0 clé manquante, 0 doublon)', async () => {
  const flatten = (obj, prefix = '') => {
    const out = {};
    for (const [k, v] of Object.entries(obj || {})) {
      const fullKey = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, flatten(v, fullKey));
      else out[fullKey] = v;
    }
    return out;
  };
  const frFlat = flatten(fr);
  const ptFlat = flatten(pt);
  const frKeys = Object.keys(frFlat);
  const ptKeys = Object.keys(ptFlat);
  const onlyFr = frKeys.filter((k) => !(k in ptFlat));
  const onlyPt = ptKeys.filter((k) => !(k in frFlat));

  assert.equal(onlyFr.length, 0, `Clés absentes de pt.js : ${onlyFr.join(', ')}`);
  assert.equal(onlyPt.length, 0, `Clés absentes de fr.js : ${onlyPt.join(', ')}`);
  assert.equal(frKeys.length, ptKeys.length, 'Nombre total de clés strictement identique FR === PT');

  // Vérification 0 doublon littéral sous treasury: dans fr.js et pt.js
  for (const locFile of ['src/locales/fr.js', 'src/locales/pt.js']) {
    const src = readSrc(locFile);
    const match = src.match(/treasury:\s*\{([\s\S]*?)\n  \},\r?\n  logistics:/);
    assert.ok(match, `Section treasury introuvable dans ${locFile}`);
    const keys = [...match[1].matchAll(/^\s+([a-zA-Z0-9_]+)\s*:/gm)].map((m) => m[1]);
    const unique = new Set(keys);
    assert.equal(keys.length, unique.size, `Clé(s) dupliquée(s) dans ${locFile}`);
  }
});

console.log(`\n🎉 SUCCÈS TOTAL LOT 3B : ${passed} / ${passed} suites validées.`);
