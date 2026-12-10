// Lecteur vidéo 16:9 du tiroir Vidéos (YouTube, Google Drive, Vimeo et vidéo HTML5 directe).
import React from 'react';
import { parseYouTubeMedia } from '../../utils/mediaUrlUtils';
import { useTranslation } from '../LanguageContext';

/**
 * Résout l'URL d'intégration sécurisée depuis une URL vidéo brute.
 *
 * @param {string} url - Lien vidéo source
 * @returns {{ type: string, embedUrl: string, directUrl: string }|null}
 */
function resolveVideoEmbed(url) {
  if (!url) return null;
  const yt = parseYouTubeMedia(url);
  if (yt?.embedUrl) {
    return { type: 'youtube', embedUrl: yt.embedUrl, directUrl: yt.directUrl || url };
  }
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch?.[1]) {
    return {
      type: 'drive',
      embedUrl: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
      directUrl: url
    };
  }
  const vimeoMatch = url.match(/(?:vimeo\.com\/)(\d+)/);
  if (vimeoMatch?.[1]) {
    return {
      type: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      directUrl: url
    };
  }
  if (url.match(/\.(mp4|webm|ogg)(\?.*)?$/i)) {
    return { type: 'direct', embedUrl: url, directUrl: url };
  }
  return null;
}

/**
 * Cadre lecteur 16:9 avec titre complet de la vidéo active et lien externe direct.
 */
export default function PupitreVideoPlayer({ video, fallbackLabel = '' }) {
  const { t } = useTranslation();
  const activeUrl = video?.url || '';
  const embedInfo = resolveVideoEmbed(activeUrl);

  if (!activeUrl) return null;

  const instrumentPrefix =
    video?.instruments?.length > 0 ? `[${video.instruments.join(', ')}] ` : '';
  const displayTitle = video?.titre || fallbackLabel || t('repertoire.pieceVideo');

  return (
    <div className="flex flex-col gap-2 min-w-0 w-full">
      <div className="flex items-start justify-between gap-2 text-[10.5px] font-bold text-encre-noire">
        <span className="font-black uppercase text-cordel-wood leading-snug break-words">
          {instrumentPrefix}
          {displayTitle}
        </span>
        <a
          href={embedInfo?.directUrl || activeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] text-cordel-master-dark/75 hover:text-cordel-wood underline lowercase shrink-0"
          title={t('mestre.repertoire.openVideoExternalTitle')}
        >
          {t('repertoire.openSource')}
        </a>
      </div>

      <div className="relative w-full aspect-video rounded overflow-hidden border-2 border-encre-noire bg-cordel-bg-dark shadow-inner">
        {embedInfo?.type === 'direct' ? (
          <video
            controls
            src={embedInfo.embedUrl}
            className="w-full h-full"
            preload="metadata"
          />
        ) : embedInfo?.embedUrl ? (
          <iframe
            src={embedInfo.embedUrl}
            title={displayTitle}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-cordel-bg-light gap-2">
            <span className="text-2xl">🎬</span>
            <a
              href={activeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold underline"
            >
              {t('repertoire.openExternalVideo')}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
