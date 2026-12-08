/**
 * resolveLiveVaralDoc.js
 * Résout la version vivante (temps réel `onSnapshot`) d'un document du Varal
 * pour éviter d'éditer ou d'afficher un instantané figé au clic d'ouverture.
 */

export function resolveLiveDocumentFromList(documents = [], targetDoc = null) {
  if (!targetDoc) return null;
  if (!targetDoc.id || !Array.isArray(documents)) return targetDoc;
  return documents.find((d) => d && d.id === targetDoc.id) || targetDoc;
}

export function resolveLiveVaralDocument(groupedDocs = {}, targetDoc = null) {
  if (!targetDoc) return null;
  if (!targetDoc.id || !groupedDocs || typeof groupedDocs !== 'object') return targetDoc;
  for (const list of Object.values(groupedDocs)) {
    if (!Array.isArray(list)) continue;
    const found = list.find((d) => d && d.id === targetDoc.id);
    if (found) return found;
  }
  return targetDoc;
}
