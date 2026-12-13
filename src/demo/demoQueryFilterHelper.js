/**
 * Utilitaires d'hydratation et de filtrage local (`where`, `query`) pour le Mode Démo Firestore.
 * Permet d'évaluer fidèlement les clauses `==`, `!=`, `array-contains`, `array-contains-any`, `in` et `not-in`.
 */

/**
 * Hydrate récursivement les horodatages `{ seconds }` pour exposer `.toDate()`.
 */
export function hydrateDocData(data) {
  if (!data || typeof data !== 'object') return data;
  const copy = Array.isArray(data) ? [...data] : { ...data };

  Object.keys(copy).forEach((key) => {
    const val = copy[key];
    if (val && typeof val === 'object') {
      if (typeof val.seconds === 'number' && typeof val.toDate !== 'function') {
        val.toDate = () => new Date(val.seconds * 1000);
      } else {
        copy[key] = hydrateDocData(val);
      }
    }
  });

  return copy;
}

/**
 * Lit un champ (simple ou imbriqué via notation pointée) dans un document démo.
 */
export function getNestedFieldValue(docObj, fieldPath) {
  if (!docObj || !fieldPath) return undefined;
  const pathStr = typeof fieldPath === 'string'
    ? fieldPath
    : (Array.isArray(fieldPath?._segments) ? fieldPath._segments.join('.') : String(fieldPath));
  if (pathStr === '__name__') return docObj.id;
  return pathStr.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), docObj);
}

/**
 * Extrait les contraintes `where` d'une requête démo (ou d'un objet Query natif Firestore).
 */
export function extractDemoWhereConstraints(queryOrColRef) {
  if (!queryOrColRef || typeof queryOrColRef !== 'object') return [];

  if (Array.isArray(queryOrColRef.__demoConstraints)) {
    return queryOrColRef.__demoConstraints.filter((c) => c && c.type === 'where');
  }

  const nativeFilters = queryOrColRef._query?.filters;
  if (!Array.isArray(nativeFilters)) return [];

  return nativeFilters
    .map((f) => {
      const segments = f?.field?.segments || f?.field?._segments;
      const fieldPath = Array.isArray(segments) ? segments.join('.') : String(f?.field || '');
      const opStr = String(f?.op || '');
      const rawVal = f?.value;
      const value = rawVal?.stringValue ?? rawVal?.booleanValue ?? rawVal?.integerValue ?? rawVal?.doubleValue ?? rawVal;
      return fieldPath && opStr ? { type: 'where', fieldPath, opStr, value } : null;
    })
    .filter(Boolean);
}

/**
 * Évalue une contrainte `where` unique sur un document démo.
 */
function matchesSingleWhere(item, constraint) {
  const fieldVal = getNestedFieldValue(item, constraint.fieldPath);
  const expected = constraint.value;
  switch (constraint.opStr) {
    case '==':
      return fieldVal === expected;
    case '!=':
      return fieldVal !== expected;
    case 'array-contains':
      return Array.isArray(fieldVal) && fieldVal.includes(expected);
    case 'array-contains-any':
      return Array.isArray(fieldVal) && Array.isArray(expected) && expected.some((v) => fieldVal.includes(v));
    case 'in':
      return Array.isArray(expected) && expected.includes(fieldVal);
    case 'not-in':
      return Array.isArray(expected) && !expected.includes(fieldVal);
    default:
      return true;
  }
}

/**
 * Extrait le chemin canonique depuis une référence ou une query Firestore.
 */
export function getCanonicalPath(target) {
  if (!target) return '';
  if (typeof target.path === 'string') return target.path;
  if (target._query?.path) {
    return target._query.path.canonicalString ? target._query.path.canonicalString() : target._query.path.toString();
  }
  if (target._path?.canonicalString) return target._path.canonicalString();
  return target.id || '';
}

/**
 * Crée un DocumentSnapshot simulé conforme à l'API Firebase.
 */
export function createMockDocSnapshot(docRef, data) {
  const exists = Boolean(data);
  const hydrated = exists ? hydrateDocData(data) : undefined;
  return {
    id: docRef.id,
    ref: docRef,
    exists: () => exists,
    data: () => hydrated,
    get: (fieldPath) => hydrated?.[fieldPath]
  };
}

/**
 * Crée un QuerySnapshot simulé conforme à l'API Firebase.
 */
export function createMockQuerySnapshot(queryOrColRef, docsList) {
  const docs = (docsList || []).map((item) => {
    const hydrated = hydrateDocData(item);
    return {
      id: item.id,
      ref: {
        id: item.id,
        path: `${queryOrColRef.id || 'collection'}/${item.id}`
      },
      exists: () => true,
      data: () => hydrated,
      get: (fieldPath) => hydrated?.[fieldPath]
    };
  });

  return {
    empty: docs.length === 0,
    size: docs.length,
    docs,
    forEach: (callback) => docs.forEach(callback),
    docChanges: () => []
  };
}

/**
 * Filtre une liste de documents démo selon toutes les clauses `where` de la requête.
 */
export function applyDemoQueryConstraints(items, queryOrColRef) {
  const list = Array.isArray(items) ? items : [];
  const constraints = extractDemoWhereConstraints(queryOrColRef);
  if (constraints.length === 0) return list;
  return list.filter((item) => constraints.every((c) => matchesSingleWhere(item, c)));
}
