/**
 * Utilitaires d'hydratation, filtrage (`where`), tri (`orderBy`) et pagination (`limit`)
 * pour le moteur Bac à Sable Firestore du Mode Démo.
 */

/**
 * Hydrate récursivement les horodatages `{ seconds }` pour exposer `.toDate()` et `.toMillis()`.
 */
export function hydrateDocData(data) {
  if (!data || typeof data !== 'object') return data;
  const copy = Array.isArray(data) ? [...data] : { ...data };
  Object.keys(copy).forEach((key) => {
    const val = copy[key];
    if (val && typeof val === 'object') {
      if (typeof val.seconds === 'number' && typeof val.toDate !== 'function') {
        val.toDate = () => new Date(val.seconds * 1000);
        val.toMillis = () => val.seconds * 1000;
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
    : (Array.isArray(fieldPath?._segments) ? fieldPath._segments.join('.')
      : (Array.isArray(fieldPath?.segments) ? fieldPath.segments.join('.') : String(fieldPath)));
  if (pathStr === '__name__') return docObj.id;
  return pathStr.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), docObj);
}

/**
 * Convertit une valeur Firestore (Timestamp, Date, nombre, chaîne) en scalaire comparable.
 */
function toComparableValue(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'object' && typeof val.seconds === 'number') return val.seconds * 1000;
  return String(val);
}

/**
 * Extrait toutes les contraintes (`where`, `orderBy`, `limit`, `limitToLast`) d'une requête démo.
 */
export function extractDemoWhereConstraints(queryOrColRef) {
  if (!queryOrColRef || typeof queryOrColRef !== 'object') return [];
  if (Array.isArray(queryOrColRef.__demoConstraints)) {
    return queryOrColRef.__demoConstraints.filter((c) => c && c.type === 'where');
  }
  const nativeFilters = queryOrColRef._query?.filters;
  if (!Array.isArray(nativeFilters)) return [];
  return nativeFilters.map((f) => {
    const segments = f?.field?.segments || f?.field?._segments;
    const fieldPath = Array.isArray(segments) ? segments.join('.') : String(f?.field || '');
    const opStr = String(f?.op || '');
    const rawVal = f?.value;
    const value = rawVal?.stringValue ?? rawVal?.booleanValue ?? rawVal?.integerValue ?? rawVal?.doubleValue ?? rawVal;
    return fieldPath && opStr ? { type: 'where', fieldPath, opStr, value } : null;
  }).filter(Boolean);
}

/**
 * Évalue une contrainte `where` unique sur un document démo.
 */
function matchesSingleWhere(item, constraint) {
  const fieldVal = getNestedFieldValue(item, constraint.fieldPath);
  const expected = constraint.value;
  switch (constraint.opStr) {
    case '==': return fieldVal === expected;
    case '!=': return fieldVal !== expected;
    case '<': return toComparableValue(fieldVal) < toComparableValue(expected);
    case '<=': return toComparableValue(fieldVal) <= toComparableValue(expected);
    case '>': return toComparableValue(fieldVal) > toComparableValue(expected);
    case '>=': return toComparableValue(fieldVal) >= toComparableValue(expected);
    case 'array-contains': return Array.isArray(fieldVal) && fieldVal.includes(expected);
    case 'array-contains-any': return Array.isArray(fieldVal) && Array.isArray(expected) && expected.some((v) => fieldVal.includes(v));
    case 'in': return Array.isArray(expected) && expected.includes(fieldVal);
    case 'not-in': return Array.isArray(expected) && !expected.includes(fieldVal);
    default: return true;
  }
}

/** Extrait le chemin canonique depuis une référence ou une query Firestore. */
export function getCanonicalPath(target) {
  if (!target) return '';
  if (typeof target.path === 'string') return target.path;
  if (target._query?.path) {
    return target._query.path.canonicalString ? target._query.path.canonicalString() : target._query.path.toString();
  }
  if (target._path?.canonicalString) return target._path.canonicalString();
  return target.id || '';
}

/** Crée un DocumentSnapshot simulé conforme à l'API Firebase. */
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

/** Crée un QuerySnapshot simulé conforme à l'API Firebase. */
export function createMockQuerySnapshot(queryOrColRef, docsList) {
  const basePath = getCanonicalPath(queryOrColRef) || queryOrColRef?.id || 'collection';
  const docs = (docsList || []).map((item) => {
    const hydrated = hydrateDocData(item);
    return {
      id: item.id,
      ref: { id: item.id, path: `${basePath}/${item.id}` },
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
 * Filtre, trie (`orderBy`) et tronque (`limit` / `limitToLast`) une liste de documents démo.
 */
export function applyDemoQueryConstraints(items, queryOrColRef) {
  const whereClauses = extractDemoWhereConstraints(queryOrColRef);
  let result = (Array.isArray(items) ? [...items] : []).filter((item) =>
    whereClauses.every((c) => matchesSingleWhere(item, c))
  );
  const rawConstraints = Array.isArray(queryOrColRef?.__demoConstraints) ? queryOrColRef.__demoConstraints : [];
  const orderClauses = rawConstraints.filter((c) => c && c.type === 'orderBy');
  if (orderClauses.length > 0) {
    result.sort((a, b) => {
      for (const clause of orderClauses) {
        const field = clause.fieldPath || clause._field;
        const dir = String(clause.direction || clause._direction || 'asc').toLowerCase() === 'desc' ? -1 : 1;
        const va = toComparableValue(getNestedFieldValue(a, field));
        const vb = toComparableValue(getNestedFieldValue(b, field));
        if (va < vb) return -1 * dir;
        if (va > vb) return 1 * dir;
      }
      return 0;
    });
  }
  const limitClause = [...rawConstraints].reverse().find((c) => c && (c.type === 'limit' || c.type === 'limitToLast'));
  if (limitClause) {
    const count = Math.max(0, Number(limitClause.count ?? limitClause._limit ?? 0));
    if (limitClause.type === 'limitToLast' || limitClause._limitType === 'L') {
      result = count > 0 ? result.slice(-count) : [];
    } else {
      result = result.slice(0, count);
    }
  }
  return result;
}
