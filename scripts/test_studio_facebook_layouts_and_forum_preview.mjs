import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import {
  ALLOWED_FACEBOOK_LAYOUT_IDS,
  sanitizeFacebookLayout,
  getAvailableFacebookLayouts,
  resolveFacebookLayout,
  getFacebookLayoutMeta,
  getFacebookOverflowCount
} from '../src/components/studio/preview/facebookLayoutCatalog.js';
import {
  extractEventFacebookLayout,
  hasSelectedStudioEventChanged
} from '../src/utils/studioSocialEventsUtils.js';
import { initDemoSession, getDemoDoc, setDemoDoc, switchDemoPersona } from '../src/demo/demoManager.js';
import { simulateDemoCommsStudioVitrine } from '../src/demo/demoCommsStudioVitrineSimulator.js';
import { fr as frLocale } from '../src/locales/fr.js';
import { pt as ptLocale } from '../src/locales/pt.js';

const require = createRequire(import.meta.url);
const { handleManageCommsStudioVitrine } = require('../functions/helpers/commsStudioVitrineCallableHelper');
const { sanitizeFacebookLayout: sanitizeServerLayout } = require('../functions/helpers/studioValidationPolicyHelper');

/**
 * Suite de tests automatisés — Passe 5 :
 * Gabarits multi-photos Facebook partagés (Studio Social <-> Porte-Voix).
 */

function createInMemoryDb(seed = {}) {
  const store = new Map();
  let seq = 1;
  const setAt = (fullPath, data) => store.set(fullPath, JSON.parse(JSON.stringify(data)));
  for (const [col, docs] of Object.entries(seed)) {
    for (const [id, data] of Object.entries(docs)) setAt(`${col}/${id}`, data);
  }
  const makeDocRef = (colPath, id) => {
    const fullPath = `${colPath}/${id}`;
    return {
      id,
      path: fullPath,
      async get() {
        const val = store.get(fullPath);
        return { exists: val !== undefined, id, ref: this, data: () => (val ? JSON.parse(JSON.stringify(val)) : undefined) };
      },
      async set(data, opts = {}) {
        const prev = opts.merge && store.has(fullPath) ? store.get(fullPath) : {};
        setAt(fullPath, { ...prev, ...data });
      },
      async update(updates) {
        const prev = store.get(fullPath) || {};
        setAt(fullPath, { ...prev, ...updates });
      },
      collection(subName) { return makeColRef(`${fullPath}/${subName}`); }
    };
  };
  const makeQuery = (colPath, filters = []) => ({
    where(field, op, value) { return makeQuery(colPath, [...filters, { field, op, value }]); },
    async get() {
      const prefix = `${colPath}/`;
      const docs = [];
      for (const [fullPath, data] of store.entries()) {
        if (!fullPath.startsWith(prefix)) continue;
        const rest = fullPath.slice(prefix.length);
        if (rest.includes('/')) continue;
        const match = filters.every(({ field, op, value }) => (
          op === '==' ? data[field] === value : op === 'in' ? Array.isArray(value) && value.includes(data[field]) : false
        ));
        if (match) docs.push({ id: rest, ref: makeDocRef(colPath, rest), data: () => JSON.parse(JSON.stringify(data)) });
      }
      return { empty: docs.length === 0, docs, forEach: (cb) => docs.forEach(cb) };
    }
  });
  const makeColRef = (colPath) => ({
    doc(id) { return makeDocRef(colPath, id); },
    async add(data) {
      const id = `doc_${seq++}`;
      setAt(`${colPath}/${id}`, data);
      return makeDocRef(colPath, id);
    },
    where(field, op, value) { return makeQuery(colPath, [{ field, op, value }]); }
  });
  return { store, collection: (name) => makeColRef(name) };
}

// 1. Catalogue Facebook : options par tranche, résolutions, replis et calcul exact +N
{
  assert.deepEqual(getAvailableFacebookLayouts(0), []);
  assert.deepEqual(getAvailableFacebookLayouts(1), []);
  assert.deepEqual(getAvailableFacebookLayouts(2).map((l) => l.id), ['cols-2', 'rows-2']);
  assert.deepEqual(getAvailableFacebookLayouts(3).map((l) => l.id), ['left-1-2', 'top-1-2', 'cols-3']);
  assert.deepEqual(getAvailableFacebookLayouts(4).map((l) => l.id), ['grid-2x2', 'top-1-3', 'left-1-3']);
  assert.deepEqual(getAvailableFacebookLayouts(5).map((l) => l.id), ['classic-2-3', 'grid-2x2', 'top-1-3', 'left-1-3']);
  assert.deepEqual(getAvailableFacebookLayouts(7).map((l) => l.id), ['classic-2-3', 'grid-2x2', 'top-1-3', 'left-1-3']);

  assert.equal(resolveFacebookLayout(0, 'cols-2'), 'single');
  assert.equal(resolveFacebookLayout(1, 'cols-2'), 'single');
  assert.equal(resolveFacebookLayout(2, null), 'cols-2');
  assert.equal(resolveFacebookLayout(2, 'rows-2'), 'rows-2');
  assert.equal(resolveFacebookLayout(3, 'rows-2'), 'left-1-2', 'Repli automatique quand la tranche change (2 -> 3).');
  assert.equal(resolveFacebookLayout(3, 'cols-3'), 'cols-3');
  assert.equal(resolveFacebookLayout(4, 'cols-3'), 'grid-2x2', 'Repli automatique quand la tranche change (3 -> 4).');
  assert.equal(resolveFacebookLayout(4, 'top-1-3'), 'top-1-3');
  assert.equal(resolveFacebookLayout(5, null), 'classic-2-3');
  assert.equal(resolveFacebookLayout(5, 'top-1-3'), 'top-1-3', 'Un gabarit 4 cases reste valide pour 5+ photos.');
  assert.equal(resolveFacebookLayout(7, 'left-1-3'), 'left-1-3');
  assert.equal(resolveFacebookLayout(7, 'invalide'), 'classic-2-3');

  // Calcul fidèle du compteur +N
  assert.equal(getFacebookOverflowCount(5, 'classic-2-3'), 0, '5 photos sur classic-2-3 (maxVisible=5) => 0 voile.');
  assert.equal(getFacebookOverflowCount(6, 'classic-2-3'), 2, '6 photos sur classic-2-3 => +2.');
  assert.equal(getFacebookOverflowCount(7, 'classic-2-3'), 3, '7 photos sur classic-2-3 => +3.');
  assert.equal(getFacebookOverflowCount(4, 'grid-2x2'), 0, '4 photos sur grid-2x2 => 0 voile.');
  assert.equal(getFacebookOverflowCount(5, 'grid-2x2'), 2, '5 photos sur grid-2x2 (maxVisible=4) => +2.');
  assert.equal(getFacebookOverflowCount(7, 'top-1-3'), 4, '7 photos sur top-1-3 (maxVisible=4) => +4.');
  assert.equal(getFacebookLayoutMeta(5, 'classic-2-3').maxVisible, 5);
  assert.equal(getFacebookLayoutMeta(5, 'grid-2x2').maxVisible, 4);

  // Sanitization client et serveur identique
  for (const id of ALLOWED_FACEBOOK_LAYOUT_IDS) {
    assert.equal(sanitizeFacebookLayout(id), id);
    assert.equal(sanitizeServerLayout(id), id);
  }
  assert.equal(sanitizeFacebookLayout('malicious-layout'), null);
  assert.equal(sanitizeServerLayout('malicious-layout'), null);
}

// 2. Persistance backend (`studioValidationSubmitActionHelper`) + re-soumission + événement
{
  const GROUP_ID = 'troupe_maracatu';
  const db = createInMemoryDb({
    associations: {
      [GROUP_ID]: {
        nom: 'Baque Sol',
        tagsDisponibles: [{ id: 'communiquant', nomM: 'Communiquant', nomF: 'Communicante', inheritsFrom: [] }],
        studioValidationConfig: { reviewerTags: ['communiquant'], channelId: '', approvalMode: 'unanimity', autoValidateHours: 48 }
      }
    },
    users: {
      u_com: { groupId: GROUP_ID, prenom: 'Léo', nom: 'Com', role: 'membre', tags: ['Communiquant'] }
    },
    events: {
      evt_multi: { groupId: GROUP_ID, titre: 'Cortejo 5 Photos', date: '2026-07-14' }
    }
  });

  const callAs = (uid, data) => handleManageCommsStudioVitrine({ db, request: { auth: { uid }, data } });

  const created = await callAs('u_com', {
    action: 'submit_studio_validation',
    groupId: GROUP_ID,
    eventId: 'evt_multi',
    titre: 'Cortejo 5 Photos',
    texte: 'Superbe journée !',
    mediaUrls: ['https://cdn/1.jpg', 'https://cdn/2.jpg', 'https://cdn/3.jpg', 'https://cdn/4.jpg', 'https://cdn/5.jpg'],
    facebookLayout: 'classic-2-3'
  });
  assert.equal(created.ok, true);
  assert.equal(created.validationData.facebookLayout, 'classic-2-3');
  assert.equal(db.store.get(`forum/${created.threadId}`).validationData.facebookLayout, 'classic-2-3');
  assert.equal(db.store.get('events/evt_multi').publicationFacebookLayout, 'classic-2-3');

  // Re-soumission sur fil existant avec changement de gabarit
  const updated = await callAs('u_com', {
    action: 'submit_studio_validation',
    groupId: GROUP_ID,
    eventId: 'evt_multi',
    titre: 'Cortejo 5 Photos',
    texte: 'Texte révisé',
    mediaUrls: ['https://cdn/1.jpg', 'https://cdn/2.jpg', 'https://cdn/3.jpg', 'https://cdn/4.jpg', 'https://cdn/5.jpg'],
    facebookLayout: 'top-1-3',
    existingThreadId: created.threadId
  });
  assert.equal(updated.updatedExisting, true);
  assert.equal(db.store.get(`forum/${created.threadId}`).validationData.facebookLayout, 'top-1-3');
  assert.equal(db.store.get('events/evt_multi').publicationFacebookLayout, 'top-1-3');

  // Valeur hors liste blanche neutralisée en null
  const invalidLayoutRes = await callAs('u_com', {
    action: 'submit_studio_validation',
    groupId: GROUP_ID,
    titre: 'Post Libre',
    texte: 'Test',
    mediaUrls: ['https://cdn/a.jpg', 'https://cdn/b.jpg'],
    facebookLayout: 'hack_layout'
  });
  assert.equal(invalidLayoutRes.validationData.facebookLayout, null);
}

// 3. Persistance Mode Démo + restauration événement et ?threadId=
{
  initDemoSession();
  const mestre = switchDemoPersona('mestre').profile;
  const gId = mestre.groupId;
  setDemoDoc('events', 'evt_demo_fb', { id: 'evt_demo_fb', groupId: gId, titre: 'Roda Demo', date: '2026-08-01' });

  const demoSub = simulateDemoCommsStudioVitrine({
    action: 'submit_studio_validation',
    groupId: gId,
    eventId: 'evt_demo_fb',
    titre: 'Roda Demo',
    texte: 'Multi-photos démo',
    mediaUrls: ['https://cdn/d1.jpg', 'https://cdn/d2.jpg', 'https://cdn/d3.jpg'],
    facebookLayout: 'top-1-2'
  });
  assert.equal(demoSub.ok, true);
  assert.equal(demoSub.validationData.facebookLayout, 'top-1-2');
  assert.equal(getDemoDoc('forum', demoSub.threadId).validationData.facebookLayout, 'top-1-2');
  assert.equal(getDemoDoc('events', 'evt_demo_fb').publicationFacebookLayout, 'top-1-2');

  // Restauration côté utilitaires événements
  assert.equal(extractEventFacebookLayout({ publicationFacebookLayout: 'left-1-3' }), 'left-1-3');
  assert.equal(extractEventFacebookLayout({ publicationFacebookLayout: 'inconnu' }), null);
  assert.equal(
    hasSelectedStudioEventChanged(
      { publicationFacebookLayout: 'top-1-2' },
      { publicationFacebookLayout: 'left-1-2' }
    ),
    true
  );

  // Vérification du câblage client ?threadId= et soumission
  const valClientSrc = fs.readFileSync(path.resolve('src/utils/studioSocialValidationClient.js'), 'utf8');
  assert.ok(valClientSrc.includes('resolveFacebookLayout(mediaUrls.length, facebookLayout)'), 'Le client doit résoudre facebookLayout avant envoi.');
  assert.ok(valClientSrc.includes('facebookLayout: sanitizeFacebookLayout(vd.facebookLayout)'), 'loadStudioValidationThreadDraft doit restaurer facebookLayout.');

  const hydrationSrc = fs.readFileSync(path.resolve('src/hooks/useStudioThreadDraftHydration.js'), 'utf8');
  assert.ok(hydrationSrc.includes('setFacebookLayout(draft.facebookLayout || null)'), 'L hydratation ?threadId= doit restaurer facebookLayout.');
}

// 4. Vérifications UI : Grille anti-écrasement, vue Facebook par défaut sur Porte-Voix & Lightbox navigable
{
  const photoGridSrc = fs.readFileSync(path.resolve('src/components/studio/preview/FacebookPhotoGrid.jsx'), 'utf8');
  assert.ok(photoGridSrc.includes('min-h-0 min-w-0 overflow-hidden'), 'Verrouillage CSS Grid anti-écrasement requis.');
  assert.ok(photoGridSrc.includes('absolute inset-0 w-full h-full object-cover block'), 'Image absolue object-cover block requise.');
  assert.ok(photoGridSrc.includes('bg-black/60') && photoGridSrc.includes('+{overflowCount}'), 'Calque +N requis.');

  const mediaViewSrc = fs.readFileSync(path.resolve('src/components/forum/thread/ThreadValidationMediaView.jsx'), 'utf8');
  assert.ok(mediaViewSrc.includes("useState('facebook')"), 'L onglet Facebook doit être actif par défaut dès 2+ photos.');
  assert.ok(mediaViewSrc.includes('max-w-[420px] mx-auto'), 'Conteneur max-w-[420px] mx-auto requis pour FacebookPhotoGrid.');
  assert.ok(mediaViewSrc.includes('<ThreadMediaGallery mediaUrls={photos} />'), 'Repli 1 photo et onglet Instagram requis.');
  assert.ok(mediaViewSrc.includes('<ThreadMultiPhotoLightbox'), 'Lightbox multi-photos navigable requise.');

  const lightboxSrc = fs.readFileSync(path.resolve('src/components/forum/thread/ThreadMultiPhotoLightbox.jsx'), 'utf8');
  assert.ok(lightboxSrc.includes('handlePrev') && lightboxSrc.includes('handleNext'), 'Flèches ‹ / › requises sur la Lightbox.');
  assert.ok(lightboxSrc.includes("t('commsUi.photoCounter'"), 'Compteur X / N requis sur la Lightbox.');

  const cardSrc = fs.readFileSync(path.resolve('src/components/forum/thread/ThreadValidationCard.jsx'), 'utf8');
  assert.ok(cardSrc.includes('ThreadValidationMediaView'), 'ThreadValidationCard doit utiliser ThreadValidationMediaView.');
  assert.ok(cardSrc.includes('facebookLayout={validationData.facebookLayout || null}'), 'ThreadValidationCard doit transmettre facebookLayout.');
}

// 5. Zéro alert()/window.confirm(), plafonds lignes utiles & parité stricte 1:1 fr.js === pt.js
{
  const checkedLimits = [
    ['src/components/studio/preview/facebookLayoutCatalog.js', 80],
    ['src/components/studio/preview/FacebookPhotoGrid.jsx', 135],
    ['src/components/studio/preview/FacebookLayoutSelector.jsx', 95],
    ['src/components/studio/preview/studioPreviewLabels.js', 145],
    ['src/components/studio/preview/FacebookPreviewGrid.jsx', 95],
    ['src/components/studio/StudioSocialPreview.jsx', 166],
    ['src/components/StudioSocial.jsx', 538],
    ['src/hooks/useStudioSocialData.js', 148],
    ['src/hooks/useStudioThreadDraftHydration.js', 145],
    ['src/utils/studioSocialEventsUtils.js', 155],
    ['src/utils/studioSocialValidationClient.js', 150],
    ['src/utils/studioValidationPolicyUtils.js', 150],
    ['functions/helpers/studioValidationPolicyHelper.js', 150],
    ['functions/helpers/studioValidationSubmitActionHelper.js', 150],
    ['src/demo/demoStudioValidationSimulator.js', 149],
    ['src/components/forum/thread/ThreadValidationMediaView.jsx', 135],
    ['src/components/forum/thread/ThreadMultiPhotoLightbox.jsx', 145],
    ['src/components/forum/thread/ThreadValidationCard.jsx', 160],
    ['src/components/forum/thread/ThreadMediaGallery.jsx', 160]
  ];

  for (const [rel, ceiling] of checkedLimits) {
    const content = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.ok(!/\balert\s*\(/.test(content), `alert() interdit dans ${rel}`);
    assert.ok(!/\bwindow\.confirm\s*\(/.test(content), `window.confirm() interdit dans ${rel}`);
    const useful = countUsefulLines(content);
    assert.ok(useful <= ceiling, `${rel} dépasse le plafond (${useful} L > ${ceiling} L).`);
  }

  function flattenKeys(obj, prefix = '') {
    const out = [];
    for (const [k, v] of Object.entries(obj || {})) {
      const full = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...flattenKeys(v, full));
      else out.push(full);
    }
    return out.sort();
  }
  assert.deepEqual(flattenKeys(frLocale), flattenKeys(ptLocale), 'Parité stricte 1:1 requise entre fr.js et pt.js.');
}

console.log('✅ Tous les tests Passe 5 (Gabarits Multi-Photos Facebook Studio Social <-> Porte-Voix) sont VERTS !');
