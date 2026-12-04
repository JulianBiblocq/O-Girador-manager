import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { toTimestampMs, readSafeLocalDraft } from '../src/hooks/useSafeLocalDraft.js';
import { useCommissionEditForm, buildCommissionFormData, isCommissionDraftNonEmpty } from '../src/hooks/useCommissionEditForm.js';
import { useEventReportDraft, isReportDraftNonEmpty } from '../src/hooks/useEventReportDraft.js';
import { useModalEscape } from '../src/hooks/useModalEscape.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('===================================================================');
console.log('🧪 TEST MISSION ANTI-EFFACEMENT EN COURS DE FRAPPE (CR & COMMISSIONS)');
console.log('===================================================================\n');

// Mock localStorage / window pour valider la logique synchrone pure
function createMockStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    clear: () => { store.clear(); },
    size: () => store.size
  };
}

const mockStorage = createMockStorage();
globalThis.window = { localStorage: mockStorage };

// 1. Audit strict des plafonds de lignes (< 90 L pour useSafeLocalDraft, < 200 L pour tous les modules créés/modifiés)
console.log('▶️ Module 1 : Plafonds anti-monolithe');
const safeDraftPath = path.join(rootDir, 'src/hooks/useSafeLocalDraft.js');
const safeDraftLines = fs.readFileSync(safeDraftPath, 'utf8').trimEnd().split('\n').length;
assert.ok(safeDraftLines < 90, `useSafeLocalDraft.js doit faire < 90 lignes (actuel: ${safeDraftLines})`);
console.log(`  ✅ useSafeLocalDraft.js : ${safeDraftLines} lignes (< 90)`);

const modularFiles = [
  { rel: 'src/hooks/useAppDeepLinking.js', max: 200 },
  { rel: 'src/hooks/useAgendaUrlSync.js', max: 200 },
  { rel: 'src/hooks/useEventDetailsUrlState.js', max: 200 },
  { rel: 'src/hooks/useEventDetailsController.js', max: 200 },
  { rel: 'src/hooks/useCommissionEditForm.js', max: 200 },
  { rel: 'src/hooks/useEventReportDraft.js', max: 200 },
  { rel: 'src/hooks/useReportMembersAndTags.js', max: 200 },
  { rel: 'src/hooks/useModalEscape.js', max: 200 },
  { rel: 'src/components/common/CordelModalWrapper.jsx', max: 200 },
  { rel: 'src/components/event-details/commissions/EventCommissionsHub.jsx', max: 140 },
  { rel: 'src/components/event-details/commissions/CommissionEditModal.jsx', max: 200 },
  { rel: 'src/components/event-details/commissions/CommissionBasicInfoFields.jsx', max: 140 }
];
for (const { rel, max } of modularFiles) {
  const lines = fs.readFileSync(path.join(rootDir, rel), 'utf8').trimEnd().split('\n').length;
  assert.ok(lines < max, `${rel} dépasse ${max} lignes (${lines} L)`);
  console.log(`  ✅ ${rel} : ${lines} lignes (< ${max})`);
}

// 2. Validation de toTimestampMs et readSafeLocalDraft
console.log('\n▶️ Module 2 : Filet localStorage synchrone (horodatage, fraîcheur, purge)');
assert.equal(toTimestampMs('2026-11-26T12:00:00.000Z'), Date.parse('2026-11-26T12:00:00.000Z'));
assert.equal(toTimestampMs({ toMillis: () => 1700000000000 }), 1700000000000);
assert.equal(toTimestampMs({ seconds: 1700000000 }), 1700000000000);
assert.equal(toTimestampMs(null), 0);

const crKey = 'organizador_draft_cr_evt_42';
const oldTime = Date.parse('2026-11-26T10:00:00.000Z');
const newerTime = Date.parse('2026-11-26T10:05:00.000Z');

// Brouillon plus ancien que Firestore -> ignoré
mockStorage.setItem(crKey, JSON.stringify({
  value: [{ id: 'p1', titre: 'Point 1', notesCR: 'Ancien texte' }],
  savedAt: oldTime
}));
assert.equal(
  readSafeLocalDraft(crKey, { remoteUpdatedAt: '2026-11-26T10:05:00.000Z', isNonEmpty: isReportDraftNonEmpty }),
  null,
  'Un brouillon plus ancien que Firestore ne doit pas être restauré'
);

// Brouillon plus récent et non vide -> restauré
mockStorage.setItem(crKey, JSON.stringify({
  value: [{ id: 'p1', titre: 'Point 1', notesCR: 'Texte en cours de frappe' }],
  savedAt: newerTime
}));
const restoredCr = readSafeLocalDraft(crKey, {
  remoteUpdatedAt: '2026-11-26T10:00:00.000Z',
  isNonEmpty: isReportDraftNonEmpty
});
assert.ok(restoredCr, 'Un brouillon CR plus récent que Firestore doit être restauré');
assert.equal(restoredCr.value[0].notesCR, 'Texte en cours de frappe');

// Brouillon vide -> ignoré
const commKey = 'organizador_draft_commission_evt_42_comm_7';
mockStorage.setItem(commKey, JSON.stringify({
  value: buildCommissionFormData(null),
  savedAt: newerTime
}));
assert.equal(
  readSafeLocalDraft(commKey, { remoteUpdatedAt: '2026-11-26T10:00:00.000Z', isNonEmpty: isCommissionDraftNonEmpty }),
  null,
  'Un brouillon de commission vide ne doit pas déclencher de restauration'
);

// Brouillon de commission avec description saisie -> restauré
mockStorage.setItem(commKey, JSON.stringify({
  value: { ...buildCommissionFormData({ id: 'comm_7', titre: 'Buvette' }), description: 'Gestion fûts et gobelets consignés' },
  savedAt: newerTime
}));
const restoredComm = readSafeLocalDraft(commKey, {
  remoteUpdatedAt: '2026-11-26T10:00:00.000Z',
  isNonEmpty: isCommissionDraftNonEmpty
});
assert.ok(restoredComm, 'Un brouillon de commission plus récent doit être restauré');
assert.equal(restoredComm.value.description, 'Gestion fûts et gobelets consignés');

// Vérification isVolunteerCoordinator préservé dans buildCommissionFormData
const builtCoord = buildCommissionFormData({ id: 'c1', titre: 'Coord', isVolunteerCoordinator: true });
assert.equal(builtCoord.isVolunteerCoordinator, true, 'isVolunteerCoordinator doit être préservé à l’hydratation');
console.log('  ✅ [PASS] Logique de fraîcheur, restauration et normalisation validée.');

// 3. Audit statique des verrous anti-effacement dans tous les composants cibles
console.log('\n▶️ Module 3 : Audit statique des verrous anti-effacement et clés scalaires');
const readSrc = (rel) => fs.readFileSync(path.join(rootDir, rel), 'utf8');

const controllerSrc = readSrc('src/hooks/useEventDetailsController.js');
assert.ok(controllerSrc.includes('onCloseRef'), 'useEventDetailsController doit stabiliser onClose via ref');
assert.ok(controllerSrc.includes('}, [eventId]);'), 'onSnapshot de useEventDetailsController doit dépendre uniquement de eventId');

const deepLinkSrc = readSrc('src/hooks/useAppDeepLinking.js');
assert.ok(deepLinkSrc.includes('hasProcessedInitialRef'), 'useAppDeepLinking doit verrouiller l’exécution initiale');
assert.ok(!deepLinkSrc.includes('profileData,'), 'useAppDeepLinking ne doit pas dépendre de l’objet profileData');

const hubSrc = readSrc('src/components/event-details/commissions/EventCommissionsHub.jsx');
assert.ok(!hubSrc.includes('editingCommissionData'), 'EventCommissionsHub ne doit plus stocker d’objet editingCommissionData volatil');
assert.ok(hubSrc.includes('key={activeModalKey}'), 'CommissionEditModal doit recevoir une clé scalaire fixe');

const commFormSrc = readSrc('src/hooks/useCommissionEditForm.js');
assert.ok(commFormSrc.includes('initializedKeyRef'), 'useCommissionEditForm doit verrouiller l’hydratation via initializedKeyRef');
assert.ok(commFormSrc.includes('organizador_draft_commission_'), 'Clé localStorage commission conforme');

const commModalSrc = readSrc('src/components/event-details/commissions/CommissionEditModal.jsx');
assert.ok(commModalSrc.includes('💾 Brouillon local non enregistré restauré'), 'Bandeau de restauration présent dans CommissionEditModal');
assert.ok(commModalSrc.includes('clearDraft()'), 'CommissionEditModal doit purger le brouillon après sauvegarde');

const basicInfoSrc = readSrc('src/components/event-details/commissions/CommissionBasicInfoFields.jsx');
assert.ok(
  basicInfoSrc.includes('onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}'),
  'Le textarea description doit utiliser une mise à jour fonctionnelle'
);

const reportDraftSrc = readSrc('src/hooks/useEventReportDraft.js');
assert.ok(reportDraftSrc.includes('initializedEventIdRef'), 'useEventReportDraft doit verrouiller par initializedEventIdRef');
assert.ok(reportDraftSrc.includes('isDirtyRef'), 'useEventReportDraft doit activer le bouclier isDirty');
assert.ok(reportDraftSrc.includes('document.activeElement'), 'useEventReportDraft doit vérifier le focus actif');
assert.ok(reportDraftSrc.includes('organizador_draft_cr_'), 'Clé localStorage CR conforme');

const reportSrc = readSrc('src/components/event-details/EventReportSection.jsx');
assert.ok(!reportSrc.includes('setLocalPoints(event.pointsOrdreDuJour)'), 'L’ancien useEffect destructeur doit être supprimé');
assert.ok(reportSrc.includes('💾 Brouillon local non enregistré restauré'), 'Bandeau de restauration présent dans EventReportSection');
assert.ok(reportSrc.includes('data-report-notes-field="true"'), 'Le textarea CR doit être marqué pour le bouclier de focus');

const modalWrapperSrc = readSrc('src/components/common/CordelModalWrapper.jsx');
assert.ok(modalWrapperSrc.includes('backdropMouseDownRef') && modalWrapperSrc.includes('onCloseRef'), 'CordelModalWrapper doit protéger backdrop et onClose');

const modalEscapeSrc = readSrc('src/hooks/useModalEscape.js');
assert.ok(modalEscapeSrc.includes('onCloseRef') && modalEscapeSrc.includes('}, [isActive]);'), 'useModalEscape doit dépendre uniquement de isActive');

console.log('  ✅ [PASS] Tous les verrous anti-effacement, clés scalaires et garde-fous sont en place.\n');

// 4. Simulation temps réel React 19 : exécution des hooks réels sous rafales Firestore onSnapshot
console.log('▶️ Module 4 : Simulation temps réel React 19 (CR + Commission + Escape sous rafales onSnapshot)');

function depsChanged(prevDeps, nextDeps) {
  if (!prevDeps || !nextDeps || prevDeps.length !== nextDeps.length) return true;
  for (let i = 0; i < nextDeps.length; i += 1) {
    if (!Object.is(prevDeps[i], nextDeps[i])) return true;
  }
  return false;
}

/**
 * Exécuteur minimaliste de hooks React 19 (useState, useRef, useEffect, useCallback, useMemo)
 * permettant de tester nos vrais hooks en conditions réelles de re-rendus Firestore.
 */
function createReactHookHarness(renderFn) {
  const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const slots = [];
  let hookIdx = 0;
  let pendingEffects = [];
  let currentProps = null;
  let currentResult = null;
  let scheduledRerender = false;
  let isRendering = false;

  const dispatcher = {
    useState(initial) {
      const idx = hookIdx++;
      if (idx >= slots.length) {
        slots.push({
          value: typeof initial === 'function' ? initial() : initial
        });
      }
      const slot = slots[idx];
      const setState = (updater) => {
        const nextVal = typeof updater === 'function' ? updater(slot.value) : updater;
        if (!Object.is(slot.value, nextVal)) {
          slot.value = nextVal;
          if (isRendering) {
            scheduledRerender = true;
          } else {
            render(currentProps);
          }
        }
      };
      return [slot.value, setState];
    },
    useRef(initial) {
      const idx = hookIdx++;
      if (idx >= slots.length) {
        slots.push({ current: initial });
      }
      return slots[idx];
    },
    useEffect(create, deps) {
      const idx = hookIdx++;
      if (idx >= slots.length) {
        slots.push({ deps: undefined, cleanup: undefined });
        pendingEffects.push({ idx, create, deps });
      } else {
        const slot = slots[idx];
        if (deps === undefined || depsChanged(slot.deps, deps)) {
          pendingEffects.push({ idx, create, deps });
        }
      }
    },
    useCallback(fn, deps) {
      const idx = hookIdx++;
      if (idx >= slots.length) {
        slots.push({ fn, deps });
        return fn;
      }
      if (depsChanged(slots[idx].deps, deps)) {
        slots[idx] = { fn, deps };
      }
      return slots[idx].fn;
    },
    useMemo(factory, deps) {
      const idx = hookIdx++;
      if (idx >= slots.length) {
        const value = factory();
        slots.push({ value, deps });
        return value;
      }
      if (depsChanged(slots[idx].deps, deps)) {
        slots[idx] = { value: factory(), deps };
      }
      return slots[idx].value;
    }
  };

  function flushEffects() {
    const queue = pendingEffects;
    pendingEffects = [];
    for (const item of queue) {
      const slot = slots[item.idx];
      if (typeof slot.cleanup === 'function') {
        slot.cleanup();
      }
      slot.deps = item.deps;
      const cleanup = item.create();
      slot.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
    }
  }

  function render(props) {
    currentProps = props;
    let safety = 0;
    do {
      scheduledRerender = false;
      hookIdx = 0;
      const prevDispatcher = internals.H;
      internals.H = dispatcher;
      isRendering = true;
      try {
        currentResult = renderFn(currentProps);
      } finally {
        isRendering = false;
        internals.H = prevDispatcher;
      }
      flushEffects();
      safety += 1;
    } while (scheduledRerender && safety < 10);
    return currentResult;
  }

  function unmount() {
    for (const slot of slots) {
      if (slot && typeof slot.cleanup === 'function') {
        slot.cleanup();
        slot.cleanup = undefined;
      }
    }
  }

  return {
    render,
    unmount,
    get current() { return currentResult; }
  };
}

// Préparation des mocks DOM/window pour la simulation temps réel
mockStorage.clear();
const mockTextarea = { tagName: 'TEXTAREA', dataset: { reportNotesField: 'true' } };
const mockContainer = { contains: (node) => node === mockTextarea };
const listeners = new Map();
let addListenerCount = 0;
let removeListenerCount = 0;

globalThis.document = { activeElement: null };
globalThis.window = {
  localStorage: mockStorage,
  addEventListener: (type, fn) => {
    addListenerCount += 1;
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
  },
  removeEventListener: (type, fn) => {
    removeListenerCount += 1;
    listeners.get(type)?.delete(fn);
  }
};

// 4A. Compte-rendu de réunion (useEventReportDraft) sous rafales onSnapshot + focus + dictée + course réseau
{
  const initialEvent = {
    id: 'evt_sim_1',
    compteRenduUpdatedAt: '2026-01-01T10:00:00.000Z',
    pointsOrdreDuJour: [{ id: 'p1', titre: 'Bilan moral', notesCR: 'Texte initial' }]
  };

  const crHarness = createReactHookHarness((evt) => useEventReportDraft(evt));
  crHarness.render(initialEvent);
  crHarness.current.draftContainerRef.current = mockContainer;
  assert.equal(crHarness.current.localPoints[0].notesCR, 'Texte initial');

  // Bouclier de focus actif même avant la première frappe (isDirty === false)
  globalThis.document.activeElement = mockTextarea;
  for (let i = 1; i <= 3; i += 1) {
    crHarness.render({
      id: 'evt_sim_1',
      compteRenduUpdatedAt: `2026-01-01T10:0${i}:00.000Z`,
      pointsOrdreDuJour: [{ id: 'p1', titre: 'Bilan moral', notesCR: `ECRASEMENT_FOCUS_${i}` }]
    });
  }
  assert.equal(crHarness.current.localPoints[0].notesCR, 'Texte initial', 'Le focus actif doit bloquer tout écrasement onSnapshot');
  assert.equal(globalThis.document.activeElement, mockTextarea, 'Aucune perte de focus');

  // Frappe utilisateur + rafale de 5 snapshots Firestore (nouvelles références d'objet & tableau)
  crHarness.current.handleNotesChange('p1', 'Texte initial [FRAPPE-CR-1]');
  assert.equal(crHarness.current.isDirty, true);
  const savedCrRaw = mockStorage.getItem('organizador_draft_cr_evt_sim_1');
  assert.ok(savedCrRaw && savedCrRaw.includes('[FRAPPE-CR-1]'), 'Sauvegarde synchrone localStorage CR active');

  for (let i = 1; i <= 5; i += 1) {
    crHarness.render({
      id: 'evt_sim_1',
      rsvpPing: i,
      compteRenduUpdatedAt: `2026-01-01T11:0${i}:00.000Z`,
      pointsOrdreDuJour: [{ id: 'p1', titre: 'Bilan moral', notesCR: `WIPE_SNAPSHOT_${i}` }]
    });
  }
  assert.equal(crHarness.current.localPoints[0].notesCR, 'Texte initial [FRAPPE-CR-1]', '0 caractère effacé sous rafale onSnapshot');
  assert.equal(globalThis.document.activeElement, mockTextarea, '0 perte de focus');

  // Même après perte de focus, isDirty doit continuer à bloquer les snapshots
  globalThis.document.activeElement = null;
  crHarness.render({
    id: 'evt_sim_1',
    pointsOrdreDuJour: [{ id: 'p1', titre: 'Bilan moral', notesCR: 'WIPE_APRES_BLUR' }]
  });
  assert.equal(crHarness.current.localPoints[0].notesCR, 'Texte initial [FRAPPE-CR-1]', 'isDirty doit bloquer les snapshots même hors focus');

  // Protection contre la résolution tardive d'une sauvegarde réseau (editVersionRef)
  const staleVersion = crHarness.current.getCurrentEditVersion();
  crHarness.current.handleNotesChange('p1', 'Texte initial [FRAPPE-CR-1] [SUITE-CR-2]');
  crHarness.current.markSavedIfCurrent(staleVersion);
  assert.equal(crHarness.current.isDirty, true, 'Une sauvegarde réseau obsolète ne doit pas lever isDirty');
  assert.ok(mockStorage.getItem('organizador_draft_cr_evt_sim_1'), 'Le brouillon localStorage ne doit pas être purgé par une résolution réseau obsolète');

  // Dictée vocale fonctionnelle (concaténation sans écrasement)
  crHarness.current.appendSpeechToPoint('p1', 'phrase dictée');
  assert.equal(
    crHarness.current.localPoints[0].notesCR,
    'Texte initial [FRAPPE-CR-1] [SUITE-CR-2] phrase dictée',
    'La dictée vocale doit concaténer sans écraser'
  );
  crHarness.unmount();

  // Remontage (rechargement) : restauration automatique du brouillon local + bandeau
  const crReload = createReactHookHarness((evt) => useEventReportDraft(evt));
  crReload.render(initialEvent);
  assert.equal(crReload.current.isDraftRestored, true, 'Le bandeau de restauration CR doit s’activer');
  assert.equal(
    crReload.current.localPoints[0].notesCR,
    'Texte initial [FRAPPE-CR-1] [SUITE-CR-2] phrase dictée',
    'Le texte non enregistré doit être restauré intégralement'
  );

  // Confirmation sauvegarde Firestore : purge localStorage + reset isDirty
  crReload.current.markSavedIfCurrent(crReload.current.getCurrentEditVersion());
  assert.equal(crReload.current.isDirty, false);
  assert.equal(crReload.current.isDraftRestored, false);
  assert.equal(mockStorage.getItem('organizador_draft_cr_evt_sim_1'), null, 'La clé localStorage CR doit être purgée après sauvegarde');

  // Changement vers un autre événement -> hydratation propre autorisée
  crReload.render({
    id: 'evt_sim_2',
    pointsOrdreDuJour: [{ id: 'p2', titre: 'Autre', notesCR: 'CR événement 2' }]
  });
  assert.equal(crReload.current.localPoints[0].notesCR, 'CR événement 2');
  crReload.unmount();
  console.log('  ✅ [PASS] Compte-rendu (useEventReportDraft) : 0 caractère effacé, 0 perte de focus, dictée & restauration validées.');
}

// 4B. Description générale de commission (useCommissionEditForm) sous rafales onSnapshot
{
  const initialComm = {
    id: 'comm_sim_1',
    titre: 'Commission Logistique',
    description: 'Description initiale',
    updatedAt: '2026-01-01T10:00:00.000Z'
  };

  const commHarness = createReactHookHarness((props) => useCommissionEditForm(props));
  commHarness.render({ eventId: 'evt_sim_1', commissionKey: 'comm_sim_1', commission: initialComm });
  assert.equal(commHarness.current.formData.description, 'Description initiale');

  // Frappe dans la description générale (mise à jour fonctionnelle)
  commHarness.current.setFormData((prev) => ({ ...prev, description: `${prev.description} [FRAPPE-COMM-1]` }));
  const savedCommRaw = mockStorage.getItem('organizador_draft_commission_evt_sim_1_comm_sim_1');
  assert.ok(savedCommRaw && savedCommRaw.includes('[FRAPPE-COMM-1]'), 'Sauvegarde synchrone localStorage commission active');

  // Rafale de 5 snapshots Firestore renvoyant de nouvelles références de commission (même ID)
  for (let i = 1; i <= 5; i += 1) {
    commHarness.render({
      eventId: 'evt_sim_1',
      commissionKey: 'comm_sim_1',
      commission: {
        id: 'comm_sim_1',
        titre: `Titre distant ${i}`,
        description: `ECRASEMENT_COMM_${i}`,
        updatedAt: `2026-01-01T12:0${i}:00.000Z`
      }
    });
  }
  assert.equal(
    commHarness.current.formData.description,
    'Description initiale [FRAPPE-COMM-1]',
    '0 caractère effacé sur la description de commission sous rafale onSnapshot'
  );
  assert.equal(commHarness.current.formData.titre, 'Commission Logistique', 'Aucun champ de commission réinitialisé');
  commHarness.unmount();

  // Réouverture de la modale : restauration automatique du brouillon local + bandeau
  const commReopen = createReactHookHarness((props) => useCommissionEditForm(props));
  commReopen.render({ eventId: 'evt_sim_1', commissionKey: 'comm_sim_1', commission: initialComm });
  assert.equal(commReopen.current.isDraftRestored, true, 'Le bandeau de restauration commission doit s’activer');
  assert.equal(commReopen.current.formData.description, 'Description initiale [FRAPPE-COMM-1]');

  // Purge localStorage après sauvegarde Firestore réussie
  commReopen.current.clearDraft();
  assert.equal(commReopen.current.isDraftRestored, false);
  assert.equal(mockStorage.getItem('organizador_draft_commission_evt_sim_1_comm_sim_1'), null, 'La clé localStorage commission doit être purgée après sauvegarde');
  commReopen.unmount();
  console.log('  ✅ [PASS] Commission (useCommissionEditForm) : 0 caractère effacé, verrou initializedKeyRef & restauration validées.');
}

// 4C. Stabilité de useModalEscape face à la rotation de référence de onClose
{
  addListenerCount = 0;
  removeListenerCount = 0;
  let lastCalled = 0;
  const escHarness = createReactHookHarness((cb) => useModalEscape(cb, true));
  for (let i = 1; i <= 10; i += 1) {
    escHarness.render(() => { lastCalled = i; });
  }
  assert.equal(addListenerCount, 1, 'useModalEscape ne doit attacher keydown qu’une seule fois malgré 10 nouvelles références onClose');
  assert.equal(removeListenerCount, 0, 'useModalEscape ne doit pas détacher keydown pendant que la modale est ouverte');
  const [keydownHandler] = Array.from(listeners.get('keydown'));
  keydownHandler({ key: 'Escape', stopPropagation: () => {} });
  assert.equal(lastCalled, 10, 'Escape doit invoquer la dernière version à jour de onClose');
  escHarness.unmount();
  assert.equal(removeListenerCount, 1);
  console.log('  ✅ [PASS] Stabilité listener Escape (useModalEscape) vérifiée sur 10 re-rendus parents.\n');
}

console.log('===================================================================');
console.log('🏆 TOUS LES CONTRÔLES ANTI-EFFACEMENT SONT AU VERT (100 %) !');
console.log('===================================================================');
