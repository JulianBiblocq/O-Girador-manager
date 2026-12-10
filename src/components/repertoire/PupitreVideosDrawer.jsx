// Tiroir 3 du pupitre Répertoire : onglets par pupitre + playlist verticale des sous-voix à gauche du lecteur.
import React, { useState, useMemo } from 'react';
import {
  groupVideosByFamily,
  getDefaultActiveBlockId
} from '../../utils/repertoireVideoUtils';
import PupitreVideoPlayer from './PupitreVideoPlayer';
import { useTranslation } from '../LanguageContext';

/**
 * Tiroir Vidéos du pupitre partagé.
 * Onglets familles de pupitres en haut ; sur PC (>= md), playlist verticale des sous-voix
 * à gauche (1/3) avec titres complets non tronqués et lecteur 16:9 à droite (2/3).
 *
 * @param {Object} props
 * @param {Array} [props.videos=[]] - Liste des vidéos du morceau
 * @param {string} [props.defaultVideoUrl=''] - URL vidéo de repli
 * @param {string} [props.userInstrument=''] - Instrument principal de l'adhérent
 * @param {Array} [props.instrumentsList=[]] - Pupitres configurés dans l'association
 */
export default function PupitreVideosDrawer({
  videos = [],
  defaultVideoUrl = '',
  userInstrument = '',
  instrumentsList = []
}) {
  const { t } = useTranslation();

  const blocks = useMemo(
    () => groupVideosByFamily(videos, defaultVideoUrl, instrumentsList),
    [videos, defaultVideoUrl, instrumentsList]
  );

  const defaultBlockId = useMemo(
    () => getDefaultActiveBlockId(blocks, userInstrument),
    [blocks, userInstrument]
  );

  const [selectedBlockId, setSelectedBlockId] = useState(null);
  const [videoChoice, setVideoChoice] = useState({ blockId: null, index: null });

  const effectiveBlockId = blocks.some((block) => block.id === selectedBlockId)
    ? selectedBlockId
    : defaultBlockId;

  const currentBlock = useMemo(
    () => blocks.find((block) => block.id === effectiveBlockId) || blocks[0] || null,
    [blocks, effectiveBlockId]
  );

  const currentVideos = useMemo(
    () => currentBlock?.videos || [],
    [currentBlock]
  );

  const defaultSubVideoIndex = useMemo(() => {
    if (currentVideos.length <= 1) return 0;
    const instNorm = (userInstrument || '').toLowerCase().trim();
    if (!instNorm) return 0;

    const matchIndex = currentVideos.findIndex((video) =>
      (video.instruments || []).some((inst) => {
        const norm = (inst || '').toLowerCase().trim();
        return norm && (norm === instNorm || instNorm.includes(norm) || norm.includes(instNorm));
      })
    );
    return matchIndex !== -1 ? matchIndex : 0;
  }, [currentVideos, userInstrument]);

  const activeVideoIndex =
    videoChoice.blockId === effectiveBlockId &&
    videoChoice.index !== null &&
    videoChoice.index < currentVideos.length
      ? videoChoice.index
      : defaultSubVideoIndex;

  if (blocks.length === 0) return null;

  const activeVideo = currentVideos[activeVideoIndex] || currentVideos[0];
  const hasPlaylist = currentVideos.length > 1;

  return (
    <div className="flex flex-col gap-3 text-left">
      {/* Onglets familles de pupitres */}
      {blocks.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 border-b border-dashed border-encre-noire/20 select-none">
          {blocks.map((block) => {
            const isBlockActive = block.id === currentBlock?.id;
            return (
              <button
                key={block.id}
                type="button"
                onClick={() => setSelectedBlockId(block.id)}
                className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded border-2 transition-all cursor-pointer shrink-0 inline-flex items-center gap-1.5 ${
                  isBlockActive
                    ? 'theme-bg-ocre text-encre-noire border-encre-noire shadow-[2px_2px_0px_0px_var(--encre-noire)]'
                    : 'bg-cordel-bg-light hover:bg-cordel-hover text-encre-noire/80 border-encre-noire/25'
                }`}
              >
                <span>{block.icon || '🎬'}</span>
                <span>{block.label}</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-encre-noire/10 font-bold">
                  {block.videos.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Disposition 2 colonnes sur PC (playlist verticale 1/3 + lecteur 2/3), empilée sur mobile */}
      <div className={hasPlaylist ? 'flex flex-col md:grid md:grid-cols-12 gap-3 items-start' : 'flex flex-col gap-2'}>
        {hasPlaylist && (
          <div className="w-full md:col-span-4 flex flex-col gap-1.5 max-h-56 md:max-h-80 overflow-y-auto pr-0.5">
            <span className="text-[9.5px] font-black uppercase tracking-wider text-cordel-master-dark/70 px-1">
              {t('repertoire.subVoices')}
            </span>
            {currentVideos.map((video, index) => {
              const isSubActive = index === activeVideoIndex;
              const fullLabel =
                video.titre ||
                (video.instruments?.length > 0
                  ? video.instruments.join(', ')
                  : `${t('repertoire.videoLabel')} #${index + 1}`);
              const subCaption =
                video.titre && video.instruments?.length > 0
                  ? video.instruments.join(', ')
                  : null;

              return (
                <button
                  key={video.id || index}
                  type="button"
                  onClick={() => setVideoChoice({ blockId: effectiveBlockId, index })}
                  className={`w-full px-2.5 py-2 rounded border-2 text-left transition-all cursor-pointer flex flex-col gap-0.5 select-none ${
                    isSubActive
                      ? 'bg-[var(--color-cordel-vert)] text-[var(--theme-bg)] border-encre-noire shadow-[2px_2px_0px_0px_var(--encre-noire)]'
                      : 'bg-cordel-bg-light hover:bg-cordel-hover text-encre-noire border-encre-noire/20'
                  }`}
                >
                  <span className="text-xs font-black leading-snug whitespace-normal break-words">
                    {fullLabel}
                  </span>
                  {subCaption && (
                    <span className={`text-[10px] font-bold leading-tight ${isSubActive ? 'opacity-90' : 'opacity-65'}`}>
                      {subCaption}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className={hasPlaylist ? 'w-full md:col-span-8 min-w-0' : 'w-full min-w-0'}>
          <PupitreVideoPlayer video={activeVideo} fallbackLabel={currentBlock?.label || ''} />
        </div>
      </div>
    </div>
  );
}
