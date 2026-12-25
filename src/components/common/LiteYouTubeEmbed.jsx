import React, { useState, useEffect } from 'react';
import { useTranslation } from '../LanguageContext';

import { extractYouTubeVideoId } from '../../utils/mediaUrlUtils';
import { isDemoMode } from '../../demo/demoManager';
import { isCaptureMode, getDemoVideoPosterDataUri } from '../../utils/captureModeUtils';
export { extractYouTubeVideoId };

/**
 * Composant LiteYouTubeEmbed
 *
 * Lecteur vidéo ultra-performant basé sur le principe "Lite YouTube Embed" :
 * 1. Affiche initialement la miniature officielle YouTube au ratio 16:9 avec un bouton de lecture Cordel.
 * 2. Zéro script Google ni iframe téléchargés tant que l'utilisateur ne clique pas.
 * 3. Supporte un mode autonome par défaut ainsi qu'un mode contrôlé (`isPlaying`, `onActivate`).
 *
 * @param {string} url - URL YouTube complète
 * @param {string} [videoId] - Identifiant de la vidéo (optionnel si url est fourni)
 * @param {string} [title] - Titre descriptif de la vidéo (pour l'accessibilité a11y)
 * @param {string} [className] - Classes CSS personnalisées pour le conteneur
 * @param {boolean} [isPlaying] - État de lecture contrôlé (optionnel)
 * @param {Function} [onActivate] - Callback déclenché au clic sur le bouton de lecture
 */
export default function LiteYouTubeEmbed({
  url,
  videoId: propVideoId,
  title = 'YouTube',
  className = '',
  isPlaying,
  onActivate
}) {
  const { t } = useTranslation();
  const [isLoaded, setIsLoaded] = useState(false);

  const videoId = propVideoId || extractYouTubeVideoId(url);
  const isControlled = typeof isPlaying === 'boolean';
  const showPlayer = isControlled ? isPlaying : isLoaded;
  const offlineDemo = isDemoMode() || isCaptureMode();

  const [thumbUrl, setThumbUrl] = useState(
    videoId ? (offlineDemo ? getDemoVideoPosterDataUri(title) : `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`) : ''
  );

  useEffect(() => {
    if (videoId) {
      setThumbUrl(offlineDemo ? getDemoVideoPosterDataUri(title) : `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`);
    }
  }, [videoId, offlineDemo, title]);

  const handleThumbError = () => {
    if (offlineDemo) return;
    if (thumbUrl.includes('maxresdefault.jpg')) {
      setThumbUrl(`https://img.youtube.com/vi/${videoId}/sddefault.jpg`);
    } else if (thumbUrl.includes('sddefault.jpg')) {
      setThumbUrl(`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`);
    }
  };

  if (!videoId) {
    return null;
  }

  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;

  const handleActivate = () => {
    if (!isControlled) {
      setIsLoaded(true);
    }
    if (typeof onActivate === 'function') {
      onActivate(videoId);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleActivate();
    }
  };

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden rounded-[8px_6px_10px_7px] border-2 border-encre-noire bg-black shadow-[2.5px_2.5px_0px_0px_var(--color-encre-noire)] ${className}`}
    >
      {showPlayer ? (
        <iframe
          src={embedUrl}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full h-full border-0 absolute inset-0"
        />
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={handleActivate}
          onKeyDown={handleKeyDown}
          aria-label={t('lot9Ui.liteYoutubePlayAria', { title })}
          className="w-full h-full cursor-pointer relative group overflow-hidden select-none outline-hidden focus-visible:ring-2 focus-visible:ring-cordel-wood"
        >
          <img
            src={thumbUrl}
            onError={handleThumbError}
            alt={title}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center origin-center block transition-transform duration-500 ease-out group-hover:scale-105 opacity-90 group-hover:opacity-100 pointer-events-none"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20 pointer-events-none" />

          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[var(--color-cordel-rouge)] border-2 border-encre-noire shadow-[3px_3px_0px_0px_var(--color-encre-noire)] flex items-center justify-center text-white origin-center transition-all duration-300 group-hover:scale-110 group-hover:brightness-110 pointer-events-none"
            title={t('lot9Ui.liteYoutubePlayTitle')}
          >
            <svg
              className="w-6 h-6 sm:w-7 sm:h-7 translate-x-0.5 text-white drop-shadow-md"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}
