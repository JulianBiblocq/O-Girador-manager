/**
 * Pré-remplissage 100 % SaaS multi-tenant des champs de brouillon de campagne Brevo Diffusion
 * à partir de `associations/{groupId}` et `publicTheme` (aucune constante métier en dur).
 */

import { getVitrineUrl } from './urlUtils.js';

const DEFAULT_PLATFORM_SENDER = 'contact@o-girador.com';
const YOUTUBE_URL_RE = /(?:youtube\.com\/(?:watch\?.*?v=|embed\/|shorts\/)|youtu\.be\/)[A-Za-z0-9_-]{11}/i;

function firstNonEmpty(...values) {
  for (const val of values) {
    const clean = String(val || '').trim();
    if (clean) return clean;
  }
  return '';
}

function findFirstYouTubeUrl(publicTheme = {}) {
  const direct = [publicTheme.publicVideoLink, publicTheme.videoUrl, publicTheme.heroVideoUrl, publicTheme.teaserVideoUrl];
  for (const candidate of direct) {
    const clean = String(candidate || '').trim();
    if (YOUTUBE_URL_RE.test(clean)) return clean;
  }
  for (const list of [publicTheme.videos, publicTheme.galleryVideos, publicTheme.mediaItems]) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const url = String(typeof item === 'string' ? item : (item?.url || item?.videoUrl || item?.link || '')).trim();
      if (YOUTUBE_URL_RE.test(url)) return url;
    }
  }
  return '';
}

function resolveCampaignVitrineUrl(groupId, associationSettings = {}) {
  const customDomain = firstNonEmpty(
    associationSettings.customDomain,
    Array.isArray(associationSettings.customDomains) ? associationSettings.customDomains[0] : ''
  );
  if (customDomain) {
    const clean = customDomain.replace(/\/+$/, '');
    return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
  }
  const resolved = getVitrineUrl(groupId, associationSettings);
  if (/^https?:\/\//i.test(resolved)) return resolved;
  const cleanGroup = String(groupId || '').trim().toLowerCase();
  return cleanGroup ? `https://mostrador.o-girador.com/${encodeURIComponent(cleanGroup)}` : 'https://mostrador.o-girador.com';
}

/** Construit les valeurs initiales éditables du formulaire de brouillon de campagne Brevo. */
export function buildDiffusionCampaignPrefill({ groupId = '', associationSettings = {}, t = null, override = null } = {}) {
  const publicTheme = associationSettings?.publicTheme || {};
  const groupName = firstNonEmpty(associationSettings?.emailSenderName, associationSettings?.nom, associationSettings?.associationName, groupId);
  const deliveryMode = String(associationSettings?.emailDeliveryMode || 'ogirador').trim().toLowerCase();
  const replyToEmail = firstNonEmpty(associationSettings?.emailReplyTo, associationSettings?.email, publicTheme.publicContactEmail);
  const senderEmail = deliveryMode === 'custom' && replyToEmail ? replyToEmail : DEFAULT_PLATFORM_SENDER;
  const vitrineUrl = resolveCampaignVitrineUrl(groupId, associationSettings);
  const videoUrl = findFirstYouTubeUrl(publicTheme);
  const brochureUrl = firstNonEmpty(publicTheme.dossierPresentationUrl, publicTheme.dossierProPdfUrl, publicTheme.brochureUrl, publicTheme.plaquetteUrl);
  const phone = firstNonEmpty(publicTheme.publicContactPhone, associationSettings?.telephone);
  const year = new Date().getFullYear();
  const tr = (key, params, fallback) => (typeof t === 'function' ? t(key, params) : fallback);
  const labelGroup = groupName || 'Notre ensemble';
  const isRelancePreset = override?.templatePreset === 'relance';
  const waveSuffix = override?.waveLabel ? ` — ${override.waveLabel}` : '';
  const defaultBodyDiscovery = `Bonjour{% if contact.RELATION_DIRECTE == "true" and contact.CONTACT %} {{ contact.CONTACT }}{% endif %},\n\nNous serions ravis de vous présenter ${labelGroup} pour vos prochains événements{% if contact.VILLE %} à {{ contact.VILLE }}{% endif %}.\n\n- Spectacle vivant festif, déambulation ou scène fixe\n- Adaptation possible pour fêtes communales, carnavals et festivals\n\nN'hésitez pas à découvrir notre présentation et à répondre directement à cet e-mail pour échanger sur vos dates.`;
  const defaultBodyRelance = `Bonjour{% if contact.RELATION_DIRECTE == "true" and contact.CONTACT %} {{ contact.CONTACT }}{% endif %},\n\nNous revenons vers vous au sujet de la programmation de ${labelGroup}{% if contact.VILLE %} à {{ contact.VILLE }}{% endif %}.\n\nAvez-vous déjà arrêté vos dates pour la saison à venir ? Nous restons disponibles pour vous transmettre un devis adapté.`;

  return {
    listId: String(override?.listId || associationSettings?.brevoDiffusionListId || '').trim(),
    senderName: groupName,
    senderEmail,
    replyToEmail,
    phone,
    vitrineUrl,
    videoUrl,
    brochureUrl,
    name: `${tr('diffusion.crm.campaignDefaultName', { group: groupName || 'Diffusion', year }, `Prospection ${groupName || 'Diffusion'} ${year}`)}${waveSuffix}`,
    subject: isRelancePreset
      ? tr('diffusion.crm.campaignRelanceDefaultSubject', { group: labelGroup }, `Suivi de programmation — ${labelGroup}`)
      : tr('diffusion.crm.campaignDefaultSubject', { group: labelGroup }, `Programmation culturelle — ${labelGroup}`),
    previewText: isRelancePreset
      ? tr('diffusion.crm.campaignRelanceDefaultPreview', { group: labelGroup }, `Disponibilités de ${labelGroup} pour vos prochaines dates`)
      : tr('diffusion.crm.campaignDefaultPreview', { group: labelGroup }, `Découvrez ${labelGroup} en vidéo et demandez un devis`),
    bodyText: isRelancePreset
      ? tr('diffusion.crm.campaignRelanceDefaultBody', { group: labelGroup }, defaultBodyRelance)
      : tr('diffusion.crm.campaignDefaultBody', { group: labelGroup }, defaultBodyDiscovery),
    primaryCtaLabel: tr('diffusion.crm.campaignDefaultPrimaryCta', {}, 'Voir la vidéo & Demander un devis'),
    brochureCtaLabel: tr('diffusion.crm.campaignDefaultBrochureCta', {}, 'Télécharger la plaquette & fiche technique (PDF)')
  };
}
