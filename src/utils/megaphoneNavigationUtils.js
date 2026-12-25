/**
 * Utilitaires centralisés de navigation interne et de Deep Linking pour le Mégaphone (WidgetAnnonces),
 * la cloche de notifications internes (NotificationCenter) et le routeur React (App.jsx).
 */

import { resolveTreasuryNavigationTarget } from './treasuryAccessUtils.js';
import { translateStandalone } from './standaloneI18n.js';

export const CUSTOM_EXTERNAL_LINK_VALUE = '__custom_external__';

const MEGAPHONE_DESTINATION_SPECS = [
  { value: '/profil', labelKey: 'commsUi.destProfile', poleId: 'mon-espace', tabId: 'profil' },
  { value: '/agenda', labelKey: 'commsUi.destAgenda', poleId: 'mon-espace', tabId: 'agenda' },
  { value: '/forum', labelKey: 'commsUi.destForum', poleId: 'mon-espace', tabId: 'forum' },
  { value: '/varal', labelKey: 'commsUi.destVaral', poleId: 'mon-espace', tabId: 'varal' },
  { value: '/trombinoscope', labelKey: 'commsUi.destTrombi', poleId: 'mon-espace', tabId: 'trombinoscope' },
  { value: '/mon-parcours', labelKey: 'commsUi.destParcours', poleId: 'mon-espace', tabId: 'mon-parcours' },
  { value: '/materiel', labelKey: 'commsUi.destMateriel', poleId: 'mon-espace', tabId: 'materiel' },
  { value: '/vestiaire', labelKey: 'commsUi.destVestiaire', poleId: 'mon-espace', tabId: 'vestiaire' },
  { value: '/treasury', labelKey: 'commsUi.destTreasury', poleId: 'tresorerie', tabId: 'dashboard-finance' }
];

/**
 * Construit la liste bilingue des destinations internes du Mégaphone.
 */
export function getMegaphoneInternalDestinations(t = null) {
  return MEGAPHONE_DESTINATION_SPECS.map((item) => ({
    ...item,
    label: typeof t === 'function' ? t(item.labelKey) : translateStandalone(item.labelKey)
  }));
}

/**
 * Liste officielle des destinations internes proposées dans le formulaire Admin du Mégaphone.
 */
export const MEGAPHONE_INTERNAL_DESTINATIONS = getMegaphoneInternalDestinations();

/**
 * Préfixes de routes internes dans Organizador (ne doivent jamais être confondus avec une vitrine publique).
 */
export const INTERNAL_APP_ROUTE_PREFIXES = [
  '/events', '/agenda', '/forum', '/porte-voix', '/threads', '/profil', '/profile',
  '/treasury', '/tresorerie', '/frais-km', '/diffusion', '/mestre', '/logistique', '/logistics',
  '/mon-vestiaire', '/vestiaire', '/materiel', '/mon-parcours', '/newsletter', '/varal', '/trombinoscope',
  '/adhesions', '/cotisations', '/repertoire', '/pedagogie', '/inventaire',
  '/orders', '/commandes', '/documents', '/reunions', '/studio',
  '/membres', '/members'
];

/**
 * Vérifie si un lien d'action correspond à une URL externe (http:// ou https://).
 */
export function isExternalActionLink(link) {
  return typeof link === 'string' && /^https?:\/\//i.test(link.trim());
}

/**
 * Extrait la cible effective depuis une URL ou un chemin (supporte `/profil`, `/app/profil` et `/app?target=/profil`).
 */
export function extractDeepLinkTarget(rawUrlOrPath) {
  if (!rawUrlOrPath || typeof rawUrlOrPath !== 'string') {
    return { pathname: '', searchParams: new URLSearchParams(), targetFromQuery: null };
  }
  const trimmed = rawUrlOrPath.trim();
  const qIdx = trimmed.indexOf('?');
  let pathname = qIdx >= 0 ? trimmed.slice(0, qIdx) : trimmed;
  const searchParams = new URLSearchParams(qIdx >= 0 ? trimmed.slice(qIdx + 1) : '');
  const targetFromQuery =
    searchParams.get('target') || searchParams.get('redirect') || searchParams.get('url') || searchParams.get('destination') || null;

  if (targetFromQuery && !isExternalActionLink(targetFromQuery)) {
    const cleanTarget = targetFromQuery.trim();
    const nestedIdx = cleanTarget.indexOf('?');
    if (nestedIdx >= 0) {
      new URLSearchParams(cleanTarget.slice(nestedIdx + 1)).forEach((val, key) => {
        if (!searchParams.has(key)) searchParams.set(key, val);
      });
      pathname = cleanTarget.slice(0, nestedIdx);
    } else {
      pathname = cleanTarget;
    }
  }
  return { pathname, searchParams, targetFromQuery };
}

/**
 * Table de correspondance unifiée des destinations internes (Mégaphone, Cloche NotificationCenter et Deep Linking)
 * vers les identifiants réels de Pôles, d'Onglets et de paramètres contextuels React dans Organizador.
 */
export function resolveInternalDestination(rawInput, { hasAccessTresorerie = true, canAccessTreasuryTab = null } = {}) {
  if (!rawInput || typeof rawInput !== 'string' || isExternalActionLink(rawInput)) return null;

  const { pathname, searchParams } = extractDeepLinkTarget(rawInput);
  const normalized = pathname.replace(/^\/app(?=\/|$)/i, '').replace(/^\/+/, '').replace(/\/+$/, '');
  const baseSegment = (normalized.toLowerCase().split('/')[0] || '');
  const tabParam = searchParams.get('tab');
  const poleParam = (searchParams.get('pole') || '').toLowerCase();

  // 1. Détection directe d'événement (/events/:id, /agenda?eventId=..., /app?eventId=...)
  const eventMatch = normalized.match(/^events\/([^/?#]+)/i);
  const eventId = searchParams.get('eventId') || (eventMatch ? eventMatch[1] : null);
  if (eventId || baseSegment === 'agenda' || baseSegment === 'events') {
    const focusComments = searchParams.get('focus') === 'comments' || tabParam === 'discussion';
    const eventTab = focusComments ? 'discussion' : (tabParam || null);
    return { poleId: 'mon-espace', tabId: 'agenda', viewName: 'agenda', eventId, eventTab, focusComments, searchParams };
  }

  // 2. Détection directe de discussion / forum (/forum, /porte-voix, /threads/:id, ?threadId=..., ?conversationId=...)
  const threadMatch = normalized.match(/^(?:threads|forum)\/([^/?#]+)/i);
  const threadId = searchParams.get('threadId') || (threadMatch ? threadMatch[1] : null);
  if (threadId || ['forum', 'porte-voix', 'threads'].includes(baseSegment)) {
    const conversationId = searchParams.get('conversationId') || null;
    const chatUserId = searchParams.get('chatUserId') || null;
    const forumInitialTab = threadId ? 'discussions' : (tabParam === 'direct' ? 'inbox' : (tabParam || null));
    return { poleId: 'mon-espace', tabId: 'forum', viewName: 'forum', threadId, forumInitialTab, conversationId, chatUserId, searchParams };
  }

  const segmentKey = baseSegment || poleParam;
  const directMemberTab =
    { documents: 'varal', parcours: 'mon-parcours', 'mon-vestiaire': 'vestiaire' }[segmentKey] ||
    (['varal', 'trombinoscope', 'mon-parcours', 'materiel', 'vestiaire'].includes(segmentKey) ? segmentKey : null);
  if (directMemberTab) {
    return { poleId: 'mon-espace', tabId: directMemberTab, viewName: directMemberTab, searchParams };
  }

  switch (segmentKey) {
    case 'profil':
    case 'profile': {
      const scrollToId = tabParam === 'frais'
        ? 'member-expense-section'
        : (tabParam === 'signatures' || searchParams.get('signatureRequestId') ? 'personal-signature-vault-card' : null);
      return { poleId: 'mon-espace', tabId: 'profil', viewName: 'profil', scrollToId, searchParams };
    }
    case 'frais-km':
    case 'treasury':
    case 'tresorerie':
    case 'cotisations':
    case 'cotisation':
    case 'adhesions':
      return resolveTreasuryNavigationTarget({
        segment: baseSegment || poleParam,
        tabParam,
        searchParams,
        hasAccessTresorerie,
        canAccessTreasuryTab
      });
    case 'mestre': {
      const mTab = (tabParam === 'casting' || tabParam === 'orientation' || tabParam === 'mestre-orientation')
        ? 'mestre-orientation'
        : (tabParam ? (tabParam.startsWith('mestre-') ? tabParam : `mestre-${tabParam}`) : 'mestre-repertoire');
      return { poleId: 'mestre', tabId: mTab, viewName: mTab, searchParams };
    }
    case 'logistics':
    case 'logistique':
    case 'inventaire':
    case 'inventory': {
      const lTab = (!tabParam || ['inventaire', 'inventory', 'instruments'].includes(tabParam))
        ? 'inventory'
        : (['commandes', 'orders'].includes(tabParam) ? 'orders' : tabParam);
      return { poleId: 'logistique', tabId: lTab, viewName: lTab, searchParams };
    }
    case 'diffusion': {
      const dTab = ['contacts', 'diffusion-contacts'].includes(tabParam) ? 'diffusion-contacts' : 'gigs-pipeline';
      return { poleId: 'diffusion', tabId: dTab, viewName: dTab, searchParams };
    }
    case 'membres':
    case 'members': {
      const mTab = tabParam === 'trombinoscope' ? 'trombinoscope' : 'export-annu';
      const mPole = mTab === 'trombinoscope' ? 'mon-espace' : 'secretariat';
      return { poleId: mPole, tabId: mTab, viewName: mTab, searchParams };
    }
    default:
      return null;
  }
}

/**
 * Exécute la navigation lors du clic sur un bouton d'action (CTA) du Mégaphone ou d'une alerte interne.
 */
export function triggerMegaphoneCtaNavigation(
  actionLink,
  { onNotificationNavigate = null, onNavigateToView = null, onNavigateToPole = null, hasAccessTresorerie = true } = {},
  event = null
) {
  if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
  const trimmed = typeof actionLink === 'string' ? actionLink.trim() : '';
  if (!trimmed) return false;

  if (isExternalActionLink(trimmed)) {
    if (typeof window !== 'undefined') window.open(trimmed, '_blank', 'noopener,noreferrer');
    return true;
  }

  const resolved = resolveInternalDestination(trimmed, { hasAccessTresorerie });
  if (typeof onNotificationNavigate === 'function') {
    onNotificationNavigate(trimmed.startsWith('/') ? trimmed : `/${trimmed}`);
    return true;
  }
  if (typeof onNavigateToView === 'function') {
    onNavigateToView(resolved ? resolved.viewName : trimmed.replace(/^\/+/, ''));
    return true;
  }
  if (resolved && typeof onNavigateToPole === 'function') {
    onNavigateToPole(resolved.poleId, resolved.tabId);
    return true;
  }
  return false;
}
