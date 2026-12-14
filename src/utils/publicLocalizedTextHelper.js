/**
 * Micro-helper bilingue rétrocompatible (`FR` | `PT-BR`) pour les contenus éditoriaux
 * publics de `Mostrador` (Mode Démo ou associations bilingues avec champs `*Pt`).
 * Zéro impact sur les associations existantes qui ne renseignent que le champ source.
 */

const EVENT_TYPE_KEY_MAP = {
  prestation: 'prestation',
  concert: 'concert',
  show: 'concert',
  repetition: 'repetition',
  ensaio: 'repetition',
  atelier: 'atelier',
  oficina: 'atelier',
  stage: 'stage',
  workshop: 'stage',
  festival: 'festival',
  carnaval: 'carnaval',
  cortejo: 'carnaval',
  reunion: 'reunion',
  autre: 'autre'
};

/** Résout un champ texte ou tableau localisé (`fieldPt` / `i18n.pt[field]`) avec repli transparent. */
export function resolveLocalizedField(item, field, locale = 'fr') {
  if (!item || typeof item !== 'object') return '';
  const isPt = String(locale || 'fr').toLowerCase().startsWith('pt');
  if (isPt) {
    const ptVal = item[`${field}Pt`] ?? item.i18n?.pt?.[field];
    if (Array.isArray(ptVal) && ptVal.length > 0) return ptVal;
    if (typeof ptVal === 'string' && ptVal.trim().length > 0) return ptVal;
  }
  const baseVal = item[field];
  if (Array.isArray(baseVal)) return baseVal;
  return baseVal ?? '';
}

/** Traduit le type Firestore d'un événement public (`prestation`, `atelier`, etc.) en `FR` | `PT-BR`. */
export function resolvePublicEventTypeLabel(rawType, t) {
  const clean = String(rawType || '').trim();
  if (!clean) return t('vitrine.public.eventDefaultType');
  const norm = clean.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const mappedKey = EVENT_TYPE_KEY_MAP[norm];
  if (!mappedKey) return clean;
  return t(`vitrine.public.eventTypes.${mappedKey}`) || clean;
}

/** Normalise une entrée de galerie photo (URL brute ou objet `{ url, caption, captionPt }`). */
export function resolvePublicGalleryItem(photo, locale = 'fr') {
  if (typeof photo === 'string') return { url: photo, caption: '' };
  if (!photo || typeof photo !== 'object') return { url: '', caption: '' };
  return {
    url: photo.url || photo.src || '',
    caption: resolveLocalizedField(photo, 'caption', locale)
  };
}
