/**
 * Utilitaires purs de résolution des chemins Firestore (racines, alias et sous-collections)
 * et d'horodatage simulé pour le moteur Bac à Sable Démo.
 */

const ROOT_COLLECTION_ALIASES = {
  treasury: 'transactions',
  varal: 'documents',
  wardrobe_items: 'wardrobeInventory',
  wardrobe_projects: 'coutureProjects',
  forum_threads: 'forum'
};

const ASSOC_SUBCOLLECTION_MAP = {
  repertoire: 'repertoire',
  trainings: 'trainings',
  contacts_diffusion: 'contacts_diffusion',
  automation_rules: 'automation_rules',
  blocNotes: 'blocNotes',
  private_settings: 'private_settings',
  varal: 'documents',
  rhythmMetadata: 'rhythmMetadata',
  counters: 'counters'
};

/** Construit un horodatage simulé compatible Firestore (`.seconds` + `.toDate()`). */
export function buildDemoServerTimestamp(isoDate = new Date().toISOString()) {
  const dateObj = new Date(isoDate);
  const seconds = Math.floor(dateObj.getTime() / 1000);
  return {
    seconds,
    nanoseconds: 0,
    toDate: () => new Date(dateObj.getTime()),
    toISOString: () => dateObj.toISOString(),
    valueOf: () => dateObj.getTime()
  };
}

/** Décompose un chemin Firestore (`'events/demo_1'` ou `'users/u1/aisance'`). */
export function parseFirestorePath(pathString) {
  const cleanPath = (pathString || '').replace(/^\/+|\/+$/g, '');
  const segments = cleanPath.split('/').filter(Boolean);
  const isDoc = segments.length % 2 === 0;
  const collectionName = segments[segments.length - (isDoc ? 2 : 1)] || 'unknown';
  const docId = isDoc ? segments[segments.length - 1] : null;
  return { cleanPath, segments, isDoc, collectionName, docId };
}

/** Normalise une cible collection/document avec isolation stricte des sous-collections. */
export function resolveDemoStoreTarget(collectionName = '', docId = null, rawPath = '') {
  const cleanRaw = String(rawPath || '').replace(/^\/+|\/+$/g, '');
  const cleanCol = String(collectionName || '').replace(/^\/+|\/+$/g, '');
  const candidate = cleanRaw.includes('/')
    ? cleanRaw
    : (cleanCol.includes('/') ? (docId ? `${cleanCol}/${docId}` : cleanCol) : '');

  if (candidate) {
    const segments = candidate.split('/').filter(Boolean);
    const hasDoc = segments.length % 2 === 0;
    const effectiveDocId = docId || (hasDoc ? segments[segments.length - 1] : null);
    if (segments.length >= 3 && segments[0] === 'associations') {
      const subCol = segments[2];
      return {
        storeKey: ASSOC_SUBCOLLECTION_MAP[subCol] || subCol,
        docId: effectiveDocId,
        scopeKey: null,
        parentField: 'groupId',
        parentId: segments[1]
      };
    }
    if (segments.length >= 3 && (segments[0] === 'users' || segments[0] === 'events')) {
      const subCol = segments[2];
      const parentId = segments[1];
      return {
        storeKey: subCol,
        docId: effectiveDocId,
        scopeKey: `${segments[0]}/${parentId}/${subCol}`,
        parentField: segments[0] === 'users' ? 'userId' : 'eventId',
        parentId
      };
    }
  }

  const baseKey = cleanCol.split('/').filter(Boolean).pop() || 'unknown';
  return {
    storeKey: ROOT_COLLECTION_ALIASES[baseKey] || baseKey,
    docId,
    scopeKey: null,
    parentField: null,
    parentId: null
  };
}

/** Teste l'appartenance d'un élément stocké à la cible qualifiée (sous-collection ou groupe). */
export function matchesDemoStoreScope(item, target) {
  if (!item || typeof item !== 'object') return false;
  if (target.scopeKey) {
    if (item._scopeKey) return item._scopeKey === target.scopeKey;
    if (target.parentField && item[target.parentField]) {
      return String(item[target.parentField]) === String(target.parentId);
    }
    return false;
  }
  if (target.parentField === 'groupId' && target.parentId && item.groupId) {
    return String(item.groupId).trim().toLowerCase() === String(target.parentId).trim().toLowerCase();
  }
  return true;
}
