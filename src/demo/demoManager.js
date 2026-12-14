/**
 * Moteur central du Mode Démo (Bac à Sable In-Memory / SessionStorage, <= 180 L utiles).
 * Pilote l'association vitrine « Maracatu Na Chuva », le basculement de persona
 * en 1 clic et toutes les opérations CRUD locales sans aucun contact réseau.
 */

import { INITIAL_DEMO_DATA } from '../data/demoData.js';
import { getEcosystemUrl } from '../constants/ecosystemUrls.js';
import { parseFirestorePath, resolveDemoStoreTarget, matchesDemoStoreScope } from './demoPathScopeHelper.js';
import { mutateSetDemoDoc, mutateUpdateDemoDoc, mutateAddDemoDoc, mutateDeleteDemoDoc } from './demoStoreMutationsHelper.js';
import {
  DEMO_ACTIVE_KEY,
  DEMO_STATE_KEY,
  DEMO_VERSION_KEY,
  DEMO_CURRENT_VERSION,
  DEMO_EVENT_NAME,
  DEMO_PERSONA_EVENT,
  DEMO_PERSONAS,
  clearDemoStorageKeys,
  isDemoMode,
  getActiveDemoPersonaKey,
  setActiveDemoPersonaKey,
  buildDemoAuthUserFromProfile
} from './demoPersonaHelper.js';

export {
  DEMO_CURRENT_VERSION,
  DEMO_PERSONAS,
  isDemoMode,
  getActiveDemoPersonaKey,
  parseFirestorePath
};

let nodeMemoryState = null;

const cloneInitialState = () => JSON.parse(JSON.stringify(INITIAL_DEMO_DATA));

/** Récupère l'état complet du bac à sable depuis sessionStorage ou mémoire Node. */
export const getDemoState = () => {
  if (typeof window === 'undefined') {
    if (!nodeMemoryState) nodeMemoryState = cloneInitialState();
    return JSON.parse(JSON.stringify(nodeMemoryState));
  }
  try {
    const savedVersion = sessionStorage.getItem(DEMO_VERSION_KEY);
    const raw = sessionStorage.getItem(DEMO_STATE_KEY);
    if (!raw || savedVersion !== DEMO_CURRENT_VERSION) {
      const initial = cloneInitialState();
      sessionStorage.setItem(DEMO_STATE_KEY, JSON.stringify(initial));
      sessionStorage.setItem(DEMO_VERSION_KEY, DEMO_CURRENT_VERSION);
      return initial;
    }
    return JSON.parse(raw);
  } catch {
    const initial = cloneInitialState();
    try {
      sessionStorage.setItem(DEMO_STATE_KEY, JSON.stringify(initial));
      sessionStorage.setItem(DEMO_VERSION_KEY, DEMO_CURRENT_VERSION);
    } catch {}
    return initial;
  }
};

/** Persiste l'état Démo et notifie les écouteurs `onSnapshot` locaux. */
export const saveDemoState = (newState) => {
  if (typeof window === 'undefined') {
    nodeMemoryState = JSON.parse(JSON.stringify(newState));
    return;
  }
  try {
    sessionStorage.setItem(DEMO_STATE_KEY, JSON.stringify(newState));
    sessionStorage.setItem(DEMO_VERSION_KEY, DEMO_CURRENT_VERSION);
    window.dispatchEvent(new CustomEvent(DEMO_EVENT_NAME, { detail: newState }));
  } catch (err) {
    console.error('Mode Démo - Erreur écriture sessionStorage :', err);
  }
};

/** Profil complet simulé correspondant au persona Démo actif. */
export const getDemoProfileData = () => {
  const activeKey = getActiveDemoPersonaKey();
  const persona = DEMO_PERSONAS.find((p) => p.key === activeKey) || DEMO_PERSONAS[0];
  const state = getDemoState();
  const users = Array.isArray(state.users) ? state.users : INITIAL_DEMO_DATA.users;
  const found = users.find((u) => u.id === persona.uid)
    || INITIAL_DEMO_DATA.users.find((u) => u.id === persona.uid);
  return found ? JSON.parse(JSON.stringify(found)) : null;
};

/** Utilisateur Firebase Auth simulé correspondant au persona Démo actif. */
export const getDemoAuthUser = () => buildDemoAuthUserFromProfile(getDemoProfileData());

/** Bascule instantanément l'utilisateur Démo simulé vers l'un des 4 personas. */
export const switchDemoPersona = (personaKeyOrUid) => {
  const match = setActiveDemoPersonaKey(personaKeyOrUid);
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent(DEMO_PERSONA_EVENT, { detail: match }));
      window.dispatchEvent(new CustomEvent(DEMO_EVENT_NAME, { detail: getDemoState() }));
    } catch {}
  }
  return { persona: match, authUser: getDemoAuthUser(), profile: getDemoProfileData() };
};

/** Initialise la session du mode démo en purgeant tout cache obsolète. */
export const initDemoSession = () => {
  if (typeof window === 'undefined') {
    nodeMemoryState = cloneInitialState();
    setActiveDemoPersonaKey('mestre');
    return;
  }
  sessionStorage.setItem(DEMO_ACTIVE_KEY, 'true');
  if (!sessionStorage.getItem(DEMO_STATE_KEY) || sessionStorage.getItem(DEMO_VERSION_KEY) !== DEMO_CURRENT_VERSION) {
    saveDemoState(cloneInitialState());
  }
};

/** Réinitialise le bac à sable et replace le persona actif sur Mestre da Ria. */
export const resetDemoData = () => {
  setActiveDemoPersonaKey('mestre');
  saveDemoState(cloneInitialState());
};

/** Quitte le mode démo et redirige vers le portail Orquestrador (tunnel viral). */
export const exitDemoMode = () => {
  nodeMemoryState = null;
  setActiveDemoPersonaKey('mestre');
  clearDemoStorageKeys();
  if (typeof window !== 'undefined') {
    window.location.href = getEcosystemUrl('orquestrador', '/?utm_source=demo&utm_medium=exit');
  }
};

/** Récupère un document unique (racine ou sous-collection qualifiée). */
export const getDemoDoc = (collectionName, docId, rawPath = '') => {
  const state = getDemoState();
  const target = resolveDemoStoreTarget(collectionName, docId, rawPath);
  const list = Array.isArray(state[target.storeKey]) ? state[target.storeKey] : [];
  let found = list.find((item) => item.id === target.docId && matchesDemoStoreScope(item, target));
  if (!found && target.storeKey === 'parcours' && target.parentId) {
    found = list.find((item) => item.id === `${target.parentId}_${target.docId}`);
  }
  if (!found && !target.scopeKey) {
    found = list.find((item) => item.id === target.docId);
  }
  return found ? JSON.parse(JSON.stringify(found)) : null;
};

/** Récupère une collection complète (racine ou sous-collection qualifiée). */
export const getDemoCollection = (collectionName, rawPath = '') => {
  const state = getDemoState();
  const target = resolveDemoStoreTarget(collectionName, null, rawPath);
  const list = Array.isArray(state[target.storeKey]) ? state[target.storeKey] : [];
  const filtered = target.scopeKey || target.parentId
    ? list.filter((item) => matchesDemoStoreScope(item, target))
    : list;
  return JSON.parse(JSON.stringify(filtered));
};

/** Définit ou fusionne un document en résolvant les sentinelles Firestore. */
export const setDemoDoc = (collectionName, docId, data, options = {}, rawPath = '') => {
  const state = getDemoState();
  mutateSetDemoDoc(state, collectionName, docId, data, options, rawPath);
  saveDemoState(state);
};

/** Met à jour partiellement un document avec notation pointée et sentinelles. */
export const updateDemoDoc = (collectionName, docId, updates, rawPath = '') => {
  const state = getDemoState();
  mutateUpdateDemoDoc(state, collectionName, docId, updates, rawPath);
  saveDemoState(state);
};

/** Ajoute un nouveau document avec identifiant généré et sentinelles résolues. */
export const addDemoDoc = (collectionName, data, rawPath = '') => {
  const state = getDemoState();
  const newId = mutateAddDemoDoc(state, collectionName, data, rawPath);
  saveDemoState(state);
  return newId;
};

/** Supprime un document (racine ou sous-collection qualifiée). */
export const deleteDemoDoc = (collectionName, docId, rawPath = '') => {
  const state = getDemoState();
  mutateDeleteDemoDoc(state, collectionName, docId, rawPath);
  saveDemoState(state);
};
