/**
 * Gestion du cycle de session Démo (détection URL, versioning `v8_complete_showcase`)
 * et du sélecteur de Persona en 1 clic (Mestre, Bureau, Adhérent, Nouvel inscrit).
 */

export const DEMO_ACTIVE_KEY = 'ogirador_demo_active';
export const DEMO_STATE_KEY = 'ogirador_demo_state';
export const DEMO_VERSION_KEY = 'ogirador_demo_version';
export const DEMO_PERSONA_KEY = 'ogirador_demo_persona';
export const DEMO_CURRENT_VERSION = 'v8_complete_showcase';
export const DEMO_EVENT_NAME = 'ogirador_demo_state_change';
export const DEMO_PERSONA_EVENT = 'ogirador_demo_persona_change';

/** Catalogue des 4 personas interactifs disponibles dans le bandeau Démo. */
export const DEMO_PERSONAS = [
  { key: 'mestre', uid: 'demo_mestre_nachuva', icon: '👑', labelKey: 'demoBanner.personaMestre', titleKey: 'demoBanner.personaMestreTitle' },
  { key: 'bureau', uid: 'demo_tresoriere_gaelle', icon: '💼', labelKey: 'demoBanner.personaBureau', titleKey: 'demoBanner.personaBureauTitle' },
  { key: 'adherent', uid: 'demo_membre_yann', icon: '🥁', labelKey: 'demoBanner.personaAdherent', titleKey: 'demoBanner.personaAdherentTitle' },
  { key: 'nouveau', uid: 'demo_new_loic', icon: '🌱', labelKey: 'demoBanner.personaNouveau', titleKey: 'demoBanner.personaNouveauTitle' }
];

let nodeMemoryPersonaKey = 'mestre';

/** Purge l'ensemble des clés Démo du sessionStorage navigateur. */
export function clearDemoStorageKeys() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(DEMO_ACTIVE_KEY);
    sessionStorage.removeItem(DEMO_STATE_KEY);
    sessionStorage.removeItem(DEMO_VERSION_KEY);
    sessionStorage.removeItem(DEMO_PERSONA_KEY);
  } catch {}
}

/** Détecte si le mode démo est actuellement actif sur la route ou session courante. */
export function isDemoMode() {
  if (typeof window === 'undefined') return false;
  try {
    const pathname = window.location.pathname || '';
    const searchParams = new URLSearchParams(window.location.search || '');
    if (searchParams.get('demo') === 'false' || searchParams.get('mode') === 'real') {
      clearDemoStorageKeys();
      return false;
    }
    const isDemoRoute = pathname === '/demo'
      || pathname === '/demo/'
      || pathname.startsWith('/demo/')
      || searchParams.get('demo') === 'true'
      || searchParams.get('mode') === 'demo';
    if (isDemoRoute) {
      if (sessionStorage.getItem(DEMO_ACTIVE_KEY) !== 'true') {
        sessionStorage.setItem(DEMO_ACTIVE_KEY, 'true');
      }
      return true;
    }
    if (sessionStorage.getItem(DEMO_ACTIVE_KEY) === 'true') {
      clearDemoStorageKeys();
    }
    return false;
  } catch {
    return false;
  }
}

/** Retourne la clé du persona Démo actif (`'mestre' | 'bureau' | 'adherent' | 'nouveau'`), priorité à `?persona=`. */
export function getActiveDemoPersonaKey() {
  if (typeof window !== 'undefined') {
    try {
      const urlPersona = new URLSearchParams(window.location.search || '').get('persona');
      const normalizedUrl = String(urlPersona || '').trim().toLowerCase();
      if (normalizedUrl && DEMO_PERSONAS.some((p) => p.key === normalizedUrl)) {
        return normalizedUrl;
      }
      const saved = sessionStorage.getItem(DEMO_PERSONA_KEY);
      if (DEMO_PERSONAS.some((p) => p.key === saved)) return saved;
    } catch {}
  }
  return nodeMemoryPersonaKey;
}

/** Enregistre la nouvelle clé de persona en mémoire et sessionStorage. */
export function setActiveDemoPersonaKey(personaKeyOrUid) {
  const match = DEMO_PERSONAS.find((p) => p.key === personaKeyOrUid || p.uid === personaKeyOrUid) || DEMO_PERSONAS[0];
  nodeMemoryPersonaKey = match.key;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(DEMO_PERSONA_KEY, match.key);
    } catch {}
  }
  return match;
}

/** Construit un objet Firebase Auth simulé à partir d'un profil Démo. */
export function buildDemoAuthUserFromProfile(profile) {
  return {
    uid: profile?.uid || profile?.id || 'demo_mestre_nachuva',
    email: profile?.email || 'mestre@maracatu-nachuva.bzh',
    displayName: profile?.displayName || `${profile?.prenom || 'Mestre'} ${profile?.nom || 'da Ria'}`.trim(),
    photoURL: profile?.photoURL || '/brandings/logo-nachuva-girador.svg',
    isAnonymous: false,
    emailVerified: true
  };
}
