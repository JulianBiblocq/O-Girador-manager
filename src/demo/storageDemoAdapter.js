/**
 * Adaptateur d'interception Firebase Storage pour le Mode Démo.
 * Toutes les importations d'origine proviennent exclusivement de '@firebase/storage'.
 * Court-circuite `ref`, `listAll`, `uploadBytes`, `uploadBytesResumable`,
 * `getDownloadURL` et `deleteObject` sans aucun appel réseau.
 */

import * as realStorage from '@firebase/storage';
import { isDemoMode } from './demoManager.js';

export * from '@firebase/storage';

const demoUploadedUrls = new Map();
const demoUploadedBlobs = new Map();
const DEMO_FALLBACK_URL = '/brandings/logo-nachuva-girador.svg';

/** Extrait un chemin normalisé depuis une référence Storage réelle ou simulée. */
function getStorageRefPath(storageRef) {
  if (!storageRef) return 'demo/fichier';
  return String(storageRef.fullPath || storageRef._location?.path_ || storageRef.name || 'demo/fichier');
}

/** Lit un fichier ou Blob en data-URI si FileReader est disponible, sinon URL locale. */
function resolveUploadedDemoUrl(fileOrBlob) {
  if (!fileOrBlob) return Promise.resolve(DEMO_FALLBACK_URL);
  if (typeof FileReader !== 'undefined' && typeof Blob !== 'undefined' && fileOrBlob instanceof Blob) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : DEMO_FALLBACK_URL);
      reader.onerror = () => resolve(DEMO_FALLBACK_URL);
      reader.readAsDataURL(fileOrBlob);
    });
  }
  return Promise.resolve(DEMO_FALLBACK_URL);
}

/** Interception de ref() pour fournir une référence Storage locale sûre en Mode Démo. */
export const ref = (storageOrRef, path = '') => {
  if (!isDemoMode()) {
    return realStorage.ref(storageOrRef, path);
  }
  const cleanPath = String(path || '').replace(/^\/+/, '');
  const segments = cleanPath.split('/').filter(Boolean);
  return {
    __demoStorageRef: true,
    bucket: 'demo-local-bucket',
    fullPath: cleanPath,
    name: segments[segments.length - 1] || 'demo_file',
    storage: storageOrRef || null
  };
};

/** Interception de listAll() : évite toute erreur réseau sur `sequencerStorageLoader.js`. */
export const listAll = async (storageRef) => {
  if (isDemoMode()) {
    return Promise.resolve({ items: [], prefixes: [] });
  }
  return realStorage.listAll(storageRef);
};

/** Interception de uploadBytes() : stocke une data-URI ou URL locale en session. */
export const uploadBytes = async (storageRef, fileOrBlob, metadata = {}) => {
  if (isDemoMode()) {
    const key = getStorageRefPath(storageRef);
    const dataUrl = await resolveUploadedDemoUrl(fileOrBlob);
    demoUploadedUrls.set(key, dataUrl);
    if (typeof Blob !== 'undefined' && fileOrBlob instanceof Blob) {
      demoUploadedBlobs.set(key, fileOrBlob);
    }
    return {
      ref: storageRef,
      metadata: {
        ...metadata,
        fullPath: key,
        name: fileOrBlob?.name || storageRef?.name || 'fichier_demo'
      }
    };
  }
  return realStorage.uploadBytes(storageRef, fileOrBlob, metadata);
};

/** Interception de uploadBytesResumable() pour les téléversements vidéo en Mode Démo. */
export const uploadBytesResumable = (storageRef, fileOrBlob, metadata = {}) => {
  if (!isDemoMode()) {
    return realStorage.uploadBytesResumable(storageRef, fileOrBlob, metadata);
  }
  const key = getStorageRefPath(storageRef);
  const snapshot = {
    bytesTransferred: fileOrBlob?.size || 1024,
    totalBytes: fileOrBlob?.size || 1024,
    state: 'success',
    ref: storageRef,
    metadata: { ...metadata, fullPath: key }
  };
  return {
    snapshot,
    cancel: () => true,
    pause: () => true,
    resume: () => true,
    on: (_event, onProgress, _onError, onComplete) => {
      resolveUploadedDemoUrl(fileOrBlob).then((url) => {
        demoUploadedUrls.set(key, url);
        if (typeof onProgress === 'function') onProgress(snapshot);
        if (typeof onComplete === 'function') onComplete();
      });
      return () => {};
    },
    then: (onFulfilled, onRejected) =>
      uploadBytes(storageRef, fileOrBlob, metadata).then(onFulfilled, onRejected)
  };
};

/** Interception de getDownloadURL() : restitue l'URL simulée enregistrée ou le logo local. */
export const getDownloadURL = async (storageRef) => {
  if (isDemoMode()) {
    const key = getStorageRefPath(storageRef);
    return Promise.resolve(demoUploadedUrls.get(key) || DEMO_FALLBACK_URL);
  }
  return realStorage.getDownloadURL(storageRef);
};

/** Interception de getBlob() : restitue le Blob stocké en mémoire en Mode Démo. */
export const getBlob = async (storageRef) => {
  if (isDemoMode()) {
    const key = getStorageRefPath(storageRef);
    const stored = demoUploadedBlobs.get(key);
    if (stored) return Promise.resolve(stored);
    throw Object.assign(new Error(`Objet démo introuvable : ${key}`), { code: 'storage/object-not-found' });
  }
  return realStorage.getBlob(storageRef);
};

/** Interception de deleteObject() : supprime l'entrée locale sans appel réseau. */
export const deleteObject = async (storageRef) => {
  if (isDemoMode()) {
    const key = getStorageRefPath(storageRef);
    demoUploadedUrls.delete(key);
    demoUploadedBlobs.delete(key);
    return Promise.resolve();
  }
  return realStorage.deleteObject(storageRef);
};
