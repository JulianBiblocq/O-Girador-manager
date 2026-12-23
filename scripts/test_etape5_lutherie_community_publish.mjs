/**
 * Recette Étape 5 — Publication communautaire des fiches Lutherie (`/documents` + `/instrument_models`).
 * Vérifie :
 *  1. Le helper serveur `lutherieDocumentsCommunityHelper.js` (attribution, prime +25 pts unique, rejet CR/costumerie, purge stock privé).
 *  2. L'alignement de `lutherieModelsActionsHelper.js` (`authorUid`, `publicationStatus`, `tier`).
 *  3. Les clés i18n FR | PT-BR et le branchement UI (`LutherieDocumentsTable.jsx` & `FabricationCard.jsx`).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  PRIVATE_STOCK_FORBIDDEN_KEYS,
  isPublishableLutherieDocument,
  sanitizePublicLutherieDocData,
  buildPublicLutherieDocUpdate,
  executeLutherieDocCommunityAction,
} = require('../functions/helpers/lutherieDocumentsCommunityHelper.js');
const { executeLutherieModelsAction } = require('../functions/helpers/lutherieModelsActionsHelper.js');

function createMockDb(seed = {}) {
  const store = new Map();
  for (const [col, docs] of Object.entries(seed)) {
    for (const [id, data] of Object.entries(docs)) {
      store.set(`${col}/${id}`, structuredClone(data));
    }
  }
  const makeRef = (col, id) => ({
    path: `${col}/${id}`,
    id,
    async get() {
      const data = store.get(`${col}/${id}`);
      return { exists: data !== undefined, id, data: () => (data ? structuredClone(data) : undefined) };
    },
    async update(patch) {
      const cur = store.get(`${col}/${id}`) || {};
      const next = { ...cur };
      for (const [k, v] of Object.entries(patch)) {
        if (v && typeof v === 'object' && v.constructor?.name === 'DeleteTransform') delete next[k];
        else if (v && typeof v === 'object' && v.constructor?.name === 'NumericIncrementTransform') next[k] = Number(next[k] || 0) + Number(v.operand || 0);
        else next[k] = v;
      }
      store.set(`${col}/${id}`, next);
    },
    async set(data, opts) {
      store.set(`${col}/${id}`, opts?.merge ? { ...(store.get(`${col}/${id}`) || {}), ...data } : structuredClone(data));
    },
  });
  return {
    store,
    collection: (col) => ({ doc: (id) => makeRef(col, id) }),
    batch: () => {
      const ops = [];
      return {
        update: (ref, patch) => ops.push(() => ref.update(patch)),
        set: (ref, data, opts) => ops.push(() => ref.set(data, opts)),
        commit: async () => { for (const op of ops) await op(); },
      };
    },
  };
}

// 1. Filtrage publiable & assainissement des champs privés
assert.equal(isPublishableLutherieDocument({ categoryId: 'TutosFabrication', titre: 'Monter une alfaia' }), true);
assert.equal(isPublishableLutherieDocument({ type: 'fabrication', titre: 'Tailler un pirulito' }), true);
assert.equal(isPublishableLutherieDocument({ categoryId: 'TutosFabrication', type: 'report' }), false);
assert.equal(isPublishableLutherieDocument({ categoryId: 'TutosFabrication', domaine: 'costumerie' }), false);
assert.equal(isPublishableLutherieDocument({ categoryId: 'ComptesRendus', titre: 'PV CA' }), false);

const rawWithPrivateStock = {
  titre: 'Montage Alfaia 22"',
  instrumentConcerne: 'Alfaia',
  materielRequis: 'Peau de chèvre, corde 6mm',
  outilsNecessaires: 'Couteau rond',
  contenuFabrication: '<p>Étape d’atelier</p>',
  quantiteStock: 14,
  seuilCritique: 2,
  prixAchat: 85,
  fournisseur: 'Fournisseur Privé',
  localStockage: 'Local B',
};
const sanitized = sanitizePublicLutherieDocData(rawWithPrivateStock);
assert.equal(sanitized.titre, 'Montage Alfaia 22"');
for (const forbidden of PRIVATE_STOCK_FORBIDDEN_KEYS) {
  assert.equal(Object.prototype.hasOwnProperty.call(sanitized, forbidden), false, `Champ privé exposé: ${forbidden}`);
}

// 2. Contrats toggle + sanitization réelle + prime unique +25 pts d'Axé
const togglePlan = buildPublicLutherieDocUpdate({
  docData: rawWithPrivateStock,
  groupId: 'troupe_alpha',
  assocData: { name: 'Batuque Alpha' },
  callerUid: 'uid_luthier',
});
assert.equal(togglePlan.nextPublic, true);
assert.equal(togglePlan.publicationStatus, 'published');
assert.equal(togglePlan.updates.authorGroupId, 'troupe_alpha');
assert.equal(togglePlan.updates.authorName, 'Batuque Alpha');
assert.equal(togglePlan.updates.authorUid, 'uid_luthier');
assert.equal(togglePlan.rewardAwarded, true);
assert.equal(togglePlan.sanitizedPublicData.titre, rawWithPrivateStock.titre);
for (const forbidden of PRIVATE_STOCK_FORBIDDEN_KEYS) {
  assert.equal(Object.prototype.hasOwnProperty.call(togglePlan.sanitizedPublicData, forbidden), false);
}

const db = createMockDb({
  associations: { troupe_alpha: { name: 'Batuque Alpha', contributionPoints: 10 } },
  documents: { doc_1: { ...rawWithPrivateStock, categoryId: 'TutosFabrication', groupId: 'troupe_alpha', isPublic: false } },
  instrument_models: { mod_1: { nom: 'Alfaia Pro', groupId: 'troupe_alpha', isPublic: false } },
});
const callerData = { groupId: 'troupe_alpha', role: 'mestre', statutActuel: 'active', onboardingCompleted: true };

const pub1 = await executeLutherieDocCommunityAction({
  db, action: 'toggle_lutherie_doc_public', payload: { groupId: 'troupe_alpha', docId: 'doc_1' },
  callerData, callerUid: 'uid_mestre', isSystemAdmin: false,
});
assert.equal(pub1.isPublic, true);
assert.equal(pub1.rewardAwarded, true);
assert.equal(db.store.get('documents/doc_1').authorGroupId, 'troupe_alpha');
assert.equal(db.store.get('documents/doc_1').authorUid, 'uid_mestre');
assert.equal(db.store.get('documents/doc_1').publicationStatus, 'published');
assert.equal(db.store.get('associations/troupe_alpha').contributionPoints, 35);
for (const forbidden of PRIVATE_STOCK_FORBIDDEN_KEYS) {
  assert.equal(Object.prototype.hasOwnProperty.call(db.store.get('documents/doc_1'), forbidden), false);
}

// Dépublication puis republication : pas de double prime
const unpub = await executeLutherieDocCommunityAction({
  db, action: 'toggle_lutherie_doc_public', payload: { groupId: 'troupe_alpha', docId: 'doc_1' },
  callerData, callerUid: 'uid_mestre', isSystemAdmin: false,
});
assert.equal(unpub.isPublic, false);
assert.equal(unpub.rewardAwarded, false);
const pub2 = await executeLutherieDocCommunityAction({
  db, action: 'toggle_lutherie_doc_public', payload: { groupId: 'troupe_alpha', docId: 'doc_1' },
  callerData, callerUid: 'uid_mestre', isSystemAdmin: false,
});
assert.equal(pub2.isPublic, true);
assert.equal(pub2.rewardAwarded, false);
assert.equal(db.store.get('associations/troupe_alpha').contributionPoints, 35);

// 3. Alignement toggle_model_public
const modPub = await executeLutherieModelsAction({
  db, action: 'toggle_model_public', payload: { groupId: 'troupe_alpha', modelId: 'mod_1' },
  callerData, callerUid: 'uid_mestre', isSystemAdmin: false,
});
assert.equal(modPub.isPublic, true);
assert.equal(modPub.rewardAwarded, true);
assert.equal(db.store.get('instrument_models/mod_1').authorUid, 'uid_mestre');
assert.equal(db.store.get('instrument_models/mod_1').publicationStatus, 'published');
assert.equal(db.store.get('instrument_models/mod_1').tier, 'lutherie');

// 4. Vérification UI & parité i18n FR | PT-BR & purge code mort
const tableSrc = fs.readFileSync('src/components/documents/LutherieDocumentsTable.jsx', 'utf8');
const cardSrc = fs.readFileSync('src/components/FabricationCard.jsx', 'utf8');
const shareBtnSrc = fs.readFileSync('src/components/documents/LutherieCommunityShareButton.jsx', 'utf8');
const demoCatSrc = fs.readFileSync('src/demo/demoLutherieCatalogSimulator.js', 'utf8');
const frSrc = fs.readFileSync('src/locales/fr.js', 'utf8');
const ptSrc = fs.readFileSync('src/locales/pt.js', 'utf8');
assert.match(tableSrc, /LutherieCommunityShareButton/);
assert.doesNotMatch(tableSrc, /_onEditDoc/);
assert.match(cardSrc, /LutherieCommunityShareButton/);
assert.match(shareBtnSrc, /communityShareRewardHint/);
assert.doesNotMatch(shareBtnSrc, /onToggled/);
assert.match(demoCatSrc, /sanitizeLutheriePublicPayload\(/);
for (const key of ['communityShareBtn', 'communityPublishedBadge', 'communityPendingBadge', 'communityShareTitle', 'communityUnpublishTitle', 'communityShareError', 'communityShareRewardHint']) {
  assert.match(frSrc, new RegExp(`${key}:`), `Clé FR manquante: ${key}`);
  assert.match(ptSrc, new RegExp(`${key}:`), `Clé PT manquante: ${key}`);
}

console.log('✅ Étape 5 Organizador : partage communautaire Lutherie (/documents + /instrument_models), purge stock & i18n validés.');
