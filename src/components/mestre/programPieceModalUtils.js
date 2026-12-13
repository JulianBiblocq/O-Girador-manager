/**
 * Utilitaires purs pour `ProgramPieceModal.jsx` (<= 145 lignes utiles).
 * Permet de maintenir `ProgramPieceModal.jsx` sous le plafond standard de 220 lignes utiles.
 */
import { collection, query, where, getDocs } from 'firebase/firestore';

/**
 * Charge et trie chronologiquement les événements futurs éligibles à une setlist (hors réunions).
 *
 * @param {Object} db - Instance Firestore
 * @param {string} groupId - Identifiant de l'association
 * @returns {Promise<Array<Object>>} Liste des événements futurs triés
 */
export async function fetchUpcomingProgramEvents(db, groupId) {
  const today = new Date().toISOString().split('T')[0];
  const snap = await getDocs(query(collection(db, 'events'), where('groupId', '==', groupId)));
  const list = [];

  snap.forEach((docSnap) => {
    const data = docSnap.data();
    const rawDate = data.dateDebut || data.date || '';
    const eventDate = rawDate.includes('T') ? rawDate.split('T')[0] : rawDate;
    if (eventDate >= today && data.type !== 'reunion') {
      list.push({ id: docSnap.id, ...data, computedDate: eventDate });
    }
  });

  return list.sort((a, b) => (a.computedDate || '').localeCompare(b.computedDate || ''));
}

/**
 * Résout le libellé bilingue et les classes CSS du badge de type d'événement.
 *
 * @param {string} type - Type technique Firestore ('prestation' | 'repetition' | 'atelier')
 * @param {Function} t - Fonction de traduction FR | PT-BR
 * @returns {{ label: string, bg: string }}
 */
export function resolveProgramEventTypeBadge(type, t) {
  if (type === 'prestation') {
    return { label: t('mestriaUi.eventTypeConcert'), bg: 'bg-amber-100 text-amber-900 border-amber-300' };
  }
  if (type === 'repetition') {
    return { label: t('mestriaUi.eventTypeRehearsal'), bg: 'bg-emerald-100 text-emerald-900 border-emerald-300' };
  }
  if (type === 'atelier') {
    return { label: t('mestriaUi.eventTypeWorkshop'), bg: 'bg-yellow-100 text-yellow-900 border-yellow-300' };
  }
  return {
    label: type || t('mestriaUi.eventTypeFallback'),
    bg: 'bg-stone-100 text-stone-800 border-stone-300'
  };
}
