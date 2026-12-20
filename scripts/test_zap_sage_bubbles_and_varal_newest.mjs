import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { createRequire } from 'module';
import { shouldHideAutoEmptyEventAlbum, getEffectiveDocumentUploadMs, computeNewestDocumentId } from '../src/utils/varalNewestDocHelper.js';

const require = createRequire(import.meta.url);
const { buildVaralAlbumDocPayload, syncEventVaralAlbumDoc } = require('../functions/helpers/framaspaceVaralAlbumHelper.js');

const rootDir = process.cwd();
const read = (rel) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

console.log('1. Verification Zap Vert Sauge (jetons CSS + contraste + zero #hex)...');
const css = read('src/styles/zap-bubbles.css');
const requiredTokens = [
  '--zap-own-bg', '--zap-own-border', '--zap-own-border-soft', '--zap-own-text',
  '--zap-own-accent', '--zap-own-muted', '--zap-own-surface', '--zap-own-danger'
];
for (const token of requiredTokens) {
  const matches = css.match(new RegExp(`${token}\\s*:`, 'g')) || [];
  assert(matches.length >= 2, `Jeton ${token} absent en mode clair ou sombre`);
}

const zapJsxFiles = [
  'src/components/forum/WidgetZapPanel.jsx',
  'src/components/chat/PrivateChatMessageBubble.jsx',
  'src/components/chat/PrivateChatBubbleMedia.jsx',
  'src/components/forum/MessageReadReceipt.jsx'
];
for (const rel of zapJsxFiles) {
  const content = read(rel);
  assert(!/#[0-9a-fA-F]{3,8}\b/.test(content), `Couleur #hex en dur detectee dans ${rel}`);
  assert(!content.includes('--color-cordel-vert'), `--color-cordel-vert interdit dans ${rel}`);
  assert(content.includes('--zap-own-'), `Jetons --zap-own-* non utilises dans ${rel}`);
}
const readReceiptCode = read('src/components/forum/MessageReadReceipt.jsx');
assert(!readReceiptCode.includes('text-amber-300'), 'MessageReadReceipt ne doit plus utiliser text-amber-300');
assert(!readReceiptCode.includes('text-cordel-bg-light/60'), 'MessageReadReceipt ne doit plus utiliser text-cordel-bg-light/60');
const bubbleCode = read('src/components/chat/PrivateChatMessageBubble.jsx');
assert(!bubbleCode.includes('--color-cordel-rouge'), 'La bulle envoyee ne doit plus utiliser --color-cordel-rouge');
console.log('   OK Zap Vert Sauge certifie.');

console.log('2. Verification Varal Option 1A (publierSurVaral: false & dates separees)...');
const eventCreationCode = read('src/utils/eventCreationUtils.js');
assert(
  eventCreationCode.includes('publierSurVaral: formData.publierSurVaral !== undefined ? Boolean(formData.publierSurVaral) : false'),
  'eventCreationUtils doit initialiser publierSurVaral a false par defaut'
);
const eventFormFieldsCode = read('src/components/agenda/EventFormFields.jsx');
assert(
  eventFormFieldsCode.includes('updated.publierSurVaral = false;'),
  'EventFormFields doit initialiser publierSurVaral a false par defaut'
);

const mockStore = [];
const makeMockDb = () => ({
  collection: () => ({
    where(field, _op, value) {
      const filters = [{ field, value }];
      const chain = {
        where(f, _o, v) { filters.push({ field: f, value: v }); return chain; },
        async get() {
          const docs = mockStore.filter((item) => filters.every((fl) => item.data[fl.field] === fl.value))
            .map((item) => ({
              id: item.id,
              data: () => ({ ...item.data }),
              ref: {
                update: async (patch) => { Object.assign(item.data, patch); },
                delete: async () => {
                  const idx = mockStore.indexOf(item);
                  if (idx >= 0) mockStore.splice(idx, 1);
                }
              }
            }));
          return { empty: docs.length === 0, docs };
        }
      };
      return chain;
    },
    async add(data) {
      const id = `doc_${mockStore.length + 1}`;
      mockStore.push({ id, data: { ...data } });
      return { id };
    }
  })
});

const mockDb = makeMockDb();
const resSkip = await syncEventVaralAlbumDoc({
  db: mockDb, groupId: 'asso1', eventId: 'ev1',
  eventData: { titre: 'Concert test', dateDebut: '2027-03-15T20:00' },
  albumUrl: 'https://cloud.test/s/abc'
});
assert.strictEqual(resSkip.action, 'skipped');
assert.strictEqual(mockStore.length, 0, 'Aucun livret ne doit etre cree si publierSurVaral !== true');

const fixedNow = '2026-12-20T19:00:00.000Z';
const resCreate = await syncEventVaralAlbumDoc({
  db: mockDb, groupId: 'asso1', eventId: 'ev1',
  eventData: { titre: 'Concert test', dateDebut: '2027-03-15T20:00', publierSurVaral: true },
  albumUrl: 'https://cloud.test/s/abc',
  nowIso: fixedNow
});
assert.strictEqual(resCreate.action, 'created');
assert.strictEqual(mockStore[0].data.dateAjout, fixedNow, 'dateAjout doit etre la vraie date de publication');
assert.strictEqual(mockStore[0].data.publishedAt, fixedNow, 'publishedAt doit etre la vraie date de publication');
assert.strictEqual(mockStore[0].data.eventDate, '2027-03-15T20:00', 'eventDate doit stocker la date evenement');
assert.strictEqual(mockStore[0].data.manuallyPublishedOnVaral, true);

const payloadCheck = buildVaralAlbumDocPayload({
  groupId: 'asso1', eventId: 'ev1',
  eventData: { titre: 'Test', dateDebut: '2025-01-10T18:00' },
  fileUrl: 'https://cloud.test/s/xyz', nowIso: fixedNow
});
assert.strictEqual(payloadCheck.dateAjout, fixedNow);
assert.strictEqual(payloadCheck.eventDate, '2025-01-10T18:00');

const resDel = await syncEventVaralAlbumDoc({
  db: mockDb, groupId: 'asso1', eventId: 'ev1',
  eventData: { publierSurVaral: false }, albumUrl: 'https://cloud.test/s/abc'
});
assert.strictEqual(resDel.action, 'deleted');
assert.strictEqual(mockStore.length, 0, 'Le livret doit etre retire quand publierSurVaral passe a false');
console.log('   OK Varal Option 1A certifie.');

console.log('3. Verification Varal Option 2A (newestDocumentId sans limite de jours)...');
const nowMs = new Date('2026-12-20T18:00:00.000Z').getTime();
const eventsById = {
  evFuture: { id: 'evFuture', dateDebut: '2027-03-15T19:00', publierSurVaral: true },
  evUnpub: { id: 'evUnpub', dateDebut: '2026-11-01T19:00', publierSurVaral: false },
  evPast: { id: 'evPast', dateDebut: '2026-01-15T19:00', publierSurVaral: true }
};

const docs = [
  { id: 'futureEmpty', categoryId: 'PhotosPrestations', type: 'dossier_externe', eventId: 'evFuture', dateAjout: '2027-03-15T19:00', fileUrl: 'https://cloud.test/s/f1' },
  { id: 'zeroMedia', categoryId: 'PhotosPrestations', type: 'dossier_externe', dateAjout: '2026-12-19T12:00:00.000Z', mediaCount: 0, fileUrl: 'https://cloud.test/s/z1' },
  { id: 'unpubAlbum', categoryId: 'PhotosPrestations', type: 'dossier_externe', eventId: 'evUnpub', dateAjout: '2026-12-18T12:00:00.000Z', fileUrl: 'https://cloud.test/s/u1' },
  { id: 'galettes', titre: '[Album] Les galettes du monde', categoryId: 'PhotosPrestations', type: 'dossier_externe', eventId: 'evPast', dateAjout: '2026-01-15T19:00', fileUrl: 'https://cloud.test/s/g1' },
  { id: 'oldToada', titre: 'Toada 90 jours', categoryId: 'Toadas', dateAjout: '2026-09-20T10:00:00.000Z' }
];

assert.strictEqual(shouldHideAutoEmptyEventAlbum(docs[0], eventsById, nowMs), true);
assert.strictEqual(shouldHideAutoEmptyEventAlbum(docs[1], eventsById, nowMs), true);
assert.strictEqual(shouldHideAutoEmptyEventAlbum(docs[2], eventsById, nowMs), true);
assert.strictEqual(shouldHideAutoEmptyEventAlbum(docs[3], eventsById, nowMs), false, 'Album passe non vide doit rester visible');
assert.strictEqual(getEffectiveDocumentUploadMs(docs[0], eventsById, nowMs), 0, 'Date future ne doit pas compter');
assert.strictEqual(getEffectiveDocumentUploadMs(docs[3], eventsById, nowMs), 0, 'dateAjout egale a eventDate doit etre ignoree');
assert.strictEqual(computeNewestDocumentId(docs, eventsById, nowMs), 'oldToada', 'La Toada > 30 jours doit garder le badge Nouveau');
console.log('   OK Varal Option 2A certifie.\nTOUS LES TESTS PASSENT (100% PASS).');
