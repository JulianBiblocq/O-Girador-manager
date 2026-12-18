/**
 * Sauvegarde cloisonnée (périmètre `studio` ou `vitrine`) pour `useAssociationSettings`
 * via la Cloud Function callable RBAC `manageCommsStudioVitrine` (listes blanches strictes).
 */

import { saveStudioSettings, saveVitrineSettings } from '../services/commsStudioVitrineService.js';

/** Construit le document de secrets privés (`private_settings/credentials`). */
export function buildAssociationCredentialsPayload(formData, rawPublicBrevoKey = '') {
  return {
    helloAssoSignatureKey: formData.helloAssoSignatureKey || '',
    emailProviderApiKey: formData.emailProviderApiKey || '',
    brevoApiKey: (rawPublicBrevoKey || formData.emailProviderApiKey || '').trim(),
    brevoListId: formData.brevoListId || '',
    brevoDiffusionListId: String(formData.brevoDiffusionListId || '').trim(),
    smtpPassword: formData.smtpPassword || '',
    framaspaceUrl: formData.framaspaceUrl || '',
    framaspaceUsername: formData.framaspaceUsername || '',
    framaspaceAppPassword: formData.framaspaceAppPassword || '',
    youtubeApiKey: (formData.youtubeApiKey || '').trim()
  };
}

/** Normalise la liste des playlists YouTube avant persistance. */
export function normalizeYoutubePlaylistsForSave(rawPlaylists) {
  if (!Array.isArray(rawPlaylists)) return [];
  return rawPlaylists
    .map((pl, idx) => ({
      id: pl.id || `yt_pl_${idx}_${Date.now()}`,
      label: (pl.label || '').trim(),
      playlistId: (pl.playlistId || '').trim()
    }))
    .filter((pl) => pl.label && pl.playlistId);
}

/** Assemble et persiste uniquement les champs autorisés pour le périmètre `studio` ou `vitrine`. */
export async function saveScopedAssociationSettings({
  scope,
  groupId,
  formData,
  cleanPublicTheme,
  rawPublicBrevoKey = '',
  cleanYoutubePlaylists = [],
  uploaded = {}
}) {
  if (scope === 'studio') {
    const assocPatch = {
      emailSenderName: formData.emailSenderName || '',
      emailReplyTo: formData.emailReplyTo || '',
      emailDeliveryMode: formData.emailDeliveryMode || 'ogirador',
      emailConnectionType: formData.emailConnectionType || 'api',
      emailApiProvider: formData.emailApiProvider || 'brevo',
      smtpHost: formData.smtpHost || '',
      smtpPort: formData.smtpPort || 587,
      smtpUser: formData.smtpUser || '',
      smtpSecure: formData.smtpSecure || 'tls',
      customEmailDomain: formData.customEmailDomain || '',
      brevoDiffusionListId: String(formData.brevoDiffusionListId || '').trim(),
      lienDepotForum: formData.lienDepotForum || '',
      consignesDepotForum: formData.consignesDepotForum || '',
      defaultDropUrl: formData.defaultDropUrl ? formData.defaultDropUrl.trim() : '',
      hasFramaspaceApi: Boolean(
        (formData.framaspaceUrl || formData.cloudRootUrl || '').trim() &&
        (formData.framaspaceUsername || '').trim() &&
        (formData.framaspaceAppPassword || '').trim()
      ),
      lienGoogleFormRecoltePhotos: formData.lienRecoltePhotosExternes || formData.lienGoogleFormRecoltePhotos || '',
      lienRecoltePhotosExternes: formData.lienRecoltePhotosExternes || formData.lienGoogleFormRecoltePhotos || '',
      videoALaUne: {
        url: formData.videoALaUne?.url || '',
        titre: formData.videoALaUne?.titre || '',
        active: Boolean(formData.videoALaUne?.active)
      },
      youtubePlaylists: cleanYoutubePlaylists
    };

    const credentialsPatch = {
      emailProviderApiKey: formData.emailProviderApiKey || '',
      brevoApiKey: (rawPublicBrevoKey || formData.emailProviderApiKey || '').trim(),
      brevoListId: formData.brevoListId || '',
      brevoDiffusionListId: String(formData.brevoDiffusionListId || '').trim(),
      smtpPassword: formData.smtpPassword || '',
      framaspaceUrl: formData.framaspaceUrl || '',
      framaspaceUsername: formData.framaspaceUsername || '',
      framaspaceAppPassword: formData.framaspaceAppPassword || '',
      youtubeApiKey: (formData.youtubeApiKey || '').trim()
    };

    return saveStudioSettings({ groupId, assocPatch, credentialsPatch });
  }

  if (scope === 'vitrine') {
    const assocPatch = {
      nom: formData.nom || '',
      emailContact: formData.emailContact || '',
      telephone: formData.telephone || '',
      ville: formData.ville || '',
      adresse: formData.adresse || '',
      customDomains: formData.customDomains || [],
      seoTitle: (formData.publicTheme?.seoTitle || '').trim(),
      seoDescription: (formData.publicTheme?.seoDescription || '').trim(),
      combinedLogoUrl: uploaded.finalCombinedLogoUrl || '',
      combinedLogoMaskableUrl: uploaded.finalCombinedLogoMaskableUrl || '',
      branding: {
        logoUrl: uploaded.finalLogoUrl || formData.branding?.logoUrl || '',
        combinedLogoUrl: uploaded.finalCombinedLogoUrl || '',
        combinedLogoMaskableUrl: uploaded.finalCombinedLogoMaskableUrl || '',
        colors: formData.branding?.colors || {}
      },
      publicTheme: {
        ...(cleanPublicTheme || {}),
        publicHeroImage: uploaded.finalPublicHeroImage || cleanPublicTheme?.publicHeroImage || '',
        dossierProPdfUrl: uploaded.finalDossierProPdfUrl || cleanPublicTheme?.dossierProPdfUrl || '',
        dossierPresentationUrl: uploaded.finalDossierPresentationUrl || cleanPublicTheme?.dossierPresentationUrl || '',
        ficheTechniqueUrl: uploaded.finalFicheTechniqueUrl || cleanPublicTheme?.ficheTechniqueUrl || '',
        planSceneUrl: uploaded.finalPlanSceneUrl || cleanPublicTheme?.planSceneUrl || '',
        kitPresseUrl: uploaded.finalKitPresseUrl || cleanPublicTheme?.kitPresseUrl || ''
      }
    };

    const credentialsPatch = (rawPublicBrevoKey || formData.brevoListId)
      ? {
          ...(rawPublicBrevoKey ? { brevoApiKey: String(rawPublicBrevoKey).trim() } : {}),
          ...(formData.brevoListId ? { brevoListId: formData.brevoListId } : {})
        }
      : null;

    return saveVitrineSettings({ groupId, assocPatch, credentialsPatch });
  }

  return null;
}
