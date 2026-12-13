/**
 * Adaptateur d'interception Firestore pour le Mode Démo.
 * Toutes les importations d'origine se font exclusivement depuis '@firebase/firestore'
 * pour éviter toute récursion causée par l'alias Vite.
 */

import * as realFirestore from '@firebase/firestore';
import {
  isDemoMode,
  parseFirestorePath,
  getDemoDoc,
  getDemoCollection,
  setDemoDoc,
  updateDemoDoc,
  addDemoDoc,
  deleteDemoDoc
} from './demoManager.js';
import {
  getCanonicalPath,
  createMockDocSnapshot,
  createMockQuerySnapshot,
  applyDemoQueryConstraints
} from './demoQueryFilterHelper.js';

export * from '@firebase/firestore';

/** Interception de onSnapshot() avec prise en charge des sous-collections, `orderBy` et `limit`. */
export const onSnapshot = (target, ...args) => {
  if (!isDemoMode()) return realFirestore.onSnapshot(target, ...args);

  let onNext = null;
  let onError = null;
  for (const arg of args) {
    if (typeof arg === 'function') {
      if (!onNext) onNext = arg;
      else if (!onError) onError = arg;
    } else if (arg && typeof arg.next === 'function') {
      onNext = arg.next;
      onError = arg.error;
    }
  }

  const rawPath = getCanonicalPath(target);
  const { isDoc, collectionName, docId } = parseFirestorePath(rawPath);

  const dispatchCurrentSnapshot = () => {
    try {
      if (isDoc) {
        const data = getDemoDoc(collectionName, docId, rawPath);
        if (onNext) onNext(createMockDocSnapshot(target, data));
      } else {
        const items = applyDemoQueryConstraints(getDemoCollection(collectionName, rawPath), target);
        if (onNext) onNext(createMockQuerySnapshot(target, items));
      }
    } catch (err) {
      console.warn('[Mode Démo onSnapshot] Erreur dispatch :', err);
      if (onError) onError(err);
    }
  };

  const timer = setTimeout(dispatchCurrentSnapshot, 0);
  const handleStateChange = () => dispatchCurrentSnapshot();
  window.addEventListener('ogirador_demo_state_change', handleStateChange);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('ogirador_demo_state_change', handleStateChange);
  };
};

/** Interception de getDoc(). */
export const getDoc = async (docRef) => {
  if (!isDemoMode()) return realFirestore.getDoc(docRef);
  const rawPath = getCanonicalPath(docRef);
  const { collectionName, docId } = parseFirestorePath(rawPath);
  return createMockDocSnapshot(docRef, getDemoDoc(collectionName, docId, rawPath));
};

/** Interception de getDocFromServer(). */
export const getDocFromServer = async (docRef) => {
  if (!isDemoMode()) return realFirestore.getDocFromServer(docRef);
  return getDoc(docRef);
};

/** Interception de where() pour capturer les clauses de filtrage en Mode Démo. */
export const where = (fieldPath, opStr, value) => {
  if (!isDemoMode()) return realFirestore.where(fieldPath, opStr, value);
  return { type: 'where', fieldPath, opStr, value };
};

/** Interception de orderBy() pour capturer le tri chronologique en Mode Démo. */
export const orderBy = (fieldPath, directionStr = 'asc') => {
  if (!isDemoMode()) return realFirestore.orderBy(fieldPath, directionStr);
  return { type: 'orderBy', fieldPath, direction: directionStr };
};

/** Interception de limit() pour la pagination locale en Mode Démo. */
export const limit = (count) => {
  if (!isDemoMode()) return realFirestore.limit(count);
  return { type: 'limit', count };
};

/** Interception de limitToLast() pour la pagination locale en Mode Démo. */
export const limitToLast = (count) => {
  if (!isDemoMode()) return realFirestore.limitToLast(count);
  return { type: 'limitToLast', count };
};

/** Interception de query() pour propager where/orderBy/limit en Mode Démo. */
export const query = (target, ...constraints) => {
  if (!isDemoMode()) return realFirestore.query(target, ...constraints);
  const existing = Array.isArray(target?.__demoConstraints) ? target.__demoConstraints : [];
  return {
    ...target,
    id: target?.id,
    path: getCanonicalPath(target),
    __demoConstraints: [...existing, ...constraints.filter(Boolean)]
  };
};

/** Interception de getDocs() avec filtrage, tri et limite locaux. */
export const getDocs = async (queryOrColRef) => {
  if (!isDemoMode()) return realFirestore.getDocs(queryOrColRef);
  const rawPath = getCanonicalPath(queryOrColRef);
  const { collectionName } = parseFirestorePath(rawPath);
  const items = applyDemoQueryConstraints(getDemoCollection(collectionName, rawPath), queryOrColRef);
  return createMockQuerySnapshot(queryOrColRef, items);
};

/** Interception de setDoc() avec propagation du chemin qualifié. */
export const setDoc = async (docRef, data, options = {}) => {
  if (!isDemoMode()) return realFirestore.setDoc(docRef, data, options);
  const rawPath = getCanonicalPath(docRef);
  const { collectionName, docId } = parseFirestorePath(rawPath);
  setDemoDoc(collectionName, docId, data, options, rawPath);
  return Promise.resolve();
};

/** Interception de updateDoc() avec notation pointée et sentinelles Firestore. */
export const updateDoc = async (docRef, dataOrField, ...rest) => {
  if (!isDemoMode()) return realFirestore.updateDoc(docRef, dataOrField, ...rest);
  const rawPath = getCanonicalPath(docRef);
  const { collectionName, docId } = parseFirestorePath(rawPath);
  let updates = {};
  if (typeof dataOrField === 'string') {
    updates[dataOrField] = rest[0];
    for (let i = 1; i < rest.length; i += 2) {
      if (rest[i] !== undefined) updates[rest[i]] = rest[i + 1];
    }
  } else if (typeof dataOrField === 'object' && dataOrField !== null) {
    updates = dataOrField;
  }
  updateDemoDoc(collectionName, docId, updates, rawPath);
  return Promise.resolve();
};

/** Interception de addDoc() avec chemin qualifié. */
export const addDoc = async (colRef, data) => {
  if (!isDemoMode()) return realFirestore.addDoc(colRef, data);
  const rawPath = getCanonicalPath(colRef);
  const { collectionName } = parseFirestorePath(rawPath);
  const newId = addDemoDoc(collectionName, data, rawPath);
  return Promise.resolve({ id: newId, path: `${rawPath || collectionName}/${newId}`, parent: colRef });
};

/** Interception de deleteDoc() avec chemin qualifié. */
export const deleteDoc = async (docRef) => {
  if (!isDemoMode()) return realFirestore.deleteDoc(docRef);
  const rawPath = getCanonicalPath(docRef);
  const { collectionName, docId } = parseFirestorePath(rawPath);
  deleteDemoDoc(collectionName, docId, rawPath);
  return Promise.resolve();
};

/** Interception de writeBatch(). */
export const writeBatch = (firestoreInstance) => {
  if (!isDemoMode()) return realFirestore.writeBatch(firestoreInstance);
  const operations = [];
  return {
    set(docRef, data, options) { operations.push(() => setDoc(docRef, data, options)); return this; },
    update(docRef, data, ...rest) { operations.push(() => updateDoc(docRef, data, ...rest)); return this; },
    delete(docRef) { operations.push(() => deleteDoc(docRef)); return this; },
    async commit() { for (const op of operations) await op(); }
  };
};

/** Interception de runTransaction(). */
export const runTransaction = async (firestoreInstance, updateFunction) => {
  if (!isDemoMode()) return realFirestore.runTransaction(firestoreInstance, updateFunction);
  const transaction = {
    get: async (docRef) => getDoc(docRef),
    set: (docRef, data, options) => setDoc(docRef, data, options),
    update: (docRef, data, ...rest) => updateDoc(docRef, data, ...rest),
    delete: (docRef) => deleteDoc(docRef)
  };
  return Promise.resolve(updateFunction(transaction));
};
