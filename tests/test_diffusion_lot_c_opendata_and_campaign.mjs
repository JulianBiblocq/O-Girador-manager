/**
 * Tests unitaires Lot C — Pôle Diffusion :
 * 1. Connecteur Open Data Mairies & Festivals (`diffusionOpenDataFetcher.js` / `diffusionOpenDataMappers.js`) ;
 * 2. Générateur HTML Brevo (`diffusionBrevoHtmlBuilder.js`) : YouTube, `{{ unsubscribe }}`,
 *    bouton Plaquette conditionnel et protection anti-XSS ;
 * 3. Cloud Function `manageDiffusionBrevoCampaign` (`diffusionBrevoCampaignHelper.js`) :
 *    RBAC multi-tenant, zéro fallback plateforme, tolérance 403 `/senders`, absence stricte de `scheduledAt` ;
 * 4. Pré-remplissage générique SaaS (`diffusionCampaignPrefillUtils.js`) et parité i18n 1:1 FR/PT.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import {
  normalizeDepartmentCode,
  extractFirstValidEmail,
  mapMairieRecord,
  deduplicateMairiesContacts,
  isMusicOrLiveDiscipline,
  mapFestivalRecord,
  fetchOpenDataContacts
} from '../src/utils/diffusionOpenDataFetcher.js';
import { deduplicateDiffusionContacts } from '../src/utils/diffusionCsvUtils.js';
import { buildDiffusionCampaignPrefill } from '../src/utils/diffusionCampaignPrefillUtils.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const {
  BREVO_CONDITIONAL_GREETING_FR,
  BREVO_CONDITIONAL_GREETING_PT,
  extractYouTubeVideoId,
  buildDiffusionCampaignHtml
} = require('../functions/helpers/diffusionBrevoHtmlBuilder.js');
const {
  executeDiffusionBrevoCampaignAction
} = require('../functions/helpers/diffusionBrevoCampaignHelper.js');

/** Construit un Firestore Admin mocké en mémoire pour tester `executeDiffusionBrevoCampaignAction`. */
function createMockDb({ users = {}, associations = {}, credentials = {} } = {}) {
  const docWrap = (path, getObj) => ({
    path,
    async get() {
      const val = getObj();
      return { exists: val !== undefined, id: path.split('/').pop(), data: () => val };
    }
  });
  return {
    collection(name) {
      if (name === 'users') return { doc: (uid) => docWrap(`users/${uid}`, () => users[uid]) };
      if (name === 'associations') {
        return {
          doc: (groupId) => ({
            ...docWrap(`associations/${groupId}`, () => associations[groupId]),
            collection(subName) {
              if (subName === 'private_settings') {
                return { doc: (docId) => docWrap(`associations/${groupId}/private_settings/${docId}`, () => credentials[groupId]) };
              }
              throw new Error(`Sous-collection mock non gérée : ${subName}`);
            }
          })
        };
      }
      throw new Error(`Collection mock non gérée : ${name}`);
    }
  };
}

// ============================================================================
// 1. TESTS VOLET C1 — OPEN DATA MAIRIES & FESTIVALS
// ============================================================================

assert.equal(normalizeDepartmentCode('56'), '56');
assert.equal(normalizeDepartmentCode('6'), '06');
assert.equal(normalizeDepartmentCode('2a'), '2A');
assert.equal(normalizeDepartmentCode('971'), '971');
assert.equal(normalizeDepartmentCode('999'), '');
assert.equal(extractFirstValidEmail('invalide ; mairie@vannes.fr, autre@vannes.fr'), 'mairie@vannes.fr');

// Mapping Mairie + décodage JSON stringifié + dédoublonnage annexe sans e-mail
const mMain = mapMairieRecord({
  nom: 'Mairie - Vannes',
  code_insee_commune: '56260',
  adresse_courriel: 'contact@mairie-vannes.fr; cabinet@mairie-vannes.fr',
  telephone: '[{"valeur":"02 97 01 60 00","description":""}]',
  adresse: '[{"nom_commune":"Vannes","code_postal":"56000"}]',
  site_internet: '[{"libelle":"","valeur":"https://www.mairie-vannes.fr"}]'
});
const mAnnexNoMail = mapMairieRecord({
  nom: 'Mairie annexe - Vannes',
  code_insee_commune: '56260',
  adresse_courriel: '',
  telephone: '02 97 01 60 01'
});
const mAnnexWithMail = mapMairieRecord({
  nom: 'Mairie déléguée - Le Bourg',
  code_insee_commune: '56260',
  adresse_courriel: 'deleguee@mairie-vannes.fr',
  telephone: '02 97 01 60 02'
});
assert.equal(mMain.type, 'Mairie');
assert.equal(mMain.email, 'contact@mairie-vannes.fr');
assert.equal(mMain.telephone, '02 97 01 60 00');
assert.equal(mMain.ville, 'Vannes');
assert.ok(mMain.notes.includes('https://www.mairie-vannes.fr'));
assert.equal(mAnnexNoMail.ville, 'Vannes', 'Repli ville via suffixe après " - "');

const dedupMairies = deduplicateMairiesContacts([mMain, mAnnexNoMail, mAnnexWithMail]);
assert.equal(dedupMairies.length, 2, 'La mairie annexe sans e-mail doit être exclue quand la principale existe');
assert.equal(dedupMairies[0].nom_structure, 'Mairie - Vannes');
assert.equal(dedupMairies[1].email, 'deleguee@mairie-vannes.fr');

// Mapping Festival (Tabular API BOM + snake_case) & filtre discipline
const festMusic = mapFestivalRecord({
  '\uFEFFNom du festival': 'Festival des Rythmes',
  'Commune principale de déroulement': 'Lorient',
  'Code Insee commune': '56121',
  'Discipline dominante': 'Musique',
  'Période principale de déroulement du festival': 'Saison (juillet - août)',
  'Site internet du festival': 'rythmes-lorient.org',
  'Adresse e-mail': 'prog@rythmes-lorient.org'
});
const festBook = mapFestivalRecord({
  nom_du_festival: 'Salon du Livre',
  commune_principale_de_deroulement: 'Vannes',
  discipline_dominante: 'Livre, littérature',
  adresse_e_mail: ''
});
assert.equal(festMusic.type, 'Festival');
assert.equal(festMusic.ville, 'Lorient');
assert.equal(festMusic.email, 'prog@rythmes-lorient.org');
assert.ok(festMusic.notes.includes('Musique') && festMusic.notes.includes('https://rythmes-lorient.org'));
assert.equal(isMusicOrLiveDiscipline(festMusic._meta.discipline), true);
assert.equal(isMusicOrLiveDiscipline(festBook._meta.discipline), false);

// Mode Démo Open Data sans appel réseau
const demoMairies = await fetchOpenDataContacts({ source: 'mairies', department: '56', onlyWithEmail: false, demoMode: true });
assert.equal(demoMairies.demo, true);
assert.equal(demoMairies.contacts.length, 3);
const demoFestivals = await fetchOpenDataContacts({ source: 'festivals', department: '56', onlyWithEmail: false, demoMode: true });
assert.equal(demoFestivals.contacts.length, 2);

// Dédoublonnage non-destructif Open Data contre le carnet CRM existant
const dedupAgainstCrm = deduplicateDiffusionContacts(demoMairies.contacts, [
  { id: 'exist_1', nom_structure: 'Mairie - Saint-Aubin-sur-Mer', ville: 'Saint-Aubin-sur-Mer', email: 'mairie@saint-aubin-demo.fr' }
]);
assert.equal(dedupAgainstCrm.validNew.length, 2);
assert.equal(dedupAgainstCrm.duplicates.length, 1);
assert.equal(dedupAgainstCrm.duplicates[0].existingId, 'exist_1');

// ============================================================================
// 2. TESTS VOLET C2 — BUILDER HTML BREVO (YOUTUBE, UNSUBSCRIBE, PLAQUETTE, XSS)
// ============================================================================

assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=AbCdEfGhIjK&t=12'), 'AbCdEfGhIjK');
assert.equal(extractYouTubeVideoId('https://vimeo.com/123456'), '');

const htmlWithoutBrochure = buildDiffusionCampaignHtml({
  groupName: 'Collectif <script>alert(1)</script> Soleil',
  bodyText: `${BREVO_CONDITIONAL_GREETING_FR}\n\nNous jouons{% if contact.VILLE %} à {{ contact.VILLE }}{% endif %}.\n\n- Déambulation <b>live</b>\n- Scène fixe`,
  videoUrl: 'https://youtu.be/AbCdEfGhIjK',
  vitrineUrl: 'https://mostrador.o-girador.com/soleil',
  brochureUrl: '',
  replyToEmail: 'contact@soleil.org',
  phone: '06 00 00 00 00'
});
assert.ok(htmlWithoutBrochure.includes('https://img.youtube.com/vi/AbCdEfGhIjK/hqdefault.jpg'), 'Miniature YouTube attendue');
assert.ok(htmlWithoutBrochure.includes('{{ unsubscribe }}'), 'Lien de désinscription Brevo obligatoire');
assert.ok(htmlWithoutBrochure.includes(BREVO_CONDITIONAL_GREETING_FR), 'Salutation conditionnelle Brevo FR intacte (guillemets non échappés)');
assert.ok(htmlWithoutBrochure.includes('{% if contact.VILLE %} à {{ contact.VILLE }}{% endif %}'), 'Balises Brevo préservées');
assert.ok(!htmlWithoutBrochure.includes('<script>'), 'XSS <script> doit être échappé');
assert.ok(!htmlWithoutBrochure.includes('<b>live</b>'), 'HTML brut dans le corps doit être échappé');
assert.ok(!htmlWithoutBrochure.includes('Télécharger la plaquette'), 'Aucun bouton Plaquette si brochureUrl est vide');
assert.ok(htmlWithoutBrochure.includes('#C85A17') && htmlWithoutBrochure.includes('#FAF6EE'), 'Palette sobre attendue');

const htmlPtGreeting = buildDiffusionCampaignHtml({
  groupName: 'Grupo Sol',
  bodyText: `${BREVO_CONDITIONAL_GREETING_PT}\n\nTeste`
});
assert.ok(htmlPtGreeting.includes(BREVO_CONDITIONAL_GREETING_PT), 'Salutation conditionnelle Brevo PT intacte');

const htmlWithBrochure = buildDiffusionCampaignHtml({
  groupName: 'Collectif Soleil',
  bodyText: 'Présentation',
  vitrineUrl: 'https://mostrador.o-girador.com/soleil',
  brochureUrl: 'https://mostrador.o-girador.com/soleil/plaquette.pdf'
});
assert.ok(htmlWithBrochure.includes('https://mostrador.o-girador.com/soleil/plaquette.pdf'), 'Bouton Plaquette attendu si URL HTTPS valide');

const htmlBadBrochure = buildDiffusionCampaignHtml({
  groupName: 'Collectif Soleil',
  bodyText: 'Présentation',
  brochureUrl: 'javascript:alert(1)'
});
assert.ok(!htmlBadBrochure.includes('javascript:alert'), 'Une URL javascript: ne doit jamais être injectée');

// ============================================================================
// 3. TESTS VOLET C2 — CLOUD FUNCTION CAMPAIGN HELPER & VERROUILLAGE MULTI-TENANT
// ============================================================================

const baseUsers = {
  uid_diff: { groupId: 'groupe_alpha', role: 'member', tags: ['Diffusion'], statutActuel: 'active' },
  uid_other: { groupId: 'groupe_beta', role: 'admin', tags: ['Diffusion'], statutActuel: 'active' }
};

// 3.1 Rejet cross-tenant
await assert.rejects(
  () => executeDiffusionBrevoCampaignAction({
    db: createMockDb({ users: baseUsers, associations: { groupe_alpha: { nom: 'Alpha' } } }),
    uid: 'uid_other',
    data: { groupId: 'groupe_alpha', action: 'list_templates' }
  }),
  /non autorisée|Droits/i
);

// 3.2 Rejet sans clé API propre (zéro fallback plateforme)
await assert.rejects(
  () => executeDiffusionBrevoCampaignAction({
    db: createMockDb({
      users: baseUsers,
      associations: { groupe_alpha: { nom: 'Alpha', brevoDiffusionListId: '12' } },
      credentials: { groupe_alpha: {} }
    }),
    uid: 'uid_diff',
    data: { groupId: 'groupe_alpha', action: 'list_templates' }
  }),
  /Aucune clé API Brevo propre/i
);

// 3.3 `list_templates` tolérant 403 sur `/v3/senders`
const listRes = await executeDiffusionBrevoCampaignAction({
  db: createMockDb({
    users: baseUsers,
    associations: { groupe_alpha: { nom: 'Alpha', brevoDiffusionListId: '12' } },
    credentials: { groupe_alpha: { brevoApiKey: 'xkeysib-alpha-key', brevoListId: '2' } }
  }),
  uid: 'uid_diff',
  data: { groupId: 'groupe_alpha', action: 'list_templates' },
  fetchFn: async (url) => {
    if (url.includes('/smtp/templates')) {
      return { ok: true, status: 200, async json() { return { templates: [{ id: 14, name: 'Prospection', subject: 'Bonjour', isActive: true }] }; } };
    }
    if (url.includes('/senders')) {
      return { ok: false, status: 403, async json() { return { message: 'Forbidden' }; } };
    }
    throw new Error(`URL inattendue : ${url}`);
  }
});
assert.equal(listRes.ok, true);
assert.equal(listRes.templates.length, 1);
assert.equal(listRes.sendersRestricted, true);
assert.deepEqual(listRes.senders, []);

// 3.4 `create_draft` : absence stricte de `scheduledAt`, clé propre, expéditeur O Girador par défaut
let capturedDraftCall = null;
const draftRes = await executeDiffusionBrevoCampaignAction({
  db: createMockDb({
    users: baseUsers,
    associations: {
      groupe_alpha: {
        nom: 'Collectif Alpha',
        emailDeliveryMode: 'ogirador',
        emailReplyTo: 'booking@alpha.org',
        brevoDiffusionListId: '12'
      }
    },
    credentials: { groupe_alpha: { brevoApiKey: 'xkeysib-alpha-key', brevoListId: '2' } }
  }),
  uid: 'uid_diff',
  data: {
    groupId: 'groupe_alpha',
    action: 'create_draft',
    name: 'Campagne Printemps',
    subject: 'Proposition artistique',
    previewText: 'Aperçu vidéo',
    bodyText: 'Bonjour{% if contact.VILLE %} à {{ contact.VILLE }}{% endif %}',
    videoUrl: 'https://youtu.be/AbCdEfGhIjK',
    vitrineUrl: 'https://mostrador.o-girador.com/groupe_alpha',
    brochureUrl: ''
  },
  fetchFn: async (url, opts) => {
    capturedDraftCall = { url, method: opts.method, apiKey: opts.headers['api-key'], body: JSON.parse(opts.body) };
    return { ok: true, status: 201, async json() { return { id: 808 }; } };
  }
});
assert.equal(draftRes.ok, true);
assert.equal(draftRes.campaignId, 808);
assert.equal(draftRes.status, 'draft');
assert.equal(capturedDraftCall.url, 'https://api.brevo.com/v3/emailCampaigns');
assert.equal(capturedDraftCall.apiKey, 'xkeysib-alpha-key');
assert.equal('scheduledAt' in capturedDraftCall.body, false, 'scheduledAt ne doit JAMAIS être défini (brouillon strict)');
assert.equal(capturedDraftCall.body.sender.email, 'contact@o-girador.com');
assert.equal(capturedDraftCall.body.replyTo, 'booking@alpha.org');
assert.deepEqual(capturedDraftCall.body.recipients.listIds, [12]);
assert.ok(capturedDraftCall.body.htmlContent.includes('{{ unsubscribe }}'));

// 3.5 Rejet collision `brevoDiffusionListId === brevoListId`
await assert.rejects(
  () => executeDiffusionBrevoCampaignAction({
    db: createMockDb({
      users: baseUsers,
      associations: { groupe_alpha: { nom: 'Alpha', brevoDiffusionListId: '2' } },
      credentials: { groupe_alpha: { brevoApiKey: 'xkeysib-alpha-key', brevoListId: '2' } }
    }),
    uid: 'uid_diff',
    data: { groupId: 'groupe_alpha', action: 'create_draft', name: 'Test', subject: 'Test' }
  }),
  /distincte de la liste Newsletter/i
);

// ============================================================================
// 4. PRÉ-REMPLISSAGE SAAS GÉNÉRIQUE, PARITÉ FR/PT 1:1 & ZÉRO SAMAMBAIA EN DUR
// ============================================================================

const prefill = buildDiffusionCampaignPrefill({
  groupId: 'troupe_horizon',
  associationSettings: {
    nom: 'Troupe Horizon',
    emailDeliveryMode: 'ogirador',
    emailReplyTo: 'contact@horizon.org',
    brevoDiffusionListId: '18',
    customDomains: ['www.troupe-horizon.fr'],
    publicTheme: {
      publicVideoLink: 'https://youtu.be/AbCdEfGhIjK',
      dossierPresentationUrl: ''
    }
  }
});
assert.equal(prefill.senderEmail, 'contact@o-girador.com');
assert.equal(prefill.replyToEmail, 'contact@horizon.org');
assert.equal(prefill.vitrineUrl, 'https://www.troupe-horizon.fr');
assert.equal(prefill.videoUrl, 'https://youtu.be/AbCdEfGhIjK');
assert.equal(prefill.brochureUrl, '');
assert.ok(prefill.bodyText.startsWith(BREVO_CONDITIONAL_GREETING_FR), 'Le corps par défaut doit utiliser la salutation conditionnelle Brevo');

const prefillRelanceWave = buildDiffusionCampaignPrefill({
  groupId: 'troupe_horizon',
  associationSettings: { nom: 'Troupe Horizon', brevoDiffusionListId: '18' },
  override: { listId: '88', waveLabel: 'Vague 1 (1-60)', templatePreset: 'relance' }
});
assert.equal(prefillRelanceWave.listId, '88');
assert.ok(prefillRelanceWave.name.includes('Vague 1 (1-60)'));
assert.ok(prefillRelanceWave.subject.includes('Suivi'));
assert.ok(prefillRelanceWave.bodyText.startsWith(BREVO_CONDITIONAL_GREETING_FR));

function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) keys.push(...flattenKeys(v, full));
    else keys.push(full);
  }
  return keys.sort();
}
assert.deepEqual(flattenKeys(fr.diffusion.crm), flattenKeys(pt.diffusion.crm), 'Parité 1:1 stricte requise sur diffusion.crm');

const lotCFiles = [
  'src/utils/diffusionOpenDataDemo.js',
  'src/utils/diffusionOpenDataMappers.js',
  'src/utils/diffusionOpenDataFetcher.js',
  'src/components/diffusion/DiffusionOpenDataSummary.jsx',
  'src/components/diffusion/DiffusionOpenDataModal.jsx',
  'src/utils/diffusionCampaignPrefillUtils.js',
  'src/components/diffusion/DiffusionBrevoCampaignIdentityFields.jsx',
  'src/components/diffusion/DiffusionBrevoCampaignContentFields.jsx',
  'src/components/diffusion/DiffusionBrevoCampaignModal.jsx',
  'functions/helpers/diffusionBrevoHtmlBuilder.js',
  'functions/helpers/diffusionBrevoCampaignHelper.js',
  'src/utils/diffusionProspectNormalizers.js',
  'src/utils/diffusionProspectUtils.js',
  'src/hooks/useDiffusionContactsData.js',
  'src/components/diffusion/DiffusionContactsModals.jsx',
  'src/components/diffusion/DiffusionWaveStatsStrip.jsx',
  'src/components/diffusion/DiffusionWaveDraftModal.jsx'
];
for (const file of lotCFiles) {
  const txt = fs.readFileSync(file, 'utf8');
  assert.equal(/samambaia/i.test(txt), false, `Aucune référence codée en dur au groupe pilote autorisée dans ${file}`);
}

console.log('✅ Tous les tests Diffusion Lot C (Open Data + Brouillon Campagne Brevo) sont PASS.');
