/**
 * Résolution récursive des sentinelles Firestore (`arrayUnion`, `arrayRemove`,
 * `increment`, `serverTimestamp`, `deleteField`) et mutations CRUD pures
 * sur l'état Démo (incluant sous-collections qualifiées et notation pointée `a.b.c`).
 */

import {
  buildDemoServerTimestamp,
  resolveDemoStoreTarget,
  matchesDemoStoreScope
} from './demoPathScopeHelper.js';

const DELETE_FIELD_TOKEN = Symbol('demo_delete_field');

/** Résout une valeur ou une sentinelle Firestore de façon récursive. */
export function resolveDemoFieldValue(currentVal, incomingVal) {
  if (!incomingVal || typeof incomingVal !== 'object') return incomingVal;

  const method = incomingVal._methodName;
  if (method === 'deleteField') return DELETE_FIELD_TOKEN;
  if (method === 'serverTimestamp') return buildDemoServerTimestamp();
  if (method === 'increment' || typeof incomingVal._operand === 'number') {
    const base = typeof currentVal === 'number' ? currentVal : 0;
    return base + Number(incomingVal._operand || 0);
  }
  if (method === 'arrayUnion' || (Array.isArray(incomingVal._elements) && method !== 'arrayRemove')) {
    const curr = Array.isArray(currentVal) ? [...currentVal] : [];
    for (const entry of (incomingVal._elements || [])) {
      const serialized = JSON.stringify(entry);
      if (!curr.some((item) => item === entry || JSON.stringify(item) === serialized)) curr.push(entry);
    }
    return curr;
  }
  if (method === 'arrayRemove') {
    const curr = Array.isArray(currentVal) ? [...currentVal] : [];
    const toRemove = incomingVal._elements || [];
    return curr.filter((item) => {
      const serialized = JSON.stringify(item);
      return !toRemove.some((rem) => rem === item || JSON.stringify(rem) === serialized);
    });
  }
  if (incomingVal instanceof Date) return buildDemoServerTimestamp(incomingVal.toISOString());
  if (typeof incomingVal.seconds === 'number' && typeof incomingVal.nanoseconds === 'number') {
    return { seconds: incomingVal.seconds, nanoseconds: incomingVal.nanoseconds };
  }
  if (Array.isArray(incomingVal)) {
    return incomingVal.map((el) => resolveDemoFieldValue(undefined, el)).filter((el) => el !== DELETE_FIELD_TOKEN);
  }
  const baseObj = currentVal && typeof currentVal === 'object' && !Array.isArray(currentVal) ? { ...currentVal } : {};
  for (const [k, v] of Object.entries(incomingVal)) {
    const resolved = resolveDemoFieldValue(baseObj[k], v);
    if (resolved === DELETE_FIELD_TOKEN) delete baseObj[k];
    else baseObj[k] = resolved;
  }
  return baseObj;
}

/** Applique un dictionnaire de mises à jour (notation pointée + sentinelles) sur un document. */
export function applyDemoUpdatesToDoc(baseDoc, updates = {}) {
  const targetDoc = baseDoc ? JSON.parse(JSON.stringify(baseDoc)) : {};
  for (const [key, val] of Object.entries(updates || {})) {
    if (key.includes('.')) {
      const parts = key.split('.');
      let cursor = targetDoc;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!cursor[parts[i]] || typeof cursor[parts[i]] !== 'object') cursor[parts[i]] = {};
        cursor = cursor[parts[i]];
      }
      const lastKey = parts[parts.length - 1];
      const resolved = resolveDemoFieldValue(cursor[lastKey], val);
      if (resolved === DELETE_FIELD_TOKEN) delete cursor[lastKey];
      else cursor[lastKey] = resolved;
    } else {
      const resolved = resolveDemoFieldValue(targetDoc[key], val);
      if (resolved === DELETE_FIELD_TOKEN) delete targetDoc[key];
      else targetDoc[key] = resolved;
    }
  }
  return targetDoc;
}

/** Écrit ou fusionne un document dans le magasin Démo en respectant le scope de sous-collection. */
export function mutateSetDemoDoc(state, collectionName, docId, data, options = {}, rawPath = '') {
  const target = resolveDemoStoreTarget(collectionName, docId, rawPath);
  if (!Array.isArray(state[target.storeKey])) state[target.storeKey] = [];
  const list = state[target.storeKey];
  const existingIdx = list.findIndex((item) => item.id === target.docId && matchesDemoStoreScope(item, target));
  const baseDoc = options.merge && existingIdx >= 0 ? list[existingIdx] : {};
  const nextDoc = applyDemoUpdatesToDoc(baseDoc, data);
  nextDoc.id = target.docId;
  if (target.scopeKey) nextDoc._scopeKey = target.scopeKey;
  if (target.parentField && target.parentId && !nextDoc[target.parentField]) {
    nextDoc[target.parentField] = target.parentId;
  }
  if (existingIdx >= 0) list[existingIdx] = nextDoc;
  else list.push(nextDoc);
}

/** Met à jour un document dans le magasin Démo (création implicite si absent). */
export function mutateUpdateDemoDoc(state, collectionName, docId, updates, rawPath = '') {
  const target = resolveDemoStoreTarget(collectionName, docId, rawPath);
  if (!Array.isArray(state[target.storeKey])) state[target.storeKey] = [];
  const list = state[target.storeKey];
  const existingIdx = list.findIndex((item) => item.id === target.docId && matchesDemoStoreScope(item, target));
  if (existingIdx === -1) {
    mutateSetDemoDoc(state, collectionName, docId, updates, { merge: true }, rawPath);
    return;
  }
  const nextDoc = applyDemoUpdatesToDoc(list[existingIdx], updates);
  nextDoc.id = target.docId;
  if (target.scopeKey) nextDoc._scopeKey = target.scopeKey;
  list[existingIdx] = nextDoc;
}

/** Ajoute un document avec identifiant généré et horodatage par défaut. */
export function mutateAddDemoDoc(state, collectionName, data, rawPath = '') {
  const target = resolveDemoStoreTarget(collectionName, null, rawPath);
  if (!Array.isArray(state[target.storeKey])) state[target.storeKey] = [];
  const newId = `demo_${target.storeKey}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const newDoc = applyDemoUpdatesToDoc({}, data);
  newDoc.id = newId;
  if (!newDoc.createdAt) newDoc.createdAt = buildDemoServerTimestamp();
  if (target.scopeKey) newDoc._scopeKey = target.scopeKey;
  if (target.parentField && target.parentId && !newDoc[target.parentField]) {
    newDoc[target.parentField] = target.parentId;
  }
  state[target.storeKey].push(newDoc);
  return newId;
}

/** Supprime un document ciblé par collection et scope. */
export function mutateDeleteDemoDoc(state, collectionName, docId, rawPath = '') {
  const target = resolveDemoStoreTarget(collectionName, docId, rawPath);
  if (!Array.isArray(state[target.storeKey])) return;
  state[target.storeKey] = state[target.storeKey].filter(
    (item) => !(item.id === target.docId && matchesDemoStoreScope(item, target))
  );
}
