/**
 * Calcule l'ordre actif des widgets du tableau de bord élève à partir du document
 * `associations/{groupId}` (position des anniversaires et vidéo à la une).
 * Extrait de `Dashboard.jsx` (protocole anti-monolithe — Lot 9.1).
 */

import { extractYouTubeVideoId } from '../components/common/LiteYouTubeEmbed';
import { hasActiveFeaturedVideo } from './videoALaUneConfigHelper.js';

export { extractYouTubeVideoId };

const DEFAULT_BASE_LAYOUT = [
  'motMestre',
  'annonces',
  'agenda',
  'commandes',
  'forum',
  'documents',
  'tresorerie'
];

export function computeActiveDashboardLayout(
  data = {},
  isSystemOrSuperAdminOrMestre = false,
  canEditFeaturedVideo = isSystemOrSuperAdminOrMestre
) {
  const bPosition = data.birthdayWidgetPosition || 'bottom';
  let baseLayout = [...DEFAULT_BASE_LAYOUT];

  if (Array.isArray(data.layoutEleves) && data.layoutEleves.length > 0) {
    baseLayout = data.layoutEleves.filter((id) => id !== 'anniversaires');
  }
  if (!baseLayout.includes('tresorerie')) {
    baseLayout.push('tresorerie');
  }

  const activeLayout = [...baseLayout];
  if (bPosition === 'top') {
    let insertIndex = 0;
    const annoncesIdx = activeLayout.indexOf('annonces');
    const motMestreIdx = activeLayout.indexOf('motMestre');
    if (annoncesIdx !== -1) insertIndex = annoncesIdx + 1;
    else if (motMestreIdx !== -1) insertIndex = motMestreIdx + 1;
    activeLayout.splice(insertIndex, 0, 'anniversaires');
  } else {
    activeLayout.push('anniversaires');
  }

  const isVideoActive = hasActiveFeaturedVideo(data.videoALaUne);
  const shouldShowVideoWidget = isVideoActive || Boolean(canEditFeaturedVideo);

  if (shouldShowVideoWidget && !activeLayout.includes('videoALaUne')) {
    let videoIndex = 0;
    const annoncesIdx = activeLayout.indexOf('annonces');
    const motMestreIdx = activeLayout.indexOf('motMestre');
    const agendaIdx = activeLayout.indexOf('agenda');
    if (annoncesIdx !== -1) videoIndex = annoncesIdx + 1;
    else if (motMestreIdx !== -1) videoIndex = motMestreIdx + 1;
    else if (agendaIdx !== -1) videoIndex = agendaIdx;
    activeLayout.splice(videoIndex, 0, 'videoALaUne');
  } else if (!shouldShowVideoWidget) {
    const vIdx = activeLayout.indexOf('videoALaUne');
    if (vIdx !== -1) activeLayout.splice(vIdx, 1);
  }

  return activeLayout;
}
