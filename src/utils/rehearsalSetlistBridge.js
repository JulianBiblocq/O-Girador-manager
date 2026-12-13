/**
 * Passerelle partagée Bloc-notes / Points Chauds ➔ Répétitions Agenda ➔ Pilule ⭐ Prochaine répétition (< 115 lignes).
 * Garantit une requête Firestore scopée par groupId et la continuité des identifiants (pieceId, repertoireId, itemId, titre nu).
 */

import { collection, query, where, getDocs, doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { auth } from '../firebase.js';
import { isDemoMode } from '../demo/demoManager.js';
import { extractPieceDisplayTitle } from './repertoirePreviewHelpers.js';

/** Résout la date ISO YYYY-MM-DD d'un événement quelle que soit sa clé (dateDebut, date, startDate). */
export function resolveEventDateIso(ev) {
  if (!ev || typeof ev !== 'object') return '';
  const raw = ev.date || ev.startDate || ev.dateDebut || '';
  return String(raw).slice(0, 10);
}

/** Détermine si un événement correspond à une répétition. */
export function isRehearsalEvent(ev) {
  if (!ev) return false;
  const typeStr = String(ev.type || '').toLowerCase();
  const titleStr = String(ev.titre || ev.title || '').toLowerCase();
  return (
    typeStr === 'repetition' ||
    typeStr.includes('repet') ||
    typeStr.includes('rehearsal') ||
    titleStr.includes('répét') ||
    titleStr.includes('ensaio')
  );
}

/** Charge les répétitions futures d'un groupe avec requête Firestore scopée par groupId. */
export async function fetchUpcomingRehearsals(db, groupId, todayIso = null) {
  const hasAuthUid = Boolean(auth?.currentUser?.uid) || isDemoMode();
  if (!db || !groupId || !hasAuthUid) return [];
  const today = todayIso || new Date().toISOString().slice(0, 10);
  const qEvents = query(collection(db, 'events'), where('groupId', '==', groupId));
  const snap = await getDocs(qEvents);
  const list = [];
  snap.forEach((d) => {
    const data = d.data();
    const ev = { id: d.id, ...data };
    const evDate = resolveEventDateIso(ev);
    if (!ev.isCancelled && !ev.isArchived && isRehearsalEvent(ev) && evDate >= today) {
      list.push(ev);
    }
  });
  list.sort((a, b) => resolveEventDateIso(a).localeCompare(resolveEventDateIso(b)));
  return list;
}

/** Déduit le type de discipline normalisé ('percussion' | 'danse' | 'song'). */
export function resolveSetlistDisciplineType({ type, itemType, discipline, titre } = {}) {
  if (type === 'danse' || itemType === 'danse') return 'danse';
  if (type === 'song' || itemType === 'song') return 'song';
  if (type === 'percussion' || itemType === 'percussion') return 'percussion';
  const probe = `${discipline || ''} ${titre || ''}`.toLowerCase();
  if (probe.includes('danse') || probe.includes('dança')) return 'danse';
  if (probe.includes('chant') || probe.includes('toada') || probe.includes('canto')) return 'song';
  return 'percussion';
}

/** Construit un item de setlist normalisé (sans clé undefined) conservant pieceId, repertoireId et titre nu. */
export function buildNormalizedSetlistItem(source = {}, fallbackTitle = 'Morceau') {
  const cleanTitle = (source.rawTitle || source.titre || fallbackTitle).trim();
  const pieceId = source.pieceId || source.repertoireId || null;
  const itemId = source.itemId || pieceId || null;
  const item = {
    id: `revision_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
    pieceId,
    repertoireId: pieceId,
    itemId,
    titre: cleanTitle,
    notes: String(source.notes ?? source.contenu ?? '').trim(),
    type: resolveSetlistDisciplineType(source)
  };
  if (typeof source.requestCount === 'number' && source.requestCount > 0) {
    item.requestCount = source.requestCount;
  }
  if (source.rawItem?.sequenceurUrl) item.sequenceurUrl = source.rawItem.sequenceurUrl;
  if (source.rawItem?.jsonUrl) item.jsonUrl = source.rawItem.jsonUrl;
  return item;
}

/** Injecte un ou plusieurs items normalisés dans events/{eventId}.setlist via arrayUnion. */
export async function appendItemsToRehearsalSetlist(db, eventId, items = []) {
  if (!db || !eventId || !Array.isArray(items) || items.length === 0) return;
  const eventRef = doc(db, 'events', eventId);
  await updateDoc(eventRef, { setlist: arrayUnion(...items) });
}

/** Extrait l'ensemble des clés de matching d'une setlist pour allumer la pilule ⭐ Prochaine répétition. */
export function extractScheduledKeysFromSetlist(setlist = []) {
  const keys = new Set();
  (setlist || []).forEach((item) => {
    if (!item || typeof item !== 'object') return;
    if (item.id) keys.add(String(item.id));
    if (item.pieceId) keys.add(String(item.pieceId));
    if (item.repertoireId) keys.add(String(item.repertoireId));
    if (item.itemId) keys.add(String(item.itemId));
    if (item.sequenceurId) keys.add(String(item.sequenceurId));
    const label = extractPieceDisplayTitle(item, '').trim().toLowerCase();
    if (label) keys.add(label);
  });
  return keys;
}

/** Vérifie si un morceau résolu correspond à l'un des éléments de la prochaine répétition. */
export function isPieceScheduledInKeys(piece, scheduledKeys) {
  if (!piece || !scheduledKeys || scheduledKeys.size === 0) return false;
  const candidateIds = [
    piece.id,
    piece.sequenceurId,
    piece.toadaDocId,
    piece.toadaId,
    piece.activeToada?.id
  ].filter(Boolean);
  if (candidateIds.some((cid) => scheduledKeys.has(String(cid)))) return true;
  const normTitle = extractPieceDisplayTitle(piece, '').trim().toLowerCase();
  return Boolean(normTitle && scheduledKeys.has(normTitle));
}
