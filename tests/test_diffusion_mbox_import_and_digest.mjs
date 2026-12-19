/**
 * Tests unitaires — Pôle Diffusion CRM (Passe 2/2) :
 * 1. Décodage MIME RFC 2047 + quoted-printable (UTF-8 & ISO-8859-1) + pièce jointe PDF
 *    (nom `Contrat_Carnaval_2024.pdf` extrait sans conserver le bloc Base64 binaire) ;
 * 2. Filtrage du bruit (banque, noreply, échanges purement internes) vs organisateurs externes ;
 * 3. Regroupement chronologique de 2 interlocuteurs successifs d'une même mairie (`@ville-exemple.fr`) ;
 * 4. Détection `deja_joue` vs `deja_echange`, extraction EUR / BRL et `montant: null` sur PDF seul ;
 * 5. Cycle `exportMboxDigestJson` -> `parseEnrichedArchiveJson` -> `buildArchiveMergedContactUpdate` ;
 * 6. Plafonds `countUsefulLines`, parité `1:1` FR/PT et scan lexical 0 terme interdit.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readMboxSources } from '../src/utils/mbox/mboxStreamReader.js';
import { resolveAssociationIdentity, classifyDiffusionMessage } from '../src/utils/mbox/mboxDiffusionFilter.js';
import { aggregateDiffusionMboxMessages } from '../src/utils/mbox/mboxContactAggregator.js';
import {
  exportMboxDigestJson,
  buildExternalAnalysisPrompt,
  parseEnrichedArchiveJson
} from '../src/utils/mbox/mboxExternalDigestUtils.js';
import { buildArchiveMergedContactUpdate } from '../src/services/diffusionArchiveMergeService.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const FAKE_PDF_BASE64 = 'JVBERi0xLjQKJUZBS0UtUERG'.repeat(60);

const mboxFixture = [
  // 1. Mairie — ancien interlocuteur (2023) en ISO-8859-1 + pièce jointe PDF Base64 sans montant texte
  'From sophie.martin@ville-exemple.fr Mon, 15 May 2023 10:00:00 +0200',
  'From: =?ISO-8859-1?Q?Sophie_Martin_-_Caf=E9_Culture?= <sophie.martin@ville-exemple.fr>',
  'To: contact@asso-test.org',
  'Subject: =?ISO-8859-1?Q?Carnaval_2024_-_Contrat_sign=E9?=',
  'Date: Mon, 15 May 2023 10:00:00 +0200',
  'MIME-Version: 1.0',
  'Content-Type: multipart/mixed; boundary="BOUND_A"',
  '',
  '--BOUND_A',
  'Content-Type: text/plain; charset="ISO-8859-1"',
  'Content-Transfer-Encoding: quoted-printable',
  '',
  'Bonjour, veuillez trouver le contrat sign=E9 pour le d=E9fil=E9 de la Mairie de Exemple.',
  'Responsable =E9v=E9nementiel - 02 97 11 22 33',
  '--BOUND_A',
  'Content-Type: application/pdf; name="Contrat_Carnaval_2024.pdf"',
  'Content-Disposition: attachment; filename="Contrat_Carnaval_2024.pdf"',
  'Content-Transfer-Encoding: base64',
  '',
  FAKE_PDF_BASE64,
  '--BOUND_A--',
  '',
  // 2. Mairie — nouvel interlocuteur (2026) en UTF-8 avec montant EUR et citation à nettoyer
  'From lucas.bernard@ville-exemple.fr Wed, 04 Feb 2026 09:30:00 +0100',
  'From: =?UTF-8?Q?Lucas_Bernard_-_Programmation_Culturelle?= <lucas.bernard@ville-exemple.fr>',
  'To: contact@asso-test.org',
  'Subject: =?UTF-8?Q?Re:_Carnaval_de_juin_-_D=C3=A9ambulation?=',
  'Date: Wed, 04 Feb 2026 09:30:00 +0100',
  'Content-Type: text/plain; charset="UTF-8"',
  'Content-Transfer-Encoding: quoted-printable',
  '',
  'Bonjour, je remplace Sophie =C3=A0 la Mairie de Exemple. Convention sign=C3=A9e : 1 850 EUR pour le groupe.',
  'Lucas Bernard - Directeur culturel - 02 97 11 22 99',
  'Le 15 mai 2023 a =C3=A9crit :',
  '> Ancien texte cit=C3=A9 avec 9999 EUR qui ne doit pas =C3=AAtre recompt=C3=A9.',
  '',
  // 3. Festival brésilien (deja_joue, montant R$)
  'From ana@festival-nordeste.com.br Thu, 12 Mar 2026 15:00:00 -0300',
  'From: =?UTF-8?B?QW5hIENvcnLDqg==?= <ana@festival-nordeste.com.br>',
  'To: contact@asso-test.org',
  'Subject: =?UTF-8?Q?Apresenta=C3=A7=C3=A3o_-_Contrato_confirmado?=',
  'Date: Thu, 12 Mar 2026 15:00:00 -0300',
  'Content-Type: text/plain; charset="UTF-8"',
  '',
  'Olá, segue a confirmação do cache pago de R$ 4.500,00 para o festival em junho.',
  '',
  // 4. Festival déjà échangé (demande de devis)
  'From prog@festival-rythmes.org Fri, 20 Feb 2026 11:00:00 +0100',
  'From: Nadia Benali <prog@festival-rythmes.org>',
  'To: contact@asso-test.org',
  'Subject: Demande de devis animation ete',
  'Date: Fri, 20 Feb 2026 11:00:00 +0100',
  'Content-Type: text/plain; charset="UTF-8"',
  '',
  'Bonjour, nous preparons la programmation culturelle et souhaitons un devis.',
  '',
  // 5. Bruit banque / noreply (exclu)
  'From noreply@credit-agricole.fr Sat, 21 Feb 2026 07:00:00 +0100',
  'From: Notifications <noreply@credit-agricole.fr>',
  'To: contact@asso-test.org',
  'Subject: Releve bancaire disponible',
  'Date: Sat, 21 Feb 2026 07:00:00 +0100',
  'Content-Type: text/plain; charset="UTF-8"',
  '',
  'Votre releve est disponible.',
  '',
  // 6. Échange purement interne (exclu)
  'From tresorerie@asso-test.org Sun, 22 Feb 2026 18:00:00 +0100',
  'From: Bureau <tresorerie@asso-test.org>',
  'To: contact@asso-test.org',
  'Subject: Reunion interne budget',
  'Date: Sun, 22 Feb 2026 18:00:00 +0100',
  'Content-Type: text/plain; charset="UTF-8"',
  '',
  'Point interne sur le devis du camion.'
].join('\n');

// 1. Lecture streaming (entrée Uint8Array pour valider aussi le mode rawBytes ISO-8859-1)
const mboxBytes = Buffer.from(mboxFixture, 'latin1');
const parsed = await readMboxSources(new Uint8Array(mboxBytes));
assert.equal(parsed.messagesScanned, 6, 'Doit découper exactement 6 messages');
assert.ok(parsed.messages[0].subject.includes('signé'), `Accent ISO-8859-1 attendu : ${parsed.messages[0].subject}`);
assert.ok(parsed.messages[0].bodyText.includes('défilé'), 'Corps quoted-printable ISO-8859-1 décodé');
assert.deepEqual(parsed.messages[0].attachments, ['Contrat_Carnaval_2024.pdf'], 'Nom du PDF extrait');
assert.equal(parsed.messages[0].bodyText.includes('JVBERi0xLjQK'), false, 'Bloc Base64 PDF jamais conservé');
assert.ok(parsed.messages[1].bodyText.includes('1 850 EUR'), 'Montant EUR propre conservé');
assert.equal(parsed.messages[1].bodyText.includes('9999 EUR'), false, 'Citation imbriquée supprimée');
assert.ok(parsed.messages[2].subject.includes('Apresentação'), 'Accents PT-BR préservés');
assert.ok(parsed.messages[2].from[0].name.includes('Ana Corrê'), 'Décodage RFC 2047 Base64 OK');

// 2. Filtrage bruit vs organisateurs externes
const identity = resolveAssociationIdentity({ email: 'contact@asso-test.org' });
const classifications = parsed.messages.map((msg) => ({
  msg,
  classification: classifyDiffusionMessage(msg, { associationIdentity: identity })
}));
assert.equal(classifications[0].classification.keep, true);
assert.equal(classifications[0].classification.relation, 'deja_joue');
assert.equal(classifications[1].classification.keep, true);
assert.equal(classifications[2].classification.keep, true);
assert.equal(classifications[2].classification.relation, 'deja_joue');
assert.equal(classifications[3].classification.keep, true);
assert.equal(classifications[3].classification.relation, 'deja_echange');
assert.equal(classifications[4].classification.keep, false, 'Banque/noreply exclu');
assert.equal(classifications[5].classification.keep, false, 'Échange purement interne exclu');

// 3. Agrégation chronologique multi-interlocuteurs & prestations (avec PDF sans montant)
const qualified = classifications.filter((c) => c.classification.keep);
const existingMairie = {
  id: 'mairie_1',
  nom_structure: 'Mairie de Exemple',
  nom_contact: 'Accueil Mairie',
  type: 'Mairie',
  email: 'accueil@ville-exemple.fr',
  telephone: '02 97 00 00 00',
  ville: 'Exemple',
  historique_relation: 'deja_echange',
  annees_historique: '2021',
  date_dernier_contact: '2021-06-01',
  interlocuteurs_historiques: [],
  prestations_historiques: []
};
const candidates = aggregateDiffusionMboxMessages(qualified, [existingMairie], {
  defaultCurrency: 'EUR',
  nowMs: Date.parse('2026-04-01T12:00:00Z'),
  lang: 'fr'
});
assert.equal(candidates.length, 3, 'Doit regrouper en 3 structures distinctes');

const mairieCand = candidates.find((c) => c.existingId === 'mairie_1');
assert.ok(mairieCand, 'La mairie doit être réconciliée par domaine institutionnel');
assert.equal(mairieCand.contact.email, 'lucas.bernard@ville-exemple.fr', 'Contact le plus récent en principal');
assert.equal(mairieCand.contact.interlocuteurs_historiques.length, 1);
assert.equal(mairieCand.contact.interlocuteurs_historiques[0].email, 'sophie.martin@ville-exemple.fr');
assert.equal(mairieCand.contact.a_verifier, true);
assert.ok(mairieCand.contact.motif_verification.includes('Plusieurs interlocuteurs'));
assert.ok(mairieCand.contact.prestations_historiques.some((p) => p.montant === null && p.notes.includes('Contrat_Carnaval_2024.pdf')));
assert.equal(mairieCand.contact.dernier_tarif_pratique, 1850);

const brCand = candidates.find((c) => c.contact.email === 'ana@festival-nordeste.com.br');
assert.ok(brCand, 'Festival BR conservé');
assert.equal(brCand.contact.dernier_tarif_pratique, 4500, 'Montant R$ extrait');
assert.equal(brCand.contact.prestations_historiques[0].devise, 'BRL');

// 4. Cycle complet exportMboxDigestJson -> parseEnrichedArchiveJson -> buildArchiveMergedContactUpdate
const exported = exportMboxDigestJson(candidates, [existingMairie], { groupId: 'grp_test', name: 'Test Group', currency: 'EUR' });
assert.equal(exported.data.format, 'o-girador-mbox-digest-v1');
assert.ok(exported.data.groupedThreads.length === 3);
assert.ok(buildExternalAnalysisPrompt('fr', 'EUR').includes('deja_joue'));
assert.ok(buildExternalAnalysisPrompt('pt', 'BRL').includes('interlocuteurs_historiques'));

const enrichedJson = JSON.stringify({
  contacts: [
    {
      ...mairieCand.contact,
      notes: 'Vérifié via synthèse externe',
      prestations_historiques: [
        { annee: '2024', evenement: 'Carnaval', montant: 1950, devise: 'EUR', notes: 'Contrat_Carnaval_2024.pdf' }
      ]
    }
  ]
});
const reparsed = parseEnrichedArchiveJson(enrichedJson, [existingMairie], 'EUR');
assert.equal(reparsed.errors.length, 0);
assert.equal(reparsed.candidates.length, 1);
assert.equal(reparsed.candidates[0].existingId, 'mairie_1');

const mergePatch = buildArchiveMergedContactUpdate(existingMairie, reparsed.candidates[0].contact, { defaultCurrency: 'EUR', lang: 'fr' });
assert.equal(mergePatch.email, 'lucas.bernard@ville-exemple.fr', 'Adresse nominative plus récente remplace le générique');
assert.ok(mergePatch.interlocuteurs_historiques.some((i) => i.email === 'accueil@ville-exemple.fr'), 'Ancienne adresse générique archivée');
assert.ok(mergePatch.interlocuteurs_historiques.some((i) => i.email === 'sophie.martin@ville-exemple.fr'), 'Ancien interlocuteur archivé');
assert.equal(mergePatch.historique_relation, 'deja_joue', 'Promotion non régressive deja_echange -> deja_joue');
assert.equal(mergePatch.a_verifier, true);
assert.equal(mergePatch.dernier_tarif_pratique, 1950);
assert.ok(mergePatch.annees_historique.includes('2021') && mergePatch.annees_historique.includes('2023') && mergePatch.annees_historique.includes('2026'));

// 5. Plafonds de lignes utiles, parité 1:1 FR/PT et scan lexical 0 terme interdit
const ceilings = [
  ['src/utils/mbox/mboxMimeDecoder.js', 140],
  ['src/utils/mbox/mboxTextUtils.js', 155],
  ['src/utils/mbox/mboxStreamReader.js', 155],
  ['src/utils/mbox/mboxDiffusionFilter.js', 145],
  ['src/utils/mbox/mboxContactExtractors.js', 155],
  ['src/utils/mbox/mboxContactAggregator.js', 155],
  ['src/utils/mbox/mboxDigestPrompt.js', 155],
  ['src/utils/mbox/mboxExternalDigestUtils.js', 145],
  ['src/utils/mbox/mboxDemoSample.js', 65],
  ['src/utils/mbox/mboxArchiveMergePatch.js', 155],
  ['src/services/diffusionArchiveMergeService.js', 130],
  ['src/hooks/useDiffusionMboxImport.js', 155],
  ['src/components/diffusion/DiffusionContactsIoButtons.jsx', 70],
  ['src/components/diffusion/DiffusionContactsToolbar.jsx', 155],
  ['src/components/diffusion/DiffusionMboxGuideAccordion.jsx', 135],
  ['src/components/diffusion/DiffusionMboxPreviewList.jsx', 145],
  ['src/components/diffusion/DiffusionMboxImportModal.jsx', 150],
  ['src/config/pole-guides/diffusionGuides.js', 150],
  ['src/config/pole-guides/secretariatAndDiffusionGuides.js', 150],
  ['src/config/setup-guide/setupGuideTab4ArchiveAccordion.js', 95],
  ['src/config/setup-guide/setupGuideTab4Accordions.js', 155]
];
for (const [rel, maxUseful] of ceilings) {
  const useful = countUsefulLines(fs.readFileSync(rel, 'utf8'));
  assert.ok(useful <= maxUseful, `${rel} dépasse ${maxUseful} L utiles (${useful})`);
}

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj || {})) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, p, out);
    else out[p] = v;
  }
  return out;
}
const frFlat = flatten(fr.diffusion.crm);
const ptFlat = flatten(pt.diffusion.crm);
assert.deepEqual(Object.keys(frFlat).sort(), Object.keys(ptFlat).sort(), 'Parité 1:1 stricte diffusion.crm FR/PT');

const forbiddenRe = /\b(?:IA|SaaS|RBAC|widget|payload|samambaia|Bateria)\b/i;
const appAposRe = /(?:d['’]|l['’])(?:Organizador|Orquestrador|Sequenciador|Cantador|Dançador|Mostrador|Afinador)/i;
const lexicalTargets = [
  'src/config/pole-guides/diffusionGuides.js',
  'src/config/setup-guide/setupGuideTab4ArchiveAccordion.js',
  'src/utils/mbox/mboxDigestPrompt.js'
];
for (const fp of lexicalTargets) {
  const txt = fs.readFileSync(fp, 'utf8');
  assert.equal(forbiddenRe.test(txt), false, `Terme interdit dans ${fp}`);
  assert.equal(appAposRe.test(txt), false, `Apostrophe interdite devant nom d'app dans ${fp}`);
}
const newLocaleTexts = Object.entries(frFlat)
  .concat(Object.entries(ptFlat))
  .filter(([k]) => k.startsWith('mbox') || k === 'btnMboxImport')
  .map(([, v]) => String(v))
  .join('\n');
assert.equal(forbiddenRe.test(newLocaleTexts), false, 'Terme interdit dans les nouvelles clés FR/PT');
assert.equal(appAposRe.test(newLocaleTexts), false, 'Apostrophe interdite dans les nouvelles clés FR/PT');

console.log(`✅ [test_diffusion_mbox_import_and_digest] 100 % PASS | ${parsed.messagesScanned} msgs | ${candidates.length} structures | cycle digest->merge OK | ${ceilings.length} plafonds OK`);
