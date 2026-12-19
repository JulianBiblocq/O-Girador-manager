/**
 * Tests unitaires Lot A & Lot B — Pôle Diffusion :
 * - Parseur & exporteur CSV (`diffusionCsvUtils.js`) : `;`/`,`, guillemets, multilignes, dédoublonnage, anti-formules ;
 * - Helper Brevo Diffusion multi-tenant (`diffusionBrevoSyncHelper.js`) : RBAC, zéro fallback plateforme,
 *   rejet clé SMTP `xsmtpsib-`, rejet collision liste Newsletter, auto-création d'attributs, `create_list` et `sync`.
 */

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  neutralizeCsvFormula,
  escapeCsvCell,
  exportDiffusionContactsCsv,
  downloadDiffusionCsvTemplate,
  parseDiffusionContactsCsv,
  buildMergedContactUpdate
} from '../src/utils/diffusionCsvUtils.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const {
  DIFFUSION_BREVO_ATTRIBUTES,
  executeDiffusionBrevoAction
} = require('../functions/helpers/diffusionBrevoSyncHelper.js');

/** Construit un Firestore Admin mocké en mémoire pour tester `executeDiffusionBrevoAction`. */
function createMockDb({ users = {}, associations = {}, credentials = {}, contacts = {} } = {}) {
  const batchUpdates = [];
  const docWrap = (path, getObj, setObj) => ({
    path,
    async get() {
      const val = getObj();
      return { exists: val !== undefined, id: path.split('/').pop(), data: () => val };
    },
    async set(patch) {
      setObj(patch);
    },
    async update(patch) {
      setObj(patch);
    }
  });

  return {
    batchUpdates,
    batch() {
      const ops = [];
      return {
        update(ref, patch) { ops.push({ ref, patch }); },
        async commit() {
          for (const op of ops) {
            batchUpdates.push({ path: op.ref.path, patch: op.patch });
            await op.ref.update(op.patch);
          }
        }
      };
    },
    collection(name) {
      if (name === 'users') {
        return {
          doc: (uid) => docWrap(`users/${uid}`, () => users[uid], (p) => { users[uid] = { ...(users[uid] || {}), ...p }; })
        };
      }
      if (name === 'associations') {
        return {
          doc: (groupId) => ({
            ...docWrap(
              `associations/${groupId}`,
              () => associations[groupId],
              (p) => { associations[groupId] = { ...(associations[groupId] || {}), ...p }; }
            ),
            collection(subName) {
              if (subName === 'private_settings') {
                return {
                  doc: (docId) => docWrap(
                    `associations/${groupId}/private_settings/${docId}`,
                    () => credentials[groupId],
                    (p) => { credentials[groupId] = { ...(credentials[groupId] || {}), ...p }; }
                  )
                };
              }
              if (subName === 'contacts_diffusion') {
                return {
                  async get() {
                    const map = contacts[groupId] || {};
                    const docs = Object.entries(map).map(([id, data]) => ({
                      id,
                      data: () => data,
                      ref: docWrap(
                        `associations/${groupId}/contacts_diffusion/${id}`,
                        () => map[id],
                        (p) => { map[id] = { ...(map[id] || {}), ...p }; }
                      )
                    }));
                    return { empty: docs.length === 0, size: docs.length, docs };
                  }
                };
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
// 1. TESTS LOT A — CSV EXPORT / PARSEUR / DÉDOUBLONNAGE / ANTI-FORMULES
// ============================================================================

// Neutralisation anti-injection de formules tableur
assert.equal(neutralizeCsvFormula('=SUM(A1:A2)'), "'=SUM(A1:A2)");
assert.equal(neutralizeCsvFormula('+33612345678'), "'+33612345678");
assert.equal(neutralizeCsvFormula('-10'), "'-10");
assert.equal(neutralizeCsvFormula('@cmd'), "'@cmd");
assert.equal(neutralizeCsvFormula('\tcalc'), "'\tcalc");
assert.equal(neutralizeCsvFormula('Mairie de Lyon'), 'Mairie de Lyon');
assert.equal(escapeCsvCell('=1+1; "test"'), '"\'=1+1; ""test"""');

// Export CSV UTF-8 BOM + séparateur ';' + neutralisation
const exported = exportDiffusionContactsCsv([
  { nom_structure: '=Festival', nom_contact: 'Ana "Lulu"', type: 'Festival', email: 'ana@fest.org', ville: 'Nantes', notes: 'Ligne 1\nLigne 2' }
], 'Troupe Test');
assert.ok(exported.startsWith('\uFEFF'), 'L’export doit débuter par un BOM UTF-8');
assert.ok(exported.includes('"\'=Festival"'), 'Les formules doivent être neutralisées à l’export');
assert.ok(exported.includes('"Ana ""Lulu"""'), 'Les guillemets internes doivent être doublés');

// Gabarit téléchargeable
const templateCsv = downloadDiffusionCsvTemplate();
assert.ok(templateCsv.startsWith('\uFEFF'));
assert.ok(templateCsv.includes('Mairie') && templateCsv.includes('Festival'));

// Parseur RFC-4180 (séparateur ';', guillemets, notes multilignes, dédoublonnage existant + intra-fichier)
const existing = [
  { id: 'c_exist_1', nom_structure: 'Mairie de Tours', nom_contact: '', email: 'culture@tours.fr', ville: 'Tours', type: 'Mairie', notes: 'Déjà contacté' },
  { id: 'c_exist_2', nom_structure: 'Théâtre du Nord', nom_contact: 'Paul', email: '', ville: 'Lille', type: 'Salle', notes: '' }
];

const csvSemi = [
  'Structure;Nom du contact;Catégorie;Courriel;Téléphone;Ville;Prochaine relance;Notes',
  '"Festival ""Soleil""";Claire Martin;festival;claire@soleil.org;0611223344;Toulouse;15/05/2026;"Appel positif\nBudget 2500€"',
  'Mairie de Tours;Jean Dupont;Collectivité;CULTURE@TOURS.FR;;Tours;;Nouvelle note',
  'Théâtre du Nord;Pauline;Salle;;0320000000;Lille;;Sans mail mais doublon structure+ville',
  'Association Sans Mail;Léo;Autre;;;Bordeaux;;Contact CRM sans email valide',
  'Festival Doublon Intra;Claire;Festival;claire@soleil.org;;Toulouse;;Doublon intra-fichier',
  'Structure Email Cassé;Test;Autre;pas-un-email;;Paris;;Doit être en erreur',
  ';;;sansnom@test.fr;;Lyon;;Sans nom ni structure'
].join('\r\n');

const parsedSemi = parseDiffusionContactsCsv(csvSemi, existing);
assert.equal(parsedSemi.delimiter, ';');
assert.equal(parsedSemi.validNew.length, 2, '2 nouveaux contacts valides attendus (avec et sans email)');
assert.equal(parsedSemi.validNew[0].contact.nom_structure, 'Festival "Soleil"');
assert.equal(parsedSemi.validNew[0].contact.date_prochaine_relance, '2026-05-15');
assert.equal(parsedSemi.validNew[0].contact.notes, 'Appel positif\nBudget 2500€');
assert.equal(parsedSemi.validNew[1].missingEmail, true, 'Contact sans email toléré pour le CRM');
assert.equal(parsedSemi.duplicates.length, 3, '3 doublons attendus (email existant, structure+ville existant, intra-fichier)');
assert.equal(parsedSemi.duplicates[0].matchedBy, 'email');
assert.equal(parsedSemi.duplicates[1].matchedBy, 'structure_city');
assert.equal(parsedSemi.duplicates[2].intraFile, true);
assert.equal(parsedSemi.errors.length, 2, '2 erreurs attendues (email invalide + nom manquant)');
assert.equal(parsedSemi.errors[0].code, 'invalid_email');
assert.equal(parsedSemi.errors[1].code, 'missing_name');

// Auto-détection virgule (',') + en-têtes EN/PT
const csvComma = 'Organization,Name,Tipo,Email,Cidade\n"Carnaval, Olinda",Maria,Carnaval,maria@olinda.br,Olinda';
const parsedComma = parseDiffusionContactsCsv(csvComma, []);
assert.equal(parsedComma.delimiter, ',');
assert.equal(parsedComma.validNew.length, 1);
assert.equal(parsedComma.validNew[0].contact.nom_structure, 'Carnaval, Olinda');
assert.equal(parsedComma.validNew[0].contact.type, 'Carnaval');

// Merge non-destructif (ne jamais écraser un champ rempli par du vide)
const merged = buildMergedContactUpdate(existing[0], {
  nom_structure: 'Mairie de Tours',
  nom_contact: 'Jean Dupont',
  email: '',
  ville: '',
  notes: ''
});
assert.equal(merged.nom_contact, 'Jean Dupont');
assert.equal('email' in merged, false, 'Un email vide ne doit pas écraser un email existant');
assert.equal('notes' in merged, false, 'Une note vide ne doit pas écraser une note existante');

// ============================================================================
// 2. TESTS LOT B — GARDE-FOUS MULTI-TENANT BREVO DIFFUSION
// ============================================================================

const baseUsers = {
  uid_diff: { groupId: 'groupe_alpha', role: 'member', tags: ['Diffusion'], statutActuel: 'active' },
  uid_other: { groupId: 'groupe_beta', role: 'admin', tags: ['Diffusion'], statutActuel: 'active' }
};

// 2.1 Rejet cross-tenant
await assert.rejects(
  () => executeDiffusionBrevoAction({
    db: createMockDb({ users: baseUsers, associations: { groupe_alpha: { nom: 'Alpha' } } }),
    uid: 'uid_other',
    data: { groupId: 'groupe_alpha', action: 'sync' },
    nowSentinel: 'MOCK_TS'
  }),
  /non autorisée|Droits/i,
  'Un utilisateur d’un autre groupe doit être rejeté'
);

// 2.2 Rejet sans clé API propre à l'association (zéro fallback clé plateforme)
await assert.rejects(
  () => executeDiffusionBrevoAction({
    db: createMockDb({
      users: baseUsers,
      associations: { groupe_alpha: { nom: 'Alpha', brevoDiffusionListId: '12' } },
      credentials: { groupe_alpha: {} }
    }),
    uid: 'uid_diff',
    data: { groupId: 'groupe_alpha', action: 'sync' },
    nowSentinel: 'MOCK_TS'
  }),
  /Aucune clé API Brevo propre/i,
  'Sans clé API propre à l’association, la synchro doit être refusée (zéro fallback plateforme)'
);

// 2.3 Rejet clé SMTP `xsmtpsib-`
await assert.rejects(
  () => executeDiffusionBrevoAction({
    db: createMockDb({
      users: baseUsers,
      associations: { groupe_alpha: { nom: 'Alpha', brevoDiffusionListId: '12' } },
      credentials: { groupe_alpha: { brevoApiKey: 'xsmtpsib-wrong-key' } }
    }),
    uid: 'uid_diff',
    data: { groupId: 'groupe_alpha', action: 'sync' },
    nowSentinel: 'MOCK_TS'
  }),
  /xsmtpsib-/i,
  'Une clé SMTP xsmtpsib- doit être rejetée explicitement'
);

// 2.4 Rejet collision `brevoDiffusionListId === brevoListId`
await assert.rejects(
  () => executeDiffusionBrevoAction({
    db: createMockDb({
      users: baseUsers,
      associations: { groupe_alpha: { nom: 'Alpha', brevoDiffusionListId: '5' } },
      credentials: { groupe_alpha: { brevoApiKey: 'xkeysib-tenant-alpha', brevoListId: '5' } }
    }),
    uid: 'uid_diff',
    data: { groupId: 'groupe_alpha', action: 'sync' },
    nowSentinel: 'MOCK_TS'
  }),
  /distincte de la liste Newsletter/i,
  'La liste Diffusion ne peut pas être identique à la liste Newsletter publique'
);

// 2.5 Auto-création des attributs manquants + synchro contacts + skip sans email
const fetchCalls = [];
const mockFetchSync = async (url, opts) => {
  fetchCalls.push({ url, method: opts?.method, body: opts?.body ? JSON.parse(opts.body) : null, apiKey: opts?.headers?.['api-key'] });
  if (url.endsWith('/contacts/attributes')) {
    return { ok: true, status: 200, async json() { return { attributes: [{ name: 'STRUCTURE' }, { name: 'VILLE' }] }; } };
  }
  if (url.includes('/contacts/attributes/normal/')) {
    return { ok: true, status: 201, async json() { return {}; } };
  }
  if (url.endsWith('/contacts')) {
    return { ok: true, status: 201, async json() { return { id: 999 }; } };
  }
  throw new Error(`URL inattendue : ${url}`);
};

const dbForSync = createMockDb({
  users: baseUsers,
  associations: { groupe_alpha: { nom: 'Alpha', brevoDiffusionListId: '12' } },
  credentials: { groupe_alpha: { brevoApiKey: 'xkeysib-tenant-alpha', brevoListId: '2' } },
  contacts: {
    groupe_alpha: {
      c1: { nom_structure: 'Mairie Alpha', nom_contact: 'Luc', email: 'luc@mairie.fr', ville: 'Rennes', type: 'Mairie', telephone: '0299000000', relation_directe: true, statut_prospection: 'contact_1', mois_cible: '06' },
      c2: { nom_structure: 'Festival Sans Mail', nom_contact: 'Sam', email: '', ville: 'Brest', type: 'Festival' },
      c3: { nom_structure: 'Mairie Sans Contact', nom_contact: '', email: 'accueil@mairie2.fr', ville: 'Vannes', type: 'Mairie', relation_directe: false, statut_prospection: 'non_contacte', mois_cible: '' },
      c4: { nom_structure: 'Salle Bloquée', nom_contact: 'Eva', email: 'eva@blocked.fr', ville: 'Nantes', type: 'Salle', ne_pas_relancer: true }
    }
  }
});

const syncRes = await executeDiffusionBrevoAction({
  db: dbForSync,
  uid: 'uid_diff',
  data: { groupId: 'groupe_alpha', action: 'sync' },
  fetchFn: mockFetchSync,
  nowSentinel: 'MOCK_TS'
});

assert.equal(syncRes.success, true);
assert.equal(syncRes.synced, 2);
assert.equal(syncRes.skippedNoEmail, 1);
assert.equal(syncRes.skippedBlocked, 1, 'La double barrière serveur doit exclure ne_pas_relancer');
assert.equal(syncRes.errors, 0);
assert.equal(syncRes.listId, 12);
assert.equal(syncRes.createdAttributes.length, DIFFUSION_BREVO_ATTRIBUTES.length - 2, 'Doit auto-créer uniquement les attributs absents');
assert.ok(!syncRes.createdAttributes.includes('STRUCTURE') && !syncRes.createdAttributes.includes('VILLE'));
assert.ok(syncRes.createdAttributes.includes('RELATION_DIRECTE'));
assert.ok(syncRes.createdAttributes.includes('STATUT_PROSPECT'));
assert.ok(syncRes.createdAttributes.includes('MOIS_CIBLE'));
const contactCalls = fetchCalls.filter((c) => c.url.endsWith('/contacts'));
assert.equal(contactCalls.length, 2);
const lucCall = contactCalls.find((c) => c.body.email === 'luc@mairie.fr');
assert.equal(lucCall.apiKey, 'xkeysib-tenant-alpha');
assert.deepEqual(lucCall.body.listIds, [12]);
assert.equal(lucCall.body.attributes.STRUCTURE, 'Mairie Alpha');
assert.equal(lucCall.body.attributes.CONTACT, 'Luc');
assert.equal(lucCall.body.attributes.RELATION_DIRECTE, 'true');
assert.equal(lucCall.body.attributes.STATUT_PROSPECT, 'contact_1');
assert.equal(lucCall.body.attributes.MOIS_CIBLE, '06');
assert.equal(lucCall.body.attributes.GROUPE_ID, 'groupe_alpha');
const unnamedCall = contactCalls.find((c) => c.body.email === 'accueil@mairie2.fr');
assert.equal(unnamedCall.body.attributes.CONTACT, '', 'CONTACT doit rester vide si nom_contact absent');
assert.equal(unnamedCall.body.attributes.RELATION_DIRECTE, 'false');
assert.ok(!contactCalls.some((c) => c.body.email === 'eva@blocked.fr'), 'Un contact bloqué ne doit jamais être envoyé à Brevo');
assert.equal(dbForSync.batchUpdates.length, 2);
assert.equal(dbForSync.batchUpdates[0].patch.brevoDiffusionStatus, 'synced');

// 2.6 Action `create_list`
const dbForList = createMockDb({
  users: baseUsers,
  associations: { groupe_alpha: { nom: 'Troupe Alpha' } },
  credentials: { groupe_alpha: { brevoApiKey: 'xkeysib-tenant-alpha' } }
});
const mockFetchList = async (url, opts) => {
  if (url.includes('/contacts/folders')) {
    return { ok: true, status: 200, async json() { return { folders: [{ id: 7, name: 'Default' }] }; } };
  }
  if (url.endsWith('/contacts/lists')) {
    const body = JSON.parse(opts.body);
    assert.equal(body.folderId, 7);
    assert.equal(body.name, 'Troupe Alpha - Organisateurs Diffusion');
    return { ok: true, status: 201, async json() { return { id: 34 }; } };
  }
  throw new Error(`URL inattendue : ${url}`);
};

const listRes = await executeDiffusionBrevoAction({
  db: dbForList,
  uid: 'uid_diff',
  data: { groupId: 'groupe_alpha', action: 'create_list' },
  fetchFn: mockFetchList,
  nowSentinel: 'MOCK_TS'
});
assert.equal(listRes.success, true);
assert.equal(listRes.listId, '34');
const savedAssoc = (await dbForList.collection('associations').doc('groupe_alpha').get()).data();
assert.equal(savedAssoc.brevoDiffusionListId, '34');

// 2.7 Action `create_wave_list` & `sync` avec `persistListId: false`
const dbForWave = createMockDb({
  users: baseUsers,
  associations: { groupe_alpha: { nom: 'Troupe Alpha', brevoDiffusionListId: '12' } },
  credentials: { groupe_alpha: { brevoApiKey: 'xkeysib-tenant-alpha', brevoListId: '2' } },
  contacts: {
    groupe_alpha: {
      c1: { nom_structure: 'Mairie Alpha', email: 'luc@mairie.fr' }
    }
  }
});
const waveListRes = await executeDiffusionBrevoAction({
  db: dbForWave,
  uid: 'uid_diff',
  data: { groupId: 'groupe_alpha', action: 'create_wave_list', waveLabel: 'Vague 1 (1-60)' },
  fetchFn: async (url, opts) => {
    if (url.includes('/contacts/folders')) return { ok: true, status: 200, async json() { return { folders: [{ id: 7 }] }; } };
    if (url.endsWith('/contacts/lists')) {
      assert.equal(JSON.parse(opts.body).name, 'Troupe Alpha - Diffusion Vague 1 (1-60)');
      return { ok: true, status: 201, async json() { return { id: 88 }; } };
    }
    throw new Error(`URL inattendue : ${url}`);
  }
});
assert.equal(waveListRes.listId, '88');
assert.equal(waveListRes.persisted, false);
assert.equal((await dbForWave.collection('associations').doc('groupe_alpha').get()).data().brevoDiffusionListId, '12', 'create_wave_list ne doit jamais écraser brevoDiffusionListId');

await executeDiffusionBrevoAction({
  db: dbForWave,
  uid: 'uid_diff',
  data: { groupId: 'groupe_alpha', action: 'sync', listId: '88', persistListId: false, contactIds: ['c1'] },
  fetchFn: mockFetchSync,
  nowSentinel: 'MOCK_TS'
});
assert.equal((await dbForWave.collection('associations').doc('groupe_alpha').get()).data().brevoDiffusionListId, '12', 'persistListId:false ne doit jamais écraser brevoDiffusionListId');

// ============================================================================
// 3. PARITÉ i18n FR / PT SUR LES SECTIONS MODIFIÉES
// ============================================================================
function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) keys.push(...flattenKeys(v, full));
    else keys.push(full);
  }
  return keys.sort();
}
assert.deepEqual(flattenKeys(fr.diffusion.crm), flattenKeys(pt.diffusion.crm), 'Parité 1:1 requise sur diffusion.crm');
assert.deepEqual(flattenKeys(fr.diffusion.email), flattenKeys(pt.diffusion.email), 'Parité 1:1 requise sur diffusion.email');
assert.deepEqual(flattenKeys(fr.studio.communication), flattenKeys(pt.studio.communication), 'Parité 1:1 requise sur studio.communication');

console.log('✅ Tous les tests Diffusion CSV & Brevo Sync multi-tenant sont PASS.');
